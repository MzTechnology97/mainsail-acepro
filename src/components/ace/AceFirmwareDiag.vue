<template>
    <div class="ace-fw-diag">
        <div v-for="unit in diagUnits" :key="unit.index" class="mb-4">
            <div class="d-flex align-center mb-1">
                <span class="text-subtitle-2">ACE {{ unit.index + 1 }}</span>
                <v-spacer />
                <span class="text-caption text--secondary mr-2">{{ capturedText(unit) }}</span>
                <v-btn
                    small
                    outlined
                    :disabled="!klipperReadyForGui"
                    @click="aceSend(`ACE_DIAG INSTANCE=${unit.index}`, `ace_diag_${unit.index}`)">
                    Read now
                </v-btn>
            </div>

            <v-simple-table dense>
                <tbody>
                    <tr v-if="unit.state.feed_assist">
                        <td>Feed assist (ACE)</td>
                        <td>
                            <v-chip x-small label :color="phaseColor(unit.state.feed_assist.phase)">
                                {{ humanize(unit.state.feed_assist.phase) }}
                            </v-chip>
                            <span v-if="assistSlot(unit) !== null" class="ml-1">slot {{ assistSlot(unit) + 1 }}</span>
                            <span class="text--secondary ml-1">
                                · last stop: {{ stopReason(unit.state.feed_assist.last_stop_reason) }}
                            </span>
                        </td>
                    </tr>
                    <tr v-if="inputs(unit).length">
                        <td>Slot inputs</td>
                        <td>
                            <v-chip
                                v-for="(present, i) in inputs(unit)"
                                :key="i"
                                x-small
                                label
                                class="mr-1"
                                :color="present === 1 ? 'success' : undefined"
                                :title="inputTitle(present)">
                                {{ i + 1 }}: {{ present === 1 ? 'yes' : present === 0 ? 'no' : '?' }}
                            </v-chip>
                        </td>
                    </tr>
                    <tr v-if="hall1(unit).length">
                        <td>Buffer sensors (Hall)</td>
                        <td>
                            <v-chip v-for="(v, i) in hall1(unit)" :key="i" x-small label class="mr-1">
                                {{ i + 1 }}: {{ v }}
                            </v-chip>
                            <v-chip x-small label>shared: {{ diag(unit).snapshot.hall2 }}</v-chip>
                            <div v-if="hallTrace(unit)" class="text-caption">{{ hallTraceText(unit) }}</div>
                        </td>
                    </tr>
                    <tr v-if="hasInputLoss(unit)">
                        <td>Last input loss</td>
                        <td>{{ inputLoss(unit) }}</td>
                    </tr>
                    <tr v-if="diag(unit).watchdog">
                        <td>Watchdog</td>
                        <td :class="{ 'error--text': diag(unit).watchdog.latched }">{{ watchdog(unit) }}</td>
                    </tr>
                    <tr v-if="diag(unit).link">
                        <td>USB link</td>
                        <td>
                            {{ diag(unit).link.crc_valid }} frames ok ·
                            <span :class="{ 'warning--text': diag(unit).link.crc_invalid > 0 }">
                                {{ diag(unit).link.crc_invalid }} bad CRC
                            </span>
                            <span class="text--secondary">
                                · reset flags {{ diag(unit).link.reset_flags.join(', ') || 'none' }}
                            </span>
                        </td>
                    </tr>
                    <tr v-if="diag(unit).snapshot">
                        <td>ACE uptime</td>
                        <td>
                            {{ duration(diag(unit).snapshot.uptime_ms) }}
                            <span v-if="diag(unit).snapshot.motor_error" class="error--text">· motor error</span>
                        </td>
                    </tr>
                </tbody>
            </v-simple-table>

            <template v-if="runtimeRows(unit).length">
                <div class="text-subtitle-2 mt-3 mb-1">Runtime settings</div>
                <v-simple-table dense>
                    <tbody>
                        <tr v-for="row in runtimeRows(unit)" :key="row.key">
                            <td>{{ row.label }}</td>
                            <td class="text-right text-no-wrap" :class="{ 'font-weight-bold': row.changed }">
                                {{ row.text }}
                                <span v-if="row.changed" class="text--secondary">(default {{ row.defText }})</span>
                            </td>
                        </tr>
                    </tbody>
                </v-simple-table>
                <div v-if="preloadHold(unit)" class="text-caption text--secondary mt-1">
                    Automatic preload held: {{ preloadHold(unit) }}.
                </div>
                <div v-if="insertionEligible(unit) !== null" class="text-caption text--secondary mt-1">
                    Next insertion preloads on:
                    {{ insertionEligible(unit).length ? 'slot ' + insertionEligible(unit).join(', ') : 'no slot' }}
                    (a slot must stay empty 2 s first).
                </div>
                <div v-if="blockedBy(unit).length" class="text-caption warning--text mt-1">
                    The ACE refuses changes now: {{ blockedBy(unit).join(', ') }}.
                </div>
                <div class="text-caption text--secondary mt-1">
                    Kept in the ACE's memory only: back to the defaults when the ACE restarts. Change them with
                    ACE_RUNTIME_CONFIG while no print runs.
                </div>
            </template>

            <template v-if="events(unit).length">
                <div class="text-subtitle-2 mt-3 mb-1">
                    Feed-assist events
                    <span class="text-caption text--secondary">
                        (newest first, {{ diag(unit).sequence }} since the ACE started)
                    </span>
                </div>
                <v-simple-table dense>
                    <thead>
                        <tr>
                            <th>#</th>
                            <th>ACE time</th>
                            <th>Event</th>
                            <th>Slot</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="ev in events(unit)" :key="ev.seq">
                            <td class="text--secondary">{{ ev.seq }}</td>
                            <td class="text-no-wrap">{{ duration(ev.tick) }}</td>
                            <td>
                                {{ humanize(ev.event) }}
                                <span v-if="ev.hall" class="text--secondary">
                                    ({{ ev.hall.decision }}, GPIO {{ ev.hall.gpio_mask }})
                                </span>
                                <span v-if="ev.inputs" class="text--secondary">
                                    ({{ ev.inputs.before.join('') }} → {{ ev.inputs.after.join('') }})
                                </span>
                            </td>
                            <td>{{ ev.slot === null ? '–' : ev.slot + 1 }}</td>
                        </tr>
                    </tbody>
                </v-simple-table>
            </template>

            <template v-if="criticalEvents(unit).length">
                <div class="text-subtitle-2 mt-3 mb-1">
                    Stops and faults
                    <span class="text-caption text--secondary">
                        (newest first, kept apart so selector moves cannot push them out)
                    </span>
                </div>
                <v-simple-table dense>
                    <tbody>
                        <tr v-for="ev in criticalEvents(unit)" :key="'c' + ev.seq">
                            <td class="text-no-wrap">{{ duration(ev.tick) }}</td>
                            <td>{{ humanize(ev.event) }}</td>
                            <td>{{ ev.slot === null ? '–' : ev.slot + 1 }}</td>
                        </tr>
                    </tbody>
                </v-simple-table>
            </template>

            <div class="mt-2">
                <v-chip
                    v-for="feature in features(unit)"
                    :key="feature"
                    x-small
                    label
                    outlined
                    class="mr-1 mb-1">
                    {{ feature }}
                </v-chip>
            </div>
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import AceMixin from '@/components/mixins/ace'
import { AceAssistEvent, AceDiagnostics, AceHallTrace, AceInputLoss, AceUnit } from '@/types/ace'

const PHASE_COLORS: Record<string, string> = {
    commanded_push: 'success',
    armed_wait_buffer: 'success',
    arming: 'info',
    suspended: 'info',
    stopping: 'warning',
    fault: 'error',
}

const STOP_REASONS: Record<string, string> = {
    none: 'none',
    host_stop_requested: 'stopped by Klipper',
    presence_absent: 'no filament at the input',
    communication_not_ready: 'USB not ready',
    selector_error: 'selector error',
    cleanup_unknown: 'unknown',
    host_silence: 'Klipper silent for 30 s (watchdog)',
}

type RuntimeKey =
    | 'preload_mm'
    | 'insertion_filter_ms'
    | 'assist_segment_mm'
    | 'assist_speed'
    | 'host_stop_rewind_mm'
    | 'auto_preload_mode'
    | 'input_loss_rewind_mm'

const RUNTIME_SETTINGS: { key: RuntimeKey; label: string; unit: string; def: number; names?: string[] }[] = [
    { key: 'preload_mm', label: 'Preload length', unit: 'mm', def: 650 },
    { key: 'insertion_filter_ms', label: 'Insertion filter', unit: 'ms', def: 500 },
    { key: 'assist_segment_mm', label: 'Assist push segment', unit: 'mm', def: 17 },
    { key: 'assist_speed', label: 'Assist speed', unit: '', def: 28 },
    { key: 'host_stop_rewind_mm', label: 'Rewind after an assist stop', unit: 'mm', def: 13 },
    { key: 'input_loss_rewind_mm', label: 'Rewind after a spool end', unit: 'mm', def: 0 },
    {
        key: 'auto_preload_mode',
        label: 'Automatic preload',
        unit: '',
        def: 1,
        names: ['off', 'stock', 'coordinated', 'insertion only'],
    },
]

interface RuntimeRow {
    key: RuntimeKey
    label: string
    unit: string
    def: number
    value: number
    text: string
    defText: string
    changed: boolean
}

@Component
export default class AceFirmwareDiag extends Mixins(AceMixin) {
    /** Units running OpenACE firmware (they advertise their features). */
    get diagUnits(): AceUnit[] {
        return this.aceUnits.filter((u) => Object.keys(u.state.firmware_features ?? {}).length > 0)
    }

    diag(unit: AceUnit): AceDiagnostics {
        return unit.state.diagnostics ?? {}
    }

    features(unit: AceUnit): string[] {
        return Object.keys(unit.state.firmware_features ?? {})
    }

    humanize(text: string): string {
        return (text ?? '').replace(/_/g, ' ')
    }

    phaseColor(phase: string): string | undefined {
        return PHASE_COLORS[phase]
    }

    stopReason(reason: string): string {
        return STOP_REASONS[reason] ?? this.humanize(reason)
    }

    assistSlot(unit: AceUnit): number | null {
        const fa = unit.state.feed_assist
        return fa?.active_slot ?? fa?.requested_slot ?? null
    }

    /** The live get_status value, or the one read with the diagnostics. */
    inputs(unit: AceUnit): (number | null)[] {
        return unit.state.input_presence ?? this.diag(unit).input_presence ?? []
    }

    inputTitle(present: number | null): string {
        if (present === 1) return 'Filament at the input'
        return present === 0 ? 'No filament at the input' : 'Unknown'
    }

    lastInputLoss(unit: AceUnit): AceInputLoss | null | undefined {
        return 'last_input_loss' in unit.state ? unit.state.last_input_loss : this.diag(unit).last_input_loss
    }

    hasInputLoss(unit: AceUnit): boolean {
        return this.lastInputLoss(unit) !== undefined
    }

    inputLoss(unit: AceUnit): string {
        const loss = this.lastInputLoss(unit)
        if (!loss) return 'none since the ACE started'
        return `slot ${loss.slot + 1}, ${this.duration(loss.tick)} after the ACE started`
    }

    watchdog(unit: AceUnit): string {
        const wd = this.diag(unit).watchdog
        if (!wd) return ''
        const timeout = `${Math.round(wd.timeout_ms / 1000)} s`
        if (wd.latched) return `stopped feed assist on slot ${(wd.tracked_slot ?? -1) + 1}: Klipper silent ${timeout}`
        if (wd.tracked_slot !== null) return `watching slot ${wd.tracked_slot + 1} (timeout ${timeout})`
        return `idle (timeout ${timeout})`
    }

    /** Filtered Hall1 per slot as the firmware reads it (1 = byte set, active-low input). */
    hall1(unit: AceUnit): number[] {
        return this.diag(unit).snapshot?.hall1 ?? []
    }

    hallTrace(unit: AceUnit): AceHallTrace | null {
        return this.diag(unit).snapshot?.hall_trace ?? null
    }

    hallTraceText(unit: AceUnit): string {
        const t = this.hallTrace(unit)
        if (!t) return ''
        const decision = ['not evaluated', 'no demand', 'demand'][t.decision] ?? t.decision
        return `assist on slot ${t.slot + 1}: last decision ${decision}, ${t.changes} changes in ${t.samples} samples (GPIO mask ${t.gpio_mask})`
    }

    criticalEvents(unit: AceUnit): AceAssistEvent[] {
        return [...(this.diag(unit).critical_events ?? [])].reverse()
    }

    events(unit: AceUnit): AceAssistEvent[] {
        return [...(this.diag(unit).events ?? [])].reverse()
    }

    runtimeRows(unit: AceUnit): RuntimeRow[] {
        const config = this.diag(unit).runtime_config
        if (!config) return []
        // a setting the firmware does not have is missing from its reply
        const text = (s: typeof RUNTIME_SETTINGS[number], v: number) =>
            s.names?.[v] ?? `${v}${s.unit ? ' ' + s.unit : ''}`
        return RUNTIME_SETTINGS.filter((s) => config[s.key] !== undefined).map((s) => ({
            ...s,
            value: config[s.key] as number,
            text: text(s, config[s.key] as number),
            defText: text(s, s.def),
            changed: config[s.key] !== s.def,
        }))
    }

    preloadHold(unit: AceUnit): string {
        const hold = this.diag(unit).runtime_config?.preload_hold
        return hold && hold !== 'none' ? hold : ''
    }

    /** Mode 3 (insertion only): slots (1-based) whose next insertion is preloaded; null otherwise. */
    insertionEligible(unit: AceUnit): number[] | null {
        const config = this.diag(unit).runtime_config
        const mask = config?.insertion_eligible_mask
        if (config?.auto_preload_mode !== 3 || typeof mask !== 'number') return null
        return [0, 1, 2, 3].filter((slot) => mask & (1 << slot)).map((slot) => slot + 1)
    }

    blockedBy(unit: AceUnit): string[] {
        return this.diag(unit).runtime_config?.blocked_by ?? []
    }

    capturedText(unit: AceUnit): string {
        const d = this.diag(unit)
        if (!d.time) return 'not read yet'
        const at = new Date(d.time * 1000).toLocaleTimeString()
        return `read ${at} (${d.reason ?? ''}${d.partial ? ', partial' : ''})`
    }

    duration(ms: number): string {
        const s = Math.max(0, Math.round(ms / 1000))
        if (s < 60) return `${s} s`
        const m = Math.floor(s / 60)
        if (m < 60) return `${m} min ${s % 60} s`
        return `${Math.floor(m / 60)} h ${m % 60} min`
    }
}
</script>
