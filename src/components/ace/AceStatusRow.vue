<template>
    <div>
        <v-alert v-if="!aceEnabled" dense text type="info" class="mb-3">
            <div class="d-flex align-center flex-wrap">
                <span class="mr-2">ACE Pro support is turned off. Tool changes and slot moves are ignored.</span>
                <v-spacer />
                <v-btn
                    v-if="aceEnablePinName"
                    small
                    color="primary"
                    :disabled="!klipperReadyForGui"
                    @click="aceSetPin(aceEnablePinName, true)">
                    Turn on
                </v-btn>
            </div>
        </v-alert>

        <div class="d-flex flex-wrap align-center">
            <v-chip small label :color="aceCurrentTool >= 0 ? 'primary' : undefined" class="mr-1 mb-1">
                <v-icon x-small left>{{ mdiPrinter3dNozzle }}</v-icon>
                {{ aceCurrentTool >= 0 ? `T${aceCurrentTool} loaded` : 'No tool loaded' }}
            </v-chip>
            <v-chip v-if="positionLabel" small label outlined class="mr-1 mb-1">Filament: {{ positionLabel }}</v-chip>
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
                Endless spool: {{ aceManager.endless_spool_match_mode || 'exact' }}
            </v-chip>
            <v-chip
                v-if="aceToolMapText"
                small
                label
                outlined
                :color="aceManager.tool_map_active ? 'primary' : undefined"
                :close="!printerIsPrinting"
                class="mr-1 mb-1"
                :title="`Tool of the sliced file → ACE slot that prints it${
                    aceManager.tool_map_file ? ` (${aceManager.tool_map_file})` : ''
                }`"
                @click:close="aceSend('ACE_CLEAR_TOOL_MAP', 'ace_tool_map')">
                Mapping: {{ aceToolMapText }}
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
                Unload T{{ aceCurrentTool }}
            </v-btn>
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import { mdiPrinter3dNozzle } from '@mdi/js'
import AceMixin from '@/components/mixins/ace'

const POSITION_LABELS: Record<string, string> = {
    bowden: 'in bowden (unloaded)',
    splitter: 'at splitter',
    toolhead: 'at toolhead',
    nozzle: 'in nozzle',
}

@Component
export default class AceStatusRow extends Mixins(AceMixin) {
    mdiPrinter3dNozzle = mdiPrinter3dNozzle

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
            label: value === true ? 'filament' : 'empty',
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
        this.aceConfirm('Unload tool', `Unload T${this.aceCurrentTool} back to the ACE?`, 'ACE_CHANGE_TOOL TOOL=-1')
    }
}
</script>
