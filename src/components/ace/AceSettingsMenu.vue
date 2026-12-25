<template>
    <v-menu bottom left offset-y :close-on-content-click="false" min-width="300">
        <template #activator="{ on, attrs }">
            <v-btn icon tile title="Impostazioni ACE" aria-label="Impostazioni ACE" v-bind="attrs" v-on="on">
                <v-icon>{{ mdiCog }}</v-icon>
            </v-btn>
        </template>

        <v-list dense>
            <v-list-item v-if="aceEnablePinName">
                <v-switch
                    :input-value="aceEnabled"
                    label="Supporto ACE Pro"
                    hide-details
                    class="mt-0"
                    :disabled="!klipperReadyForGui"
                    @change="aceSetPin(aceEnablePinName, $event)" />
            </v-list-item>
            <v-list-item>
                <v-switch
                    :input-value="endlessSpool"
                    label="Runout swap"
                    hide-details
                    class="mt-0"
                    :disabled="!klipperReadyForGui"
                    @change="setEndlessSpool" />
            </v-list-item>
            <v-list-item v-if="endlessSpool">
                <v-select
                    :value="endlessMode"
                    :items="endlessModes"
                    label="Runout swap: abbina bobina per"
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
                    :label="
                        aceUnits.length > 1 ? `Sync inventario RFID (ACE ${unit.index + 1})` : 'Sync inventario RFID'
                    "
                    hint="Solo fino al riavvio: poi torna a valere [ace] rfid_inventory_sync_enabled"
                    persistent-hint
                    class="mt-0 mb-1"
                    :disabled="!klipperReadyForGui"
                    @change="setRfidSync(unit.index, $event)" />
            </v-list-item>

            <template v-if="logic">
                <v-divider class="my-1" />
                <v-subheader class="ace-menu-header">Logica driver</v-subheader>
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
            <v-subheader class="ace-menu-header">Visualizzazione</v-subheader>
            <v-list-item>
                <v-btn-toggle :value="aceLayout" mandatory dense @change="setLayout">
                    <v-btn v-for="item in layouts" :key="item.id" :value="item.id" small :title="item.title">
                        <v-icon small>{{ item.icon }}</v-icon>
                    </v-btn>
                </v-btn-toggle>
            </v-list-item>

            <v-divider class="my-1" />
            <v-list-item :disabled="!aceCanMove" @click="confirmRun(smartLoadText, 'ACE_SMART_LOAD')">
                <v-list-item-title>Carico intelligente (verifica tutti gli slot)</v-list-item-title>
            </v-list-item>
            <v-list-item :disabled="!aceCanMove" @click="confirmRun(smartUnloadText, 'ACE_SMART_UNLOAD')">
                <v-list-item-title>Scarico intelligente</v-list-item-title>
            </v-list-item>
            <v-list-item :disabled="!aceCanMove" @click="confirmRun(unloadAllText, 'ACE_FULL_UNLOAD TOOL=ALL')">
                <v-list-item-title>Scarica tutte le bobine</v-list-item-title>
            </v-list-item>
            <v-list-item v-if="aceHasCutter" :disabled="!aceCanMove" @click="confirmRun(cutText, 'CUT_TIP')">
                <v-list-item-title>Prova la taglierina</v-list-item-title>
            </v-list-item>
            <v-list-item :disabled="!klipperReadyForGui" @click="aceSend('ACE_QUERY_SLOTS', 'ace_refresh')">
                <v-list-item-title>Aggiorna slot</v-list-item-title>
            </v-list-item>
            <v-list-item v-if="aceRfidScanUnits.length" :disabled="!aceCanRfidScan" @click="aceScanAllRfid">
                <v-list-item-title>Rileggi RFID in tutti gli slot</v-list-item-title>
            </v-list-item>
            <v-list-item
                :disabled="!klipperReadyForGui || !aceEnabled"
                @click="aceSend('ACE_RECONNECT', 'ace_reconnect')">
                <v-list-item-title>Riconnetti unità ACE</v-list-item-title>
            </v-list-item>
            <v-list-item
                :disabled="!klipperReadyForGui || printerIsPrinting"
                @click="confirmRun(resetText, 'ACE_RESET_ACTIVE_TOOLHEAD')">
                <v-list-item-title class="error--text">Reimposta tool attivo…</v-list-item-title>
            </v-list-item>

            <v-divider class="my-1" />
            <v-list-item @click="aceOpenLibrary()">
                <v-list-item-title>Libreria filamenti…</v-list-item-title>
            </v-list-item>
            <v-list-item @click="aceUi.health = true">
                <v-list-item-title>Stato e contatori…</v-list-item-title>
            </v-list-item>
            <v-list-item v-if="aceHasCutter" @click="aceUi.cutterWizard = true">
                <v-list-item-title>Calibrazione taglierina…</v-list-item-title>
            </v-list-item>
            <v-list-item v-if="$route.path !== '/ace'" to="/ace">
                <v-list-item-title>Apri la pagina ACE completa</v-list-item-title>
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
        { id: 'grid', title: 'Schede', icon: mdiViewGrid },
        { id: 'strip', title: 'Striscia compatta', icon: mdiDotsHorizontal },
        { id: 'rack', title: 'Rack bobine', icon: mdiServer },
        { id: 'table', title: 'Tabella', icon: mdiTable },
    ]

    readonly endlessModes: { value: AceEndlessSpoolMode; text: string }[] = [
        { value: 'exact', text: 'Materiale e colore' },
        { value: 'material', text: 'Solo materiale' },
        { value: 'next', text: 'Prossimo slot pronto' },
    ]

    readonly smartLoadText = "Portare ogni slot caricato fino al sensore del toolhead per verificare l'inventario?"
    readonly smartUnloadText = 'Scaricare il filamento presente nel toolhead, usando i sensori per trovarlo?'
    readonly unloadAllText = 'Ritrarre del tutto ogni bobina caricata nella sua unità ACE?'
    readonly cutText = 'Portare il toolhead alla taglierina e tagliare ora il filamento?'
    readonly resetText =
        'Azzerare il tool caricato (nessuno) e riportare la posizione del filamento a bowden? ' +
        'Usare solo dopo un errore, quando tutto il filamento è stato ritirato oltre lo splitter.'

    // Driver behaviours (ACE_SET_LOGIC); the driver saves them, so they survive a restart.
    readonly logicSwitches: { name: string; label: string; hint: string }[] = [
        {
            name: 'spool_handoff',
            label: 'Passaggio a fine bobina',
            hint: 'A fine bobina, una bobina identica segue la coda della vecchia senza fermarsi',
        },
        {
            name: 'stall_pause',
            label: 'Pausa se il filamento si ferma',
            hint: "L'ACE non ha spinto per 150 mm di estrusione: ugello intasato o inceppamento",
        },
        {
            name: 'prefer_loaded',
            label: 'Tieni una bobina identica già caricata',
            hint: 'Solo se non hai scelto uno slot né una sequenza manuale',
        },
        {
            name: 'auto_unload',
            label: 'Scarica a fine stampa',
            hint: 'Solo a stampa completata: non dopo un annullamento o un errore',
        },
        {
            name: 'orbiter_first',
            label: 'ACE fermo durante lo scarico',
            hint: "L'estrusore forma la punta ed estrae il filamento da solo, poi l'ACE ritrae",
        },
        {
            name: 'orbiter_follow',
            label: "ACE che segue l'estrusore nello scarico (prova)",
            hint: "Con 'ACE fermo': mentre l'estrusore ritrae, l'ACE riavvolge solo quanto l'estrusore ha già ritirato",
        },
        {
            name: 'slot_pa',
            label: 'Pressure advance della bobina',
            hint: 'Al caricamento usa il PA del filamento in libreria (altrimenti quello di printer.cfg); un PA nel G-code vince',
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
