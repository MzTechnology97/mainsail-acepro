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
                    Leggi ora
                </v-btn>
            </div>

            <v-simple-table dense>
                <tbody>
                    <tr v-if="unit.state.feed_assist">
                        <td>Feed assist (ACE)</td>
                        <td>
                            <v-chip x-small label :color="phaseColor(unit.state.feed_assist.phase)">
                                {{ humanize(aceStateLabel(unit.state.feed_assist.phase)) }}
                            </v-chip>
                            <span v-if="assistSlot(unit) !== null" class="ml-1">slot {{ assistSlot(unit) + 1 }}</span>
                            <span class="text--secondary ml-1">
                                · ultimo arresto: {{ stopReason(unit.state.feed_assist.last_stop_reason) }}
                            </span>
                            <v-btn
                                v-if="assistTool(unit) !== null"
                                x-small
                                outlined
                                class="ml-2"
                                :disabled="!klipperReadyForGui || aceToolchangeActive"
                                @click="toggleAssist(unit)">
                                {{ assistOn(unit) ? 'Ferma' : 'Avvia' }} su {{ aceToolLabel(assistTool(unit)) }}
                            </v-btn>
                        </td>
                    </tr>
                    <tr v-if="inputs(unit).length">
                        <td>Ingressi slot</td>
                        <td>
                            <v-chip
                                v-for="(present, i) in inputs(unit)"
                                :key="i"
                                x-small
                                label
                                class="mr-1"
                                :color="present === 1 ? 'success' : undefined"
                                :title="inputTitle(present)">
                                {{ i + 1 }}: {{ present === 1 ? 'sì' : present === 0 ? 'no' : '?' }}
                            </v-chip>
                        </td>
                    </tr>
                    <tr v-if="hall1(unit).length">
                        <td>Sensori buffer (Hall)</td>
                        <td>
                            <v-chip v-for="(v, i) in hall1(unit)" :key="i" x-small label class="mr-1">
                                {{ i + 1 }}: {{ v }}
                            </v-chip>
                            <v-chip x-small label>condiviso: {{ diag(unit).snapshot.hall2 }}</v-chip>
                            <div v-if="hallTrace(unit)" class="text-caption">{{ hallTraceText(unit) }}</div>
                            <div class="text-caption text--secondary">
                                <span v-if="selectorText(unit)">selettore {{ selectorText(unit) }} ·</span>
                                {{ snapshotAge(unit) }}
                            </div>
                        </td>
                    </tr>
                    <tr v-if="hasInputLoss(unit)">
                        <td>Ultima perdita ingresso</td>
                        <td>{{ inputLoss(unit) }}</td>
                    </tr>
                    <tr v-if="diag(unit).watchdog">
                        <td>Watchdog</td>
                        <td :class="{ 'error--text': diag(unit).watchdog.latched }">{{ watchdog(unit) }}</td>
                    </tr>
                    <tr v-if="diag(unit).link">
                        <td>Collegamento USB</td>
                        <td>
                            {{ diag(unit).link.crc_valid }} frame ok ·
                            <span :class="{ 'warning--text': diag(unit).link.crc_invalid > 0 }">
                                {{ diag(unit).link.crc_invalid }} CRC errati
                            </span>
                            <span class="text--secondary">
                                · flag di reset {{ diag(unit).link.reset_flags.join(', ') || 'nessuno' }}
                            </span>
                        </td>
                    </tr>
                    <tr v-if="diag(unit).snapshot">
                        <td>Uptime ACE</td>
                        <td>
                            {{ duration(diag(unit).snapshot.uptime_ms) }}
                            <span v-if="diag(unit).snapshot.motor_error" class="error--text">· errore motore</span>
                        </td>
                    </tr>
                </tbody>
            </v-simple-table>

            <template v-if="runtimeRows(unit).length">
                <div class="d-flex align-center mt-3 mb-1">
                    <span class="text-subtitle-2">Impostazioni runtime</span>
                    <v-spacer />
                    <template v-if="editUnit === unit.index">
                        <v-btn x-small text class="mr-1" @click="editUnit = null">Annulla</v-btn>
                        <v-btn x-small color="primary" :disabled="!canApply(unit)" @click="applyEdit(unit)">
                            Applica e salva
                        </v-btn>
                    </template>
                    <template v-else>
                        <v-btn
                            v-if="hasSaved(unit)"
                            x-small
                            text
                            class="mr-1"
                            :disabled="!canEditRuntime"
                            @click="forgetSaved(unit)">
                            Torna al config
                        </v-btn>
                        <v-btn
                            x-small
                            outlined
                            :disabled="!canEditRuntime"
                            :title="canEditRuntime ? '' : 'Solo senza stampe in corso'"
                            @click="startEdit(unit)">
                            Modifica
                        </v-btn>
                    </template>
                </div>
                <v-simple-table dense>
                    <tbody>
                        <tr v-for="row in runtimeRows(unit)" :key="row.key">
                            <td>
                                {{ row.label }}
                                <v-chip v-if="row.saved" x-small label outlined class="ml-1">salvato</v-chip>
                            </td>
                            <td v-if="editUnit === unit.index" class="text-right" style="width: 170px">
                                <v-select
                                    v-if="row.names"
                                    v-model.number="draft[row.key]"
                                    :items="modeItems(unit, row)"
                                    dense
                                    hide-details
                                    class="mt-0 pt-0" />
                                <v-text-field
                                    v-else
                                    v-model.number="draft[row.key]"
                                    type="number"
                                    :min="row.min"
                                    :max="row.max"
                                    :suffix="row.unit"
                                    :error="!draftValid(row)"
                                    :title="`${row.min}..${row.max}`"
                                    dense
                                    hide-details
                                    class="mt-0 pt-0" />
                            </td>
                            <td v-else class="text-right text-no-wrap" :class="{ 'font-weight-bold': row.changed }">
                                {{ row.text }}
                                <span v-if="row.changed" class="text--secondary">(predefinito {{ row.defText }})</span>
                            </td>
                        </tr>
                    </tbody>
                </v-simple-table>
                <div v-if="preloadHold(unit)" class="text-caption text--secondary mt-1">
                    Precarico automatico sospeso: {{ preloadHold(unit) }}.
                </div>
                <div v-if="insertionEligible(unit) !== null" class="text-caption text--secondary mt-1">
                    Il prossimo inserimento precarica su:
                    {{ insertionEligible(unit).length ? 'slot ' + insertionEligible(unit).join(', ') : 'nessuno slot' }}
                    (lo slot deve prima restare vuoto 2 s).
                </div>
                <div v-if="blockedBy(unit).length" class="text-caption warning--text mt-1">
                    Ora l'ACE rifiuta le modifiche: {{ blockedBy(unit).join(', ') }}.
                </div>
                <div class="text-caption text--secondary mt-1">
                    L'ACE le tiene solo in memoria; a ogni connessione il driver riscrive i valori del config, o quelli
                    salvati qui. Si possono cambiare solo senza stampe in corso.
                </div>
            </template>

            <template v-if="events(unit).length">
                <div class="text-subtitle-2 mt-3 mb-1">
                    Eventi feed assist
                    <span class="text-caption text--secondary">
                        (più recenti prima, {{ diag(unit).sequence }} dall'avvio dell'ACE)
                    </span>
                </div>
                <v-simple-table dense>
                    <thead>
                        <tr>
                            <th>#</th>
                            <th>Tempo ACE</th>
                            <th>Evento</th>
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
                    Arresti e guasti
                    <span class="text-caption text--secondary">
                        (più recenti prima, tenuti a parte così i movimenti del selettore non li scalzano)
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
                <v-chip v-for="feature in features(unit)" :key="feature" x-small label outlined class="mr-1 mb-1">
                    {{ feature }}
                </v-chip>
            </div>
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import AceMixin from '@/components/mixins/ace'
import { aceStateLabel } from '@/components/ace/aceLabels'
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
    none: 'nessuno',
    host_stop_requested: 'fermato da Klipper',
    presence_absent: "nessun filamento all'ingresso",
    communication_not_ready: 'USB non pronta',
    selector_error: 'errore selettore',
    cleanup_unknown: 'sconosciuto',
    host_silence: 'Klipper silente per 30 s (watchdog)',
}

type RuntimeKey =
    | 'preload_mm'
    | 'insertion_filter_ms'
    | 'assist_segment_mm'
    | 'assist_speed'
    | 'host_stop_rewind_mm'
    | 'auto_preload_mode'
    | 'input_loss_rewind_mm'

interface RuntimeSetting {
    key: RuntimeKey
    label: string
    unit: string
    def: number
    min: number
    max: number
    names?: string[]
}

// ranges as the driver checks them (acepro-any-klipper assist_diag.RUNTIME_KEYS)
const RUNTIME_SETTINGS: RuntimeSetting[] = [
    { key: 'preload_mm', label: 'Lunghezza precarico', unit: 'mm', def: 650, min: 300, max: 650 },
    { key: 'insertion_filter_ms', label: 'Filtro inserimento', unit: 'ms', def: 500, min: 500, max: 3000 },
    { key: 'assist_segment_mm', label: 'Segmento spinta assist', unit: 'mm', def: 17, min: 5, max: 17 },
    { key: 'assist_speed', label: 'Velocità assist', unit: '', def: 28, min: 10, max: 28 },
    { key: 'host_stop_rewind_mm', label: 'Riavvolgimento dopo stop assist', unit: 'mm', def: 13, min: 0, max: 13 },
    { key: 'input_loss_rewind_mm', label: 'Riavvolgimento a fine bobina', unit: 'mm', def: 0, min: 0, max: 13 },
    {
        key: 'auto_preload_mode',
        label: 'Precarico automatico',
        unit: '',
        def: 1,
        min: 0,
        max: 3,
        names: ['spento', 'originale', 'coordinato', 'solo inserimento'],
    },
]

interface RuntimeRow extends RuntimeSetting {
    value: number
    text: string
    defText: string
    changed: boolean
    saved: boolean
}

@Component
export default class AceFirmwareDiag extends Mixins(AceMixin) {
    readonly aceStateLabel = aceStateLabel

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
        if (present === 1) return "Filamento all'ingresso"
        return present === 0 ? "Nessun filamento all'ingresso" : 'Sconosciuto'
    }

    lastInputLoss(unit: AceUnit): AceInputLoss | null | undefined {
        return 'last_input_loss' in unit.state ? unit.state.last_input_loss : this.diag(unit).last_input_loss
    }

    hasInputLoss(unit: AceUnit): boolean {
        return this.lastInputLoss(unit) !== undefined
    }

    inputLoss(unit: AceUnit): string {
        const loss = this.lastInputLoss(unit)
        if (!loss) return "nessuna dall'avvio dell'ACE"
        return `slot ${loss.slot + 1}, ${this.duration(loss.tick)} dopo l'avvio dell'ACE`
    }

    watchdog(unit: AceUnit): string {
        const wd = this.diag(unit).watchdog
        if (!wd) return ''
        const timeout = `${Math.round(wd.timeout_ms / 1000)} s`
        if (wd.latched)
            return `feed assist fermato sullo slot ${(wd.tracked_slot ?? -1) + 1}: Klipper silente ${timeout}`
        if (wd.tracked_slot !== null) return `sorveglia lo slot ${wd.tracked_slot + 1} (timeout ${timeout})`
        return `inattivo (timeout ${timeout})`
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
        const decision = ['non valutata', 'nessuna richiesta', 'richiesta'][t.decision] ?? t.decision
        return `assist sullo slot ${t.slot + 1}: ultima decisione ${decision}, ${t.changes} cambi in ${t.samples} campioni (maschera GPIO ${t.gpio_mask})`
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
        const text = (s: (typeof RUNTIME_SETTINGS)[number], v: number) =>
            s.names?.[v] ?? `${v}${s.unit ? ' ' + s.unit : ''}`
        const saved = unit.state.runtime_saved ?? {}
        return RUNTIME_SETTINGS.filter((s) => config[s.key] !== undefined).map((s) => ({
            ...s,
            value: config[s.key] as number,
            text: text(s, config[s.key] as number),
            defText: text(s, s.def),
            changed: config[s.key] !== s.def,
            saved: s.key in saved,
        }))
    }

    // ---- editing the runtime settings (saved by the driver, written at every connect)
    editUnit: number | null = null
    draft: Record<string, number> = {}

    get canEditRuntime(): boolean {
        return this.klipperReadyForGui && !this.printerIsPrinting
    }

    startEdit(unit: AceUnit): void {
        this.draft = Object.fromEntries(this.runtimeRows(unit).map((r) => [r.key, r.value]))
        this.editUnit = unit.index
    }

    modeItems(unit: AceUnit, row: RuntimeRow): { text: string; value: number }[] {
        const insertOnly = 'fa_preload_insert_only' in (unit.state.firmware_features ?? {})
        return (row.names ?? []).map((text, value) => ({ text, value })).filter((item) => item.value < 3 || insertOnly)
    }

    draftValid(row: RuntimeRow): boolean {
        const v = Number(this.draft[row.key])
        return Number.isInteger(v) && v >= row.min && v <= row.max
    }

    draftChanges(unit: AceUnit): string[] {
        return this.runtimeRows(unit)
            .filter((r) => Number(this.draft[r.key]) !== r.value)
            .map((r) => `${r.key.toUpperCase()}=${Number(this.draft[r.key])}`)
    }

    canApply(unit: AceUnit): boolean {
        return (
            this.canEditRuntime &&
            this.draftChanges(unit).length > 0 &&
            this.runtimeRows(unit).every((r) => this.draftValid(r))
        )
    }

    applyEdit(unit: AceUnit): void {
        this.aceSend(
            `ACE_RUNTIME_CONFIG INSTANCE=${unit.index} ${this.draftChanges(unit).join(' ')} SAVE=1`,
            `ace_runtime_${unit.index}`
        )
        this.editUnit = null
    }

    hasSaved(unit: AceUnit): boolean {
        return Object.keys(unit.state.runtime_saved ?? {}).length > 0
    }

    forgetSaved(unit: AceUnit): void {
        this.aceConfirm(
            'Torna al config',
            "Eliminare le impostazioni salvate da qui? L'ACE riceve di nuovo i valori di sv08_ace.cfg (default del firmware dove il config non li ha).",
            `ACE_RUNTIME_CONFIG INSTANCE=${unit.index} FORGET=1`
        )
        this.editUnit = null
    }

    // ---- feed assist on the loaded slot
    /** The loaded tool when it is on this unit, else null. */
    assistTool(unit: AceUnit): number | null {
        const tool = this.aceCurrentTool
        return this.aceUnitSlots(unit).some((s) => s.tool === tool) ? tool : null
    }

    assistOn(unit: AceUnit): boolean {
        const fa = unit.state.feed_assist
        if (fa) return fa.requested_slot !== null || fa.active_slot !== null
        return (unit.state.feed_assist_slot ?? -1) >= 0
    }

    toggleAssist(unit: AceUnit): void {
        const tool = this.assistTool(unit)
        if (tool === null) return
        if (!this.assistOn(unit)) {
            this.aceSend(`ACE_ENABLE_FEED_ASSIST T=${tool}`, `ace_assist_${unit.index}`)
            return
        }
        const gcode = `ACE_DISABLE_FEED_ASSIST T=${tool}`
        if (!this.printerIsPrinting) {
            this.aceSend(gcode, `ace_assist_${unit.index}`)
            return
        }
        this.aceConfirm(
            'Ferma feed assist',
            `Durante la stampa, senza feed assist l'estrusore tira ${this.aceToolLabel(tool)} da solo lungo tutto il tubo: può sottoestrudere e far scattare un sensore di groviglio. Fermarlo?`,
            gcode
        )
    }

    // ---- live snapshot (driver diagnostics_live_interval)
    now = Date.now()
    clock: number | null = null

    mounted(): void {
        this.clock = window.setInterval(() => (this.now = Date.now()), 1000)
    }

    beforeDestroy(): void {
        if (this.clock !== null) window.clearInterval(this.clock)
    }

    snapshotAge(unit: AceUnit): string {
        const t = this.diag(unit).snapshot?.time
        if (!t) return ''
        const s = Math.max(0, Math.round(this.now / 1000 - t))
        return s < 5 ? 'in diretta' : `letto ${this.duration(s * 1000)} fa`
    }

    selectorText(unit: AceUnit): string {
        const sel = this.diag(unit).snapshot?.selector
        if (!Array.isArray(sel)) return ''
        return sel[0] === 0 && sel[1] === 0 ? 'libero (Z0)' : `posizione ${sel.join(' → ')}`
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
        if (!d.time) return 'non ancora letto'
        const at = new Date(d.time * 1000).toLocaleTimeString()
        return `letto alle ${at} (${d.reason ?? ''}${d.partial ? ', parziale' : ''})`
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
