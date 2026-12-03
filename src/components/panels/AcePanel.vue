<template>
    <panel v-if="showPanel" :icon="mdiTrayFull" title="ACE Pro" :collapsible="true" card-class="ace-panel">
        <template #buttons>
            <v-btn icon tile title="Libreria filamenti" aria-label="Libreria filamenti" @click="aceOpenLibrary()">
                <v-icon>{{ mdiDatabase }}</v-icon>
            </v-btn>
            <v-btn
                icon
                tile
                title="Aggiorna slot"
                aria-label="Aggiorna slot"
                :disabled="!klipperReadyForGui || !aceEnabled"
                :loading="loadings.includes('ace_refresh')"
                @click="aceSend('ACE_QUERY_SLOTS', 'ace_refresh')">
                <v-icon>{{ mdiRefresh }}</v-icon>
            </v-btn>
            <ace-settings-menu />
        </template>

        <v-card-text class="pt-3">
            <ace-status-row />
            <ace-progress class="mt-3" />

            <div class="mt-3">
                <template v-if="aceLayout === 'grid'">
                    <ace-unit-grid
                        v-for="unit in aceUnits"
                        :key="unit.index"
                        :unit="unit"
                        :show-title="aceUnits.length > 1"
                        class="mb-3" />
                </template>
                <ace-strip v-else-if="aceLayout === 'strip'" />
                <template v-else-if="aceLayout === 'rack'">
                    <ace-rack-unit v-for="unit in aceUnits" :key="unit.index" :unit="unit" />
                </template>
                <ace-table v-else />
            </div>
            <ace-runout-groups class="mt-3" />
        </v-card-text>

        <ace-dialogs />
    </panel>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import { mdiDatabase, mdiRefresh, mdiTrayFull } from '@mdi/js'
import AceMixin from '@/components/mixins/ace'
import Panel from '@/components/ui/Panel.vue'
import AceDialogs from '@/components/ace/AceDialogs.vue'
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
    mdiRefresh = mdiRefresh
    mdiTrayFull = mdiTrayFull

    get showPanel(): boolean {
        return this.klipperReadyForGui && this.aceExists
    }
}
</script>
