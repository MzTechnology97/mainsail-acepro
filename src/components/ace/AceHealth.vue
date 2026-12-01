<template>
    <div class="ace-health">
        <div class="text-subtitle-2 mb-1">Units</div>
        <v-simple-table dense>
            <thead>
                <tr>
                    <th>Unit</th>
                    <th>Connection</th>
                    <th>Firmware</th>
                    <th>Port</th>
                    <th>Protocol</th>
                    <th>RFID sync</th>
                    <th>Chamber</th>
                    <th v-if="showFeedAssist">Feed assist</th>
                    <th v-if="showDryer">Dryer</th>
                    <th />
                </tr>
            </thead>
            <tbody>
                <tr v-for="unit in aceUnits" :key="unit.index">
                    <td class="font-weight-bold text-no-wrap">ACE {{ unit.index + 1 }}</td>
                    <td>
                        <v-chip x-small label :color="aceConnectionColor(unit)">
                            {{ unit.state.connection_state || 'no data' }}
                        </v-chip>
                    </td>
                    <td>{{ unit.state.firmware || '–' }}</td>
                    <td class="text-body-2">{{ unit.state.usb_port || '–' }}</td>
                    <td class="text-body-2">{{ unit.state.protocol || '–' }}</td>
                    <td>{{ unit.state.rfid_sync_enabled ? 'on' : 'off' }}</td>
                    <td>{{ chamber(unit) }}</td>
                    <td v-if="showFeedAssist" class="text-no-wrap">{{ feedAssist(unit) }}</td>
                    <td v-if="showDryer" class="text-no-wrap">{{ dryer(unit) }}</td>
                    <td class="text-right text-no-wrap">
                        <v-btn
                            small
                            text
                            :disabled="!klipperReadyForGui || !aceEnabled"
                            @click="aceSend(`ACE_RECONNECT INSTANCE=${unit.index}`, 'ace_reconnect')">
                            Reconnect
                        </v-btn>
                    </td>
                </tr>
            </tbody>
        </v-simple-table>
        <div class="mt-2">
            <v-btn small outlined :disabled="!klipperReadyForGui" @click="aceSend('ACE_GET_CONNECTION_STATUS')">
                Connection report in console
            </v-btn>
        </div>

        <div class="text-subtitle-2 mt-4 mb-1">Counters</div>
        <v-simple-table dense>
            <template v-for="group in counterGroups">
                <tbody :key="group.title">
                    <tr>
                        <th colspan="3">{{ group.title }}</th>
                    </tr>
                    <tr v-for="counter in group.counters" :key="counter.key">
                        <td>{{ counter.label }}</td>
                        <td class="text-right text-no-wrap font-weight-bold">{{ counter.value }}</td>
                        <td class="text-right ace-health-reset">
                            <v-btn
                                icon
                                x-small
                                :title="`Reset ${counter.label}`"
                                :aria-label="`Reset ${counter.label}`"
                                :disabled="!klipperReadyForGui"
                                @click="resetStat(counter)">
                                <v-icon x-small>{{ mdiRestore }}</v-icon>
                            </v-btn>
                        </td>
                    </tr>
                </tbody>
            </template>
        </v-simple-table>
        <div class="text-body-2 mt-1">
            Purge weight assumes 1.75 mm PLA. Counting started when the driver was updated.
        </div>
        <div v-if="cutWarning" class="text-body-2 warning--text mt-2">{{ cutWarning }}</div>
        <div class="mt-2">
            <v-btn small text color="error" :disabled="!klipperReadyForGui" @click="resetStats">Reset counters…</v-btn>
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import { mdiRestore } from '@mdi/js'
import AceMixin from '@/components/mixins/ace'
import { ACE_GRAMS_PER_MM, aceDryerRemainSeconds, aceDryerState, aceFormatDuration } from '@/plugins/aceHelpers'
import { AceStats, AceUnit } from '@/types/ace'

const CUTTER_SERVICE_CUTS = 2000

type StatName = keyof AceStats

const COUNTER_GROUPS: { title: string; names: StatName[] }[] = [
    { title: 'Filament moves', names: ['loads', 'unloads', 'tool_changes', 'runout_swaps'] },
    { title: 'Tip and purge', names: ['tip_forms', 'cuts', 'purge_mm'] },
    {
        title: 'Recoveries',
        names: ['refeeds', 'feed_assist_restores', 'assist_drops', 'input_losses', 'disconnects', 'tangle_pauses'],
    },
]

const COUNTER_LABELS: Record<StatName, string> = {
    loads: 'Loads',
    unloads: 'Unloads',
    tool_changes: 'Tool changes',
    runout_swaps: 'Runout swaps',
    tip_forms: 'Tip formings',
    cuts: 'Cuts',
    purge_mm: 'Purged',
    refeeds: 'Refeeds',
    feed_assist_restores: 'Feed-assist restores',
    disconnects: 'USB disconnects',
    tangle_pauses: 'Tangle pauses',
    assist_drops: 'Feed-assist drops (ACE)',
    input_losses: 'Input losses (ACE)',
}

interface CounterRow {
    key: StatName
    label: string
    value: string
}

@Component
export default class AceHealth extends Mixins(AceMixin) {
    mdiRestore = mdiRestore

    get stats(): AceStats {
        return this.aceManager?.stats ?? {}
    }

    /** Only the counters the driver publishes. */
    get counterGroups(): { title: string; counters: CounterRow[] }[] {
        return COUNTER_GROUPS.map(({ title, names }) => ({
            title,
            counters: names
                .filter((key) => typeof this.stats[key] === 'number')
                .map((key) => ({ key, label: this.counterLabel(key), value: this.counterValue(key) })),
        })).filter((group) => group.counters.length > 0)
    }

    get showFeedAssist(): boolean {
        return this.aceUnits.some((u) => typeof u.state.feed_assist_slot === 'number')
    }

    get showDryer(): boolean {
        return this.aceUnits.some((u) => !!(u.state.dryer_status ?? u.state.dryer))
    }

    get cutWarning(): string {
        if (!this.aceHasCutter || (this.stats.cuts ?? 0) < CUTTER_SERVICE_CUTS) return ''
        return `The cutter has made ${CUTTER_SERVICE_CUTS} cuts or more. Check the blade and the lever.`
    }

    counterLabel(key: StatName): string {
        // drivers without tip_forms counted tip formings as cuts
        if (key === 'cuts' && !this.aceHasCutter && typeof this.stats.tip_forms !== 'number') return 'Tip formings'
        return COUNTER_LABELS[key]
    }

    counterValue(key: StatName): string {
        const value = Number(this.stats[key]) || 0
        if (key !== 'purge_mm') return String(Math.round(value))
        return `${Math.round(value / 10) / 100} m · ${Math.round(value * ACE_GRAMS_PER_MM)} g`
    }

    chamber(unit: AceUnit): string {
        const temp = unit.state.temp
        const parts = [typeof temp === 'number' && temp > 0 ? `${temp}°C` : '--']
        if (unit.state.humidity) parts.push(`${unit.state.humidity}% RH`)
        return parts.join(' · ')
    }

    feedAssist(unit: AceUnit): string {
        const slot = unit.state.feed_assist_slot
        const count = unit.state.feed_assist_count
        const parts = [typeof slot === 'number' && slot >= 0 ? `slot ${slot + 1}` : 'off']
        // OpenACE firmware tells what the unit itself is doing
        const phase = unit.state.feed_assist?.phase
        if (phase) parts.push(`ACE ${phase.replace(/_/g, ' ')}`)
        if (typeof count === 'number') parts.push(`count ${count}`)
        return parts.join(' · ')
    }

    dryer(unit: AceUnit): string {
        const status = this.aceUnitDryer(unit)
        const state = aceDryerState(status)
        if (state === 'error') return status.status ?? 'error'
        if (state === 'idle') return 'off'
        const remain = aceFormatDuration(aceDryerRemainSeconds(status, unit.index))
        return `${status.target_temp ?? '--'}°C · ${remain} left`
    }

    resetStat(counter: CounterRow): void {
        this.aceConfirm('Reset counter', `Reset "${counter.label}" to zero?`, `ACE_RESET_STATS WHAT=${counter.key}`)
    }

    resetStats(): void {
        this.aceConfirm('Reset counters', 'Reset all ACE counters to zero?', 'ACE_RESET_STATS')
    }
}
</script>

<style scoped>
.ace-health-reset {
    width: 1%;
}
</style>
