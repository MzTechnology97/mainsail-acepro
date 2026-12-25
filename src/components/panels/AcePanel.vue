<template>
    <panel v-if="showPanel" :icon="mdiTrayFull" title="ACE Pro" :collapsible="true" card-class="ace-panel">
        <template #buttons>
            <v-btn
                v-if="!compactHeader"
                icon
                tile
                title="Libreria filamenti"
                aria-label="Libreria filamenti"
                @click="aceOpenLibrary()">
                <v-icon>{{ mdiDatabase }}</v-icon>
            </v-btn>
            <v-btn
                v-if="!compactHeader && aceRfidScanUnits.length"
                icon
                tile
                title="Rileggi RFID in tutti gli slot"
                aria-label="Rileggi RFID in tutti gli slot"
                :disabled="!aceCanRfidScan"
                :loading="loadings.includes('ace_rfid_scan')"
                @click="aceScanAllRfid">
                <v-icon>{{ mdiNfcSearchVariant }}</v-icon>
            </v-btn>
            <v-btn
                icon
                tile
                :title="aceCurrentTool >= 0 ? `Scarica T${aceCurrentTool}` : 'Scarica'"
                aria-label="Scarica"
                :disabled="!aceCanUnload"
                :loading="loadings.includes('ace_unload')"
                @click="aceUnloadCurrent">
                <v-icon>{{ mdiEject }}</v-icon>
            </v-btn>
            <ace-settings-menu />
        </template>

        <v-card-text class="ace-content">
            <ace-status-row hide-unload />
            <ace-progress class="mt-3" />
            <ace-path />

            <div class="ace-units">
                <template v-if="aceLayout === 'grid'">
                    <ace-unit-grid v-for="unit in aceUnits" :key="unit.index" :unit="unit" />
                    <!-- shortcut: the external spool shows in the grid layout only; add it to strip/rack/table if used -->
                    <ace-unit-grid v-if="aceExternalSlot" :unit="{ index: -1, state: {} }" />
                </template>
                <ace-strip v-else-if="aceLayout === 'strip'" />
                <template v-else-if="aceLayout === 'rack'">
                    <ace-rack-unit v-for="unit in aceUnits" :key="unit.index" :unit="unit" />
                </template>
                <ace-table v-else />
            </div>
            <ace-runout-groups framed class="mt-3" />
        </v-card-text>

        <ace-dialogs />
    </panel>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import { mdiDatabase, mdiEject, mdiNfcSearchVariant, mdiTrayFull } from '@mdi/js'
import AceMixin from '@/components/mixins/ace'
import Panel from '@/components/ui/Panel.vue'
import AceDialogs from '@/components/ace/AceDialogs.vue'
import AcePath from '@/components/ace/AcePath.vue'
import AceProgress from '@/components/ace/AceProgress.vue'
import AceRackUnit from '@/components/ace/AceRackUnit.vue'
import AceRunoutGroups from '@/components/ace/AceRunoutGroups.vue'
import AceSettingsMenu from '@/components/ace/AceSettingsMenu.vue'
import AceStatusRow from '@/components/ace/AceStatusRow.vue'
import AceStrip from '@/components/ace/AceStrip.vue'
import AceTable from '@/components/ace/AceTable.vue'
import AceUnitGrid from '@/components/ace/AceUnitGrid.vue'

@Component({
    components: {
        Panel,
        AceDialogs,
        AcePath,
        AceProgress,
        AceRackUnit,
        AceRunoutGroups,
        AceSettingsMenu,
        AceStatusRow,
        AceStrip,
        AceTable,
        AceUnitGrid,
    },
})
export default class AcePanel extends Mixins(AceMixin) {
    mdiDatabase = mdiDatabase
    mdiEject = mdiEject
    mdiNfcSearchVariant = mdiNfcSearchVariant
    mdiTrayFull = mdiTrayFull

    // Phones: library and RFID scan move to the settings menu so the title stays readable (K2 compactHeader).
    get compactHeader(): boolean {
        return this.$vuetify.breakpoint.width < 400
    }

    get showPanel(): boolean {
        return this.klipperReadyForGui && this.aceExists
    }
}
</script>

<style scoped>
.ace-content {
    padding-top: 12px;
}

.ace-units {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
    margin-top: 12px;
}
</style>
