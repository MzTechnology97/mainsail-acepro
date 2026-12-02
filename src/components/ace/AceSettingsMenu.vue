<template>
    <v-menu bottom left offset-y :close-on-content-click="false" min-width="300">
        <template #activator="{ on, attrs }">
            <v-btn icon tile title="ACE settings" aria-label="ACE settings" v-bind="attrs" v-on="on">
                <v-icon>{{ mdiCog }}</v-icon>
            </v-btn>
        </template>

        <v-list dense>
            <v-list-item v-if="aceEnablePinName">
                <v-switch
                    :input-value="aceEnabled"
                    label="ACE Pro support"
                    hide-details
                    class="mt-0"
                    :disabled="!klipperReadyForGui"
                    @change="aceSetPin(aceEnablePinName, $event)" />
            </v-list-item>
            <v-list-item>
                <v-switch
                    :input-value="endlessSpool"
                    label="Endless spool"
                    hide-details
                    class="mt-0"
                    :disabled="!klipperReadyForGui"
                    @change="setEndlessSpool" />
            </v-list-item>
            <v-list-item v-if="endlessSpool">
                <v-select
                    :value="endlessMode"
                    :items="endlessModes"
                    label="Match spool by"
                    dense
                    outlined
                    hide-details
                    class="my-1"
                    :disabled="!klipperReadyForGui"
                    @change="aceSend(`ACE_SET_ENDLESS_SPOOL_MODE MODE=${$event}`, 'ace_endless')" />
            </v-list-item>
            <v-list-item v-for="unit in aceUnits" :key="unit.index">
                <v-switch
                    :input-value="unit.state.rfid_sync_enabled === true"
                    :label="aceUnits.length > 1 ? `RFID inventory sync (ACE ${unit.index + 1})` : 'RFID inventory sync'"
                    hint="Runtime only: [ace] rfid_inventory_sync_enabled applies again after a restart"
                    persistent-hint
                    class="mt-0 mb-1"
                    :disabled="!klipperReadyForGui"
                    @change="setRfidSync(unit.index, $event)" />
            </v-list-item>

            <template v-if="logic">
                <v-divider class="my-1" />
                <v-subheader class="ace-menu-header">Driver logic</v-subheader>
                <v-list-item v-for="item in logicSwitches" :key="item.name">
                    <v-switch
                        :input-value="logic[item.name] === true"
                        :label="item.label"
                        :hint="item.hint"
                        persistent-hint
                        class="mt-0 mb-1"
                        :disabled="!klipperReadyForGui"
                        @change="setLogic(item.name, $event)" />
                </v-list-item>
            </template>

            <v-divider class="my-1" />
            <v-subheader class="ace-menu-header">Layout</v-subheader>
            <v-list-item>
                <v-btn-toggle :value="aceLayout" mandatory dense @change="setLayout">
                    <v-btn v-for="item in layouts" :key="item.id" :value="item.id" small :title="item.title">
                        <v-icon small>{{ item.icon }}</v-icon>
                    </v-btn>
                </v-btn-toggle>
            </v-list-item>

            <v-divider class="my-1" />
            <v-list-item :disabled="!aceCanMove" @click="confirmRun(smartLoadText, 'ACE_SMART_LOAD')">
                <v-list-item-title>Smart load (verify all slots)</v-list-item-title>
            </v-list-item>
            <v-list-item :disabled="!aceCanMove" @click="confirmRun(smartUnloadText, 'ACE_SMART_UNLOAD')">
                <v-list-item-title>Smart unload</v-list-item-title>
            </v-list-item>
            <v-list-item :disabled="!aceCanMove" @click="confirmRun(unloadAllText, 'ACE_FULL_UNLOAD TOOL=ALL')">
                <v-list-item-title>Unload all spools</v-list-item-title>
            </v-list-item>
            <v-list-item v-if="aceHasCutter" :disabled="!aceCanMove" @click="confirmRun(cutText, 'CUT_TIP')">
                <v-list-item-title>Test the cutter</v-list-item-title>
            </v-list-item>
            <v-list-item :disabled="!klipperReadyForGui" @click="aceSend('ACE_QUERY_SLOTS', 'ace_refresh')">
                <v-list-item-title>Refresh slots</v-list-item-title>
            </v-list-item>
            <v-list-item
                :disabled="!klipperReadyForGui || !aceEnabled"
                @click="aceSend('ACE_RECONNECT', 'ace_reconnect')">
                <v-list-item-title>Reconnect ACE units</v-list-item-title>
            </v-list-item>
            <v-list-item
                :disabled="!klipperReadyForGui || printerIsPrinting"
                @click="confirmRun(resetText, 'ACE_RESET_ACTIVE_TOOLHEAD')">
                <v-list-item-title class="error--text">Reset active tool…</v-list-item-title>
            </v-list-item>

            <v-divider class="my-1" />
            <v-list-item @click="aceOpenLibrary()">
                <v-list-item-title>Filament library…</v-list-item-title>
            </v-list-item>
            <v-list-item @click="aceUi.health = true">
                <v-list-item-title>Health and counters…</v-list-item-title>
            </v-list-item>
            <v-list-item v-if="aceHasCutter" @click="aceUi.cutterWizard = true">
                <v-list-item-title>Cutter calibration…</v-list-item-title>
            </v-list-item>
            <v-list-item v-if="$route.path !== '/ace'" to="/ace">
                <v-list-item-title>Open the full ACE page</v-list-item-title>
            </v-list-item>
        </v-list>
    </v-menu>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import { mdiCog, mdiDotsHorizontal, mdiServer, mdiTable, mdiViewGrid } from '@mdi/js'
import AceMixin, { aceUi } from '@/components/mixins/ace'
import { AceEndlessSpoolMode, AceLayout } from '@/types/ace'

@Component
export default class AceSettingsMenu extends Mixins(AceMixin) {
    mdiCog = mdiCog

    readonly aceUi = aceUi

    readonly layouts: { id: AceLayout; title: string; icon: string }[] = [
        { id: 'grid', title: 'Cards', icon: mdiViewGrid },
        { id: 'strip', title: 'Compact strip', icon: mdiDotsHorizontal },
        { id: 'rack', title: 'Spool rack', icon: mdiServer },
        { id: 'table', title: 'Table', icon: mdiTable },
    ]

    readonly endlessModes: { value: AceEndlessSpoolMode; text: string }[] = [
        { value: 'exact', text: 'Material and color' },
        { value: 'material', text: 'Material only' },
        { value: 'next', text: 'Next ready slot' },
    ]

    readonly smartLoadText = 'Feed every loaded slot to the toolhead sensor to check the inventory?'
    readonly smartUnloadText = 'Unload whatever filament is in the toolhead, using the sensors to find it?'
    readonly unloadAllText = 'Retract every loaded spool all the way back into its ACE unit?'
    readonly cutText = 'Move the toolhead to the cutter and cut the filament now?'
    readonly resetText =
        'Clear the loaded tool (set it to none) and the filament position back to bowden? ' +
        'Use only after an error, once all filament has been pulled back past the splitter.'

    // Driver behaviours (ACE_SET_LOGIC); the driver saves them, so they survive a restart.
    readonly logicSwitches: { name: string; label: string; hint: string }[] = [
        {
            name: 'spool_handoff',
            label: 'Spool end handoff',
            hint: 'At a spool end, an identical spool follows the old tail without stopping',
        },
        {
            name: 'stall_pause',
            label: 'Pause when the filament stops',
            hint: 'The ACE did not push for 150 mm of extrusion: clogged nozzle or jam',
        },
        {
            name: 'prefer_loaded',
            label: 'Keep an identical loaded spool',
            hint: 'Only when you picked no slot and set no manual sequence',
        },
        {
            name: 'auto_unload',
            label: 'Unload at the end of a print',
            hint: 'Only a finished print: not after a cancel or an error',
        },
        {
            name: 'orbiter_first',
            label: 'ACE still during the unload',
            hint: 'The extruder forms the tip and pulls the filament out alone, then the ACE retracts',
        },
    ]

    get logic(): Record<string, boolean> | null {
        return this.aceManager?.logic ?? null
    }

    setLogic(name: string, on: boolean): void {
        this.aceSend(`ACE_SET_LOGIC NAME=${name} ENABLE=${on ? 1 : 0}`, 'ace_logic')
    }

    get endlessSpool(): boolean {
        return this.aceManager?.endless_spool_enabled === true
    }

    get endlessMode(): AceEndlessSpoolMode {
        return this.aceManager?.endless_spool_match_mode ?? 'exact'
    }

    confirmRun(text: string, gcode: string): void {
        this.aceConfirm('ACE Pro', text, gcode)
    }

    // Printers with an [output_pin endless_spool] toggle poll that pin and push it to the driver,
    // so flip the pin instead of calling the driver directly.
    setEndlessSpool(on: boolean): void {
        const pin = this.aceOutputPinName('endless_spool')
        if (pin) {
            this.aceSetPin(pin, on)
            return
        }
        this.aceSend(on ? 'ACE_ENABLE_ENDLESS_SPOOL' : 'ACE_DISABLE_ENDLESS_SPOOL', 'ace_endless')
    }

    setRfidSync(instance: number, on: boolean): void {
        this.aceSend(`${on ? 'ACE_ENABLE_RFID_SYNC' : 'ACE_DISABLE_RFID_SYNC'} INSTANCE=${instance}`, 'ace_rfid')
    }

    setLayout(layout: AceLayout): void {
        this.$store.dispatch('gui/saveSetting', { name: 'ace.layout', value: layout })
    }
}
</script>

<style scoped>
.ace-menu-header {
    height: 28px;
}
</style>
