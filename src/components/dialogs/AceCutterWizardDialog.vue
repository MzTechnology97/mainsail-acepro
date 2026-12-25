<template>
    <v-dialog v-model="showDialog" width="520" :fullscreen="isMobile">
        <panel
            card-class="ace-cutter-dialog"
            :icon="mdiContentCut"
            title="Calibrazione taglierina"
            :margin-bottom="false">
            <template #buttons>
                <v-btn icon tile aria-label="Chiudi" @click="showDialog = false">
                    <v-icon>{{ mdiCloseThick }}</v-icon>
                </v-btn>
            </template>
            <v-card-text>
                <v-alert v-if="!macrosReady" dense text type="warning" class="text-body-2">
                    Le macro di calibrazione non sono caricate. Aggiungi
                    <code>[include cut_calibrate.cfg]</code>
                    a
                    <code>printer.cfg</code>
                    e riavvia Klipper.
                </v-alert>
                <v-alert v-else-if="printerIsPrinting" dense text type="info" class="text-body-2">
                    Calibrazione bloccata durante una stampa.
                </v-alert>

                <div class="text-body-2 mb-2">
                    Spingi la leva della taglierina poco alla volta e osservala. Fermati quando la lama è del tutto
                    chiusa. Andare oltre fa saltare i denti alla cinghia X.
                </div>

                <div class="ace-cutter rounded pa-3 mb-3">
                    <div class="d-flex align-center">
                        <div>
                            <div class="text-body-2">Toolhead X</div>
                            <div class="text-h5">{{ format(currentX) }}</div>
                        </div>
                        <v-spacer />
                        <div class="text-right text-body-2">
                            <div>
                                aggancio
                                <b>{{ format(engageX) }}</b>
                            </div>
                            <div>
                                limite
                                <b>{{ format(fullX) }}</b>
                            </div>
                        </div>
                    </div>
                    <v-progress-linear
                        :value="progress"
                        height="8"
                        rounded
                        class="mt-2"
                        :color="progress > 90 ? 'error' : 'primary'" />
                    <div class="d-flex text-body-2 mt-1">
                        <span>leva a riposo</span>
                        <v-spacer />
                        <span>cut_full_x</span>
                    </div>
                </div>

                <div class="d-flex flex-wrap ace-cutter-actions">
                    <v-btn small color="primary" :disabled="!canRun" @click="aceSend('CUT_CAL_START')">1. Avvia</v-btn>
                    <v-btn small outlined :disabled="!canRun" @click="aceSend('CUT_CAL_STEP')">2. Spingi 0,5 mm</v-btn>
                    <v-btn small outlined :disabled="!canRun" @click="aceSend('CUT_CAL_STEP STEP=0.2')">
                        Spingi 0,2 mm
                    </v-btn>
                    <v-btn small color="warning" :disabled="!canRun" @click="aceSend('CUT_CAL_END')">3. Arretra</v-btn>
                </div>

                <v-divider class="my-3" />

                <div class="text-subtitle-2 mb-1">Annota le posizioni</div>
                <div class="d-flex align-center flex-wrap">
                    <v-btn small outlined class="mr-2" :disabled="currentX === null" @click="touchX = currentX">
                        La leva inizia a muoversi
                    </v-btn>
                    <span class="text-body-2 mr-4">{{ format(touchX) }}</span>
                    <v-btn small outlined class="mr-2" :disabled="currentX === null" @click="bottomX = currentX">
                        Premuta del tutto
                    </v-btn>
                    <span class="text-body-2">{{ format(bottomX) }}</span>
                </div>

                <div class="mt-3">
                    <v-btn small color="success" :disabled="!canRun || bottomX === null" @click="applyLimit">
                        Usa {{ format(bottomX) }} come cut_full_x
                    </v-btn>
                </div>
                <div class="text-body-2 mt-1">
                    Vale fino al riavvio di Klipper. Per mantenerlo, imposta
                    <code>variable_cut_full_x</code>
                    in
                    <code>acepro_macros.cfg</code>
                    allo stesso valore.
                </div>
            </v-card-text>
        </panel>
    </v-dialog>
</template>

<script lang="ts">
import { Component, Mixins, VModel } from 'vue-property-decorator'
import { mdiCloseThick, mdiContentCut } from '@mdi/js'
import Panel from '@/components/ui/Panel.vue'
import AceMixin from '@/components/mixins/ace'

@Component({ components: { Panel } })
export default class AceCutterWizardDialog extends Mixins(AceMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean

    mdiCloseThick = mdiCloseThick
    mdiContentCut = mdiContentCut

    touchX: number | null = null
    bottomX: number | null = null

    get macrosReady(): boolean {
        return this.aceHasMacro('CUT_CAL_START')
    }

    get engageX(): number | null {
        return this.num(this.aceMacroVars.cut_engage_x)
    }

    get fullX(): number | null {
        return this.num(this.aceMacroVars.cut_full_x)
    }

    get currentX(): number | null {
        return this.num(this.$store.state.printer.toolhead?.position?.[0])
    }

    /** 0 at cut_engage_x, 100 at cut_full_x (X decreases while the lever is pushed). */
    get progress(): number {
        if (this.engageX === null || this.fullX === null || this.currentX === null) return 0
        const span = this.engageX - this.fullX
        if (span <= 0) return 0
        return Math.max(0, Math.min(100, ((this.engageX - this.currentX) / span) * 100))
    }

    get canRun(): boolean {
        return this.klipperReadyForGui && this.macrosReady && !this.printerIsPrinting
    }

    num(value: unknown): number | null {
        const parsed = Number(value)
        return value === null || value === undefined || !Number.isFinite(parsed) ? null : parsed
    }

    format(value: number | null): string {
        return value === null ? '--' : value.toFixed(2)
    }

    applyLimit(): void {
        if (this.bottomX === null) return
        this.aceSend(`SET_GCODE_VARIABLE MACRO=_ACE_VARS VARIABLE=cut_full_x VALUE=${this.bottomX.toFixed(2)}`)
    }
}
</script>

<style scoped>
.ace-cutter {
    background-color: rgba(128, 128, 128, 0.12);
}

.ace-cutter-actions > * {
    margin: 0 6px 6px 0;
}
</style>
