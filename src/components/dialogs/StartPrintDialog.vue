<template>
    <v-dialog
        v-model="showDialog"
        :max-width="existsAce ? 640 : 400"
        content-class="overflow-x-hidden"
        @click:outside="closeDialog"
        @keydown.esc="closeDialog">
        <v-card>
            <start-print-dialog-thumbnail :file="file" :current-path="currentPath" />
            <v-card-title class="text-h5">{{ $t('Dialogs.StartPrint.Headline') }}</v-card-title>
            <v-card-text class="pb-0">
                <p class="body-2">
                    {{ question }}
                </p>
            </v-card-text>
            <start-print-dialog-ace
                v-if="existsAce"
                ref="aceStep"
                :file="file"
                :filename="fullFilename"
                @close="closeDialog" />
            <start-print-dialog-afc v-if="afcExists" :file="file" />
            <start-print-dialog-mmu v-else-if="existsMmu" :file="file" />
            <start-print-dialog-spoolman v-else-if="existsSpoolman" :file="file" />
            <start-print-dialog-timelapse v-if="existsTimelapse" />
            <v-divider v-if="showDivider" class="my-0" />
            <v-card-actions>
                <v-spacer />
                <v-btn text @click="closeDialog">{{ $t('Buttons.Cancel') }}</v-btn>
                <v-btn color="primary" text :disabled="printerIsPrinting || !klipperReadyForGui" @click="startPrint">
                    {{ $t('Dialogs.StartPrint.Print') }}
                </v-btn>
            </v-card-actions>
        </v-card>
    </v-dialog>
</template>

<script lang="ts">
import Vue from 'vue'
import { Component, Mixins, Prop, VModel, Watch } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { FileStateGcodefile } from '@/store/files/types'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import { mdiPrinter3d } from '@mdi/js'
import { ServerSpoolmanStateSpool } from '@/store/server/spoolman/types'
import AfcMixin from '@/components/mixins/afc'
import StartPrintDialogAce from '@/components/dialogs/StartPrintDialogAce.vue'

@Component({
    components: { SettingsRow, StartPrintDialogAce },
})
export default class StartPrintDialog extends Mixins(BaseMixin, AfcMixin) {
    mdiPrinter3d = mdiPrinter3d

    @VModel({ type: Boolean }) showDialog!: boolean
    @Prop({ required: true, default: '' }) readonly currentPath!: string
    @Prop({ required: true }) readonly file!: FileStateGcodefile

    get existsMmu() {
        return this.$store.state.printer.mmu?.enabled && this.$store.state.printer.mmu?.gate !== -2
    }

    // acepro-any-klipper driver loaded and ACE Pro switched on
    get existsAce() {
        return this.$store.state.printer.ace?.ace_pro_enabled === true
    }

    get existsSpoolman() {
        return this.moonrakerComponents.includes('spoolman')
    }

    get existsTimelapse() {
        return this.moonrakerComponents.includes('timelapse')
    }

    get showDivider() {
        return this.existsAce || this.afcExists || this.existsSpoolman || this.existsTimelapse
    }

    get fullFilename() {
        let filename = this.file?.filename ?? ''
        if (!filename.includes('/')) filename = `${this.currentPath}/${filename}`
        return filename.replace(/^\/+/, '')
    }

    get active_spool(): ServerSpoolmanStateSpool | null {
        return this.$store.state.server.spoolman.active_spool ?? null
    }

    get question() {
        if (this.active_spool)
            return this.$t('Dialogs.StartPrint.DoYouWantToStartFilenameFilament', {
                filename: this.file?.filename ?? 'unknown',
            })

        return this.$t('Dialogs.StartPrint.DoYouWantToStartFilename', { filename: this.file?.filename ?? 'unknown' })
    }

    async startPrint() {
        const filename = this.fullFilename
        const aceStep = this.$refs.aceStep as (Vue & { prepareStart: () => string | null }) | undefined
        const toolMap = aceStep?.prepareStart() ?? null

        this.closeDialog()

        if (toolMap) {
            // the spool mapping must be in place before the print starts
            this.$store.dispatch('server/addEvent', { message: toolMap, type: 'command' })
            try {
                await this.$socket.emitAndWait('printer.gcode.script', { script: toolMap })
            } catch (e) {
                this.$toast.error(`Mappatura bobine ACE non riuscita, stampa non avviata: ${(e as Error).message}`)
                return
            }
        }

        this.$socket.emit('printer.print.start', { filename }, { action: 'switchToDashboard' })
    }

    closeDialog() {
        this.showDialog = false
    }

    @Watch('showDialog')
    onShowDialogChanged(newVal: boolean) {
        if (!newVal || !this.file || this.file.metadataPulled || this.file.metadataRequested) return

        const fullPath = ['gcodes']
        if (this.currentPath) fullPath.push(this.currentPath.replace(/^\/+/, ''))
        fullPath.push(this.file.filename)
        this.$store.dispatch('files/requestMetadata', [{ filename: fullPath.join('/') }])
    }
}
</script>
