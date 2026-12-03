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

        <div class="d-flex flex-wrap align-center">
            <v-chip small label :color="aceCurrentTool >= 0 ? 'primary' : undefined" class="mr-1 mb-1">
                <v-icon x-small left>{{ mdiPrinter3dNozzle }}</v-icon>
                {{ aceCurrentTool >= 0 ? `T${aceCurrentTool} caricato` : 'Nessun tool caricato' }}
            </v-chip>
            <v-chip v-if="positionLabel" small label outlined class="mr-1 mb-1">Filamento: {{ positionLabel }}</v-chip>
            <v-chip
                v-for="sensor in sensors"
                :key="sensor.name"
                small
                label
                outlined
                :color="sensor.color"
                class="mr-1 mb-1">
                {{ sensor.name }}: {{ sensor.label }}
            </v-chip>
            <v-chip v-if="endlessOn" small label outlined color="success" class="mr-1 mb-1">
                Endless spool: {{ aceStateLabel(aceManager.endless_spool_match_mode || 'exact') }}
            </v-chip>
            <v-chip
                v-if="aceToolMapText"
                small
                label
                outlined
                :color="aceManager.tool_map_active ? 'primary' : undefined"
                :close="!printerIsPrinting"
                class="mr-1 mb-1"
                :title="`Tool nel file → slot ACE che lo stampa${
                    aceManager.tool_map_file ? ` (${aceManager.tool_map_file})` : ''
                }`"
                @click:close="aceSend('ACE_CLEAR_TOOL_MAP', 'ace_tool_map')">
                Mappatura: {{ aceToolMapText }}
            </v-chip>
            <v-spacer />
            <v-btn
                v-if="aceCurrentTool >= 0"
                x-small
                outlined
                color="warning"
                class="mb-1"
                :disabled="!aceCanMove"
                :loading="loadings.includes('ace_unload')"
                @click="unload">
                Scarica T{{ aceCurrentTool }}
            </v-btn>
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import { mdiPrinter3dNozzle } from '@mdi/js'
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

    unload(): void {
        this.aceConfirm(
            'Scarica tool',
            `Scaricare T${this.aceCurrentTool} riportandolo nell'ACE?`,
            'ACE_CHANGE_TOOL TOOL=-1'
        )
    }
}
</script>
