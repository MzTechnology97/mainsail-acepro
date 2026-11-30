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
        <v-row dense>
            <v-col cols="4" class="text-center">
                <div class="text-h5">{{ stats.tool_changes || 0 }}</div>
                <div class="text-body-2">Tool changes</div>
            </v-col>
            <v-col cols="4" class="text-center">
                <div class="text-h5">{{ stats.cuts || 0 }}</div>
                <div class="text-body-2">{{ aceHasCutter ? 'Filament cuts' : 'Tip formings' }}</div>
            </v-col>
            <v-col cols="4" class="text-center">
                <div class="text-h5">{{ purgeGrams }} g</div>
                <div class="text-body-2">Purged ({{ purgeMetres }} m)</div>
            </v-col>
        </v-row>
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
import AceMixin from '@/components/mixins/ace'
import { ACE_GRAMS_PER_MM } from '@/plugins/aceHelpers'
import { AceStats, AceUnit } from '@/types/ace'

const CUTTER_SERVICE_CUTS = 2000

@Component
export default class AceHealth extends Mixins(AceMixin) {
    get stats(): AceStats {
        return this.aceManager?.stats ?? {}
    }

    get purgeGrams(): number {
        return Math.round((this.stats.purge_mm ?? 0) * ACE_GRAMS_PER_MM)
    }

    get purgeMetres(): number {
        return Math.round((this.stats.purge_mm ?? 0) / 10) / 100
    }

    get cutWarning(): string {
        if (!this.aceHasCutter || (this.stats.cuts ?? 0) < CUTTER_SERVICE_CUTS) return ''
        return `The cutter has made ${CUTTER_SERVICE_CUTS} cuts or more. Check the blade and the lever.`
    }

    chamber(unit: AceUnit): string {
        const temp = unit.state.temp
        const parts = [typeof temp === 'number' && temp > 0 ? `${temp}°C` : '--']
        if (unit.state.humidity) parts.push(`${unit.state.humidity}% RH`)
        return parts.join(' · ')
    }

    resetStats(): void {
        this.aceConfirm('Reset counters', 'Reset the tool change, cut and purge counters to zero?', 'ACE_RESET_STATS')
    }
}
</script>
