<template>
    <div>
        <v-alert v-if="!aceExists" dense text type="info">
            Klipper does not report an ACE Pro. Load the acepro-any-klipper driver to use this page.
        </v-alert>
        <v-row v-else>
            <v-col cols="12" md="7" class="pt-0 pt-md-3">
                <panel :icon="mdiTrayFull" title="ACE Pro spools" card-class="ace-page-spools">
                    <template #buttons>
                        <v-btn
                            icon
                            tile
                            title="Filament library"
                            aria-label="Filament library"
                            @click="aceOpenLibrary()">
                            <v-icon>{{ mdiDatabase }}</v-icon>
                        </v-btn>
                        <ace-settings-menu />
                    </template>
                    <v-card-text class="pt-3">
                        <ace-status-row />
                        <ace-progress class="mt-3" />
                        <v-row dense class="mt-3">
                            <v-col
                                v-for="unit in aceUnits"
                                :key="unit.index"
                                cols="12"
                                :lg="aceUnits.length > 1 ? 6 : 12">
                                <ace-rack-unit :unit="unit" />
                            </v-col>
                        </v-row>
                    </v-card-text>
                </panel>
            </v-col>

            <v-col cols="12" md="5" class="pt-0 pt-md-3">
                <panel :icon="mdiHeartPulse" title="Health and counters" card-class="ace-page-health">
                    <v-card-text class="pt-3">
                        <ace-health />
                    </v-card-text>
                </panel>

                <panel
                    v-if="aceFirmwareDiag"
                    :icon="mdiChip"
                    title="ACE firmware diagnostics"
                    card-class="ace-page-fw-diag">
                    <v-card-text class="pt-3">
                        <ace-firmware-diag />
                    </v-card-text>
                </panel>

                <panel :icon="mdiAllInclusive" title="Endless spool" card-class="ace-page-endless">
                    <v-card-text class="pt-3">
                        <v-chip small label :color="endlessOn ? 'success' : undefined" class="mb-2">
                            {{ endlessOn ? `On · ${endlessMode}` : 'Off' }}
                        </v-chip>
                        <ace-runout-groups show-empty />
                        <div v-if="endlessOn && !runoutOrderSupported" class="text-caption text--secondary">
                            The match mode picks the next spool. Update the ACE driver to choose the order of identical
                            spools.
                        </div>
                    </v-card-text>
                </panel>

                <panel
                    v-if="aceHasCutter || aceHasBasket"
                    :icon="mdiContentCut"
                    :title="toolsTitle"
                    card-class="ace-page-cutter">
                    <v-card-text class="d-flex flex-wrap pt-3 ace-page-actions">
                        <template v-if="aceHasCutter">
                            <v-btn small outlined @click="aceUi.cutterWizard = true">Calibrate the cutter</v-btn>
                            <v-btn small outlined :disabled="!aceCanMove" @click="testCutter">Test the cutter</v-btn>
                        </template>
                        <template v-if="aceHasBasket">
                            <v-btn small outlined :disabled="!aceCanMove" @click="aceSend('SERVO_TEST ANGLE=90')">
                                Basket open
                            </v-btn>
                            <v-btn small outlined :disabled="!aceCanMove" @click="aceSend('SERVO_TEST ANGLE=0')">
                                Basket close
                            </v-btn>
                        </template>
                    </v-card-text>
                </panel>
            </v-col>
        </v-row>

        <ace-dialogs v-if="aceExists" />
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import { mdiAllInclusive, mdiChip, mdiContentCut, mdiDatabase, mdiHeartPulse, mdiTrayFull } from '@mdi/js'
import AceMixin, { aceUi } from '@/components/mixins/ace'
import Panel from '@/components/ui/Panel.vue'
import AceDialogs from '@/components/ace/AceDialogs.vue'
import AceFirmwareDiag from '@/components/ace/AceFirmwareDiag.vue'
import AceHealth from '@/components/ace/AceHealth.vue'
import AceProgress from '@/components/ace/AceProgress.vue'
import AceRackUnit from '@/components/ace/AceRackUnit.vue'
import AceRunoutGroups from '@/components/ace/AceRunoutGroups.vue'
import AceSettingsMenu from '@/components/ace/AceSettingsMenu.vue'
import AceStatusRow from '@/components/ace/AceStatusRow.vue'

@Component({
    components: {
        Panel,
        AceDialogs,
        AceFirmwareDiag,
        AceHealth,
        AceProgress,
        AceRackUnit,
        AceRunoutGroups,
        AceSettingsMenu,
        AceStatusRow,
    },
})
export default class PageAce extends Mixins(AceMixin) {
    mdiAllInclusive = mdiAllInclusive
    mdiChip = mdiChip
    mdiContentCut = mdiContentCut
    mdiDatabase = mdiDatabase
    mdiHeartPulse = mdiHeartPulse
    mdiTrayFull = mdiTrayFull

    readonly aceUi = aceUi

    get endlessOn(): boolean {
        return this.aceManager?.endless_spool_enabled === true
    }

    get endlessMode(): string {
        return this.aceManager?.endless_spool_match_mode ?? 'exact'
    }

    /** Only units on OpenACE firmware report feed-assist diagnostics. */
    get aceFirmwareDiag(): boolean {
        return this.aceUnits.some((u) => Object.keys(u.state.firmware_features ?? {}).length > 0)
    }

    get runoutOrderSupported(): boolean {
        return Array.isArray(this.aceManager?.runout_order)
    }

    get toolsTitle(): string {
        if (this.aceHasCutter && this.aceHasBasket) return 'Cutter and basket'
        return this.aceHasCutter ? 'Cutter' : 'Purge basket'
    }

    testCutter(): void {
        this.aceConfirm('Test the cutter', 'Move the toolhead to the cutter and cut the filament now?', 'CUT_TIP')
    }
}
</script>

<style scoped>
.ace-page-actions > * {
    margin: 0 6px 6px 0;
}
</style>
