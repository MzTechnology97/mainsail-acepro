<template>
    <div>
        <ace-slot-dialog
            v-if="aceUi.slot.show"
            :key="`${aceUi.slot.unit}-${aceUi.slot.slot}`"
            v-model="aceUi.slot.show"
            :unit-index="aceUi.slot.unit"
            :slot-index="aceUi.slot.slot" />
        <ace-filament-manager-dialog
            v-if="aceUi.library.show"
            v-model="aceUi.library.show"
            :prefill="aceUi.library.prefill" />
        <ace-cutter-wizard-dialog v-if="aceUi.cutterWizard" v-model="aceUi.cutterWizard" />
        <v-dialog v-model="aceUi.health" width="780" :fullscreen="isMobile">
            <panel
                card-class="ace-health-dialog"
                :icon="mdiHeartPulse"
                title="Stato e contatori ACE"
                :margin-bottom="false">
                <template #buttons>
                    <v-btn icon tile aria-label="Chiudi" @click="aceUi.health = false">
                        <v-icon>{{ mdiCloseThick }}</v-icon>
                    </v-btn>
                </template>
                <v-card-text class="pt-3">
                    <ace-health />
                </v-card-text>
            </panel>
        </v-dialog>
        <confirmation-dialog
            v-model="aceUi.confirm.show"
            :title="aceUi.confirm.title"
            :text="aceUi.confirm.text"
            action-button-text="Esegui"
            action-button-color="primary"
            @action="aceSend(aceUi.confirm.gcode, aceUi.confirm.loading)" />
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import { mdiCloseThick, mdiHeartPulse } from '@mdi/js'
import AceMixin, { aceUi } from '@/components/mixins/ace'
import Panel from '@/components/ui/Panel.vue'
import AceHealth from '@/components/ace/AceHealth.vue'
import AceSlotDialog from '@/components/dialogs/AceSlotDialog.vue'
import AceFilamentManagerDialog from '@/components/dialogs/AceFilamentManagerDialog.vue'
import AceCutterWizardDialog from '@/components/dialogs/AceCutterWizardDialog.vue'
import ConfirmationDialog from '@/components/dialogs/ConfirmationDialog.vue'

/** The ACE dialogs, opened through aceUi from any ACE component. */
@Component({
    components: {
        Panel,
        AceHealth,
        AceSlotDialog,
        AceFilamentManagerDialog,
        AceCutterWizardDialog,
        ConfirmationDialog,
    },
})
export default class AceDialogs extends Mixins(AceMixin) {
    mdiCloseThick = mdiCloseThick
    mdiHeartPulse = mdiHeartPulse

    readonly aceUi = aceUi
}
</script>
