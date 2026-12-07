<template>
    <div>
        <v-alert v-if="!aceEnabled" dense text type="info" class="mb-3">
            <div class="d-flex align-center flex-wrap">
                <span class="mr-2">
                    Supporto ACE Pro disattivato. Cambi tool e movimenti degli slot vengono ignorati.
                </span>
                <v-spacer />
                <v-btn
                    v-if="aceEnablePinName"
                    small
                    color="primary"
                    :disabled="!klipperReadyForGui"
                    @click="aceSetPin(aceEnablePinName, true)">
                    Attiva
                </v-btn>
            </div>
        </v-alert>

        <div class="ace-status-row">
            <v-chip small outlined :color="status.color" :title="status.hint">
                <v-icon left small>{{ status.color === 'success' ? mdiCheckCircle : mdiAlertCircleOutline }}</v-icon>
                {{ status.text }}
            </v-chip>
            <v-chip small outlined :color="aceCurrentTool >= 0 ? 'primary' : undefined">
                <v-icon left small>{{ mdiPrinter3dNozzle }}</v-icon>
                {{ aceCurrentTool >= 0 ? `${aceToolLabel(aceCurrentTool)} caricato` : 'Nessun tool caricato' }}
            </v-chip>
            <v-chip v-if="positionLabel" small outlined>Filamento: {{ positionLabel }}</v-chip>
            <v-chip v-for="sensor in sensors" :key="sensor.name" small outlined :color="sensor.color">
                {{ sensor.name }}: {{ sensor.label }}
            </v-chip>
            <v-chip v-if="endlessOn" small outlined color="success">
                <v-icon left small>{{ mdiAllInclusive }}</v-icon>
                Runout swap: {{ aceStateLabel(aceManager.endless_spool_match_mode || 'exact') }}
            </v-chip>
            <v-chip
                v-if="aceToolMapText"
                small
                outlined
                :color="aceManager.tool_map_active ? 'primary' : undefined"
                :close="!printerIsPrinting"
                :title="`Tool nel file → slot ACE che lo stampa${
                    aceManager.tool_map_file ? ` (${aceManager.tool_map_file})` : ''
                }`"
                @click:close="aceSend('ACE_CLEAR_TOOL_MAP', 'ace_tool_map')">
                Mappatura: {{ aceToolMapText }}
            </v-chip>
            <v-chip
                v-if="aceManager.print_mapping && aceManager.print_mapping.ok === false"
                small
                outlined
                color="error"
                :title="aceManager.print_mapping.filename">
                <v-icon left small>{{ mdiAlertCircleOutline }}</v-icon>
                Avvio bloccato: {{ aceManager.print_mapping.error }}
            </v-chip>
            <template v-if="!hideUnload && aceCurrentTool >= 0">
                <v-spacer />
                <v-btn
                    x-small
                    outlined
                    color="warning"
                    :disabled="!aceCanUnload"
                    :loading="loadings.includes('ace_unload')"
                    @click="aceUnloadCurrent">
                    Scarica {{ aceToolLabel(aceCurrentTool) }}
                </v-btn>
            </template>
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { mdiAlertCircleOutline, mdiAllInclusive, mdiCheckCircle, mdiPrinter3dNozzle } from '@mdi/js'
import AceMixin from '@/components/mixins/ace'
import { aceStateLabel } from '@/components/ace/aceLabels'

const POSITION_LABELS: Record<string, string> = {
    bowden: 'nel bowden (scaricato)',
    splitter: 'allo splitter',
    toolhead: 'al toolhead',
    nozzle: "nell'ugello",
}

@Component
export default class AceStatusRow extends Mixins(AceMixin) {
    /** The K2-style panel has its own unload buttons (header and filament path). */
    @Prop({ type: Boolean, default: false }) readonly hideUnload!: boolean

    mdiAlertCircleOutline = mdiAlertCircleOutline
    mdiAllInclusive = mdiAllInclusive
    mdiCheckCircle = mdiCheckCircle
    mdiPrinter3dNozzle = mdiPrinter3dNozzle
    readonly aceStateLabel = aceStateLabel

    get positionLabel(): string {
        // without [save_variables] the driver keeps the position to itself
        if (this.aceFilamentPosition === 'unknown') return ''
        return POSITION_LABELS[this.aceFilamentPosition] ?? this.aceFilamentPosition
    }

    get endlessOn(): boolean {
        return this.aceManager?.endless_spool_enabled === true
    }

    get sensors(): { name: string; label: string; color?: string }[] {
        const describe = (name: string, value: boolean | null | undefined) => ({
            name,
            label: value === true ? 'filamento' : 'vuoto',
            color: value === true ? 'success' : 'grey',
            known: typeof value === 'boolean',
        })

        return [
            describe('Toolhead', this.aceManager?.toolhead_sensor),
            describe('Splitter', this.aceManager?.rdm_sensor),
        ]
            .filter((sensor) => sensor.known)
            .map(({ name, label, color }) => ({ name, label, color }))
    }

    /** Like K2's "OK · IDLE": the worst unit connection, then what the ACE is doing. */
    get status(): { text: string; color: string; hint: string } {
        const units = this.aceUnits
        const worst = units.find((unit) => this.aceConnectionColor(unit) === 'error') ??
            units.find((unit) => this.aceConnectionColor(unit) !== 'success') ?? units[0]
        const connection = aceStateLabel(worst?.state.connection_state) || 'nessun dato'
        let activity = 'inattivo'
        if (!this.aceEnabled) activity = 'supporto disattivato'
        else if (this.aceToolchangeActive) activity = 'cambio tool'
        else if (this.printerIsPrinting) activity = 'in stampa'
        const color = worst ? (this.aceConnectionColor(worst) ?? 'grey') : 'error'
        const hint = units
            .map((unit) => `ACE ${unit.index + 1}: ${aceStateLabel(unit.state.connection_state) || 'nessun dato'}`)
            .join(' · ')
        return { text: `${connection.toUpperCase()} · ${activity.toUpperCase()}`, color, hint }
    }
}
</script>

<style scoped>
.ace-status-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
}
</style>
