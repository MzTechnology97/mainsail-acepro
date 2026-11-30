<template>
    <v-dialog v-model="showDialog" max-width="560" scrollable :fullscreen="isMobile">
        <v-card class="ace-sd">
            <v-card-title>
                <v-icon class="mr-2">{{ mdiPencil }}</v-icon>
                <span>{{ title }}</span>
                <v-spacer />
                <v-btn icon aria-label="Close" @click="close">
                    <v-icon>{{ mdiClose }}</v-icon>
                </v-btn>
            </v-card-title>
            <v-divider />
            <v-card-text class="pt-4">
                <v-alert v-if="rfid" dense text :type="rfidProfile ? 'success' : 'info'" class="text-body-2 mb-4">
                    <div>{{ rfidText }}</div>
                    <div v-if="rfidProfile" class="d-flex align-center flex-wrap mt-1">
                        <span class="mr-2">Library profile: {{ aceProfileLabel(rfidProfile) }}</span>
                        <v-spacer />
                        <v-btn
                            v-if="rfidNeedsApply"
                            small
                            color="primary"
                            :disabled="!klipperReadyForGui"
                            @click="applyRfidProfile">
                            Apply profile
                        </v-btn>
                        <span v-else class="text-caption">already applied</span>
                    </div>
                    <div v-else-if="slotState.sku" class="d-flex align-center flex-wrap mt-1">
                        <span class="mr-2">Unknown SKU: the ACE may decode the tag temperature wrongly.</span>
                        <v-spacer />
                        <v-btn small outlined @click="aceAddTagToLibrary(slotState)">Add to library</v-btn>
                    </div>
                </v-alert>

                <v-select
                    v-model="profileId"
                    :items="profileItems"
                    label="Library profile"
                    hint="Fills the fields below; you can still change them"
                    persistent-hint
                    clearable
                    outlined
                    dense
                    class="mb-4"
                    @change="applyProfile" />
                <v-row dense>
                    <v-col cols="7">
                        <v-combobox v-model="material" :items="materials" label="Material" outlined dense />
                    </v-col>
                    <v-col cols="5">
                        <v-text-field
                            v-model.number="temp"
                            type="number"
                            min="1"
                            max="300"
                            suffix="°C"
                            label="Nozzle temp"
                            outlined
                            dense />
                    </v-col>
                </v-row>
                <v-text-field
                    v-model="preset"
                    label="Slicer filament preset (optional)"
                    hint="Sent as FILAMENT_SETTINGS_ID and shown to OrcaSlicer, e.g. AF Sunlu PLA"
                    persistent-hint
                    outlined
                    dense
                    class="mb-4" />
                <ace-color-picker v-model="color" label="Color" />
                <v-alert v-if="error" dense text type="error" class="mt-4 mb-0">{{ error }}</v-alert>

                <v-divider class="my-4" />

                <div class="text-subtitle-2 mb-1">If this spool runs out</div>
                <v-select
                    v-model="chain"
                    :items="chainItems"
                    item-value="tool"
                    item-disabled="disabled"
                    multiple
                    small-chips
                    deletable-chips
                    dense
                    outlined
                    hide-details
                    label="Take over with, in this order"
                    :placeholder="endlessEnabled ? 'Use the match mode' : 'Endless spool is off'">
                    <template #item="{ item }">
                        <div class="ace-swatch ace-swatch--small mr-2" :style="{ backgroundColor: item.color }" />
                        {{ item.text }}
                    </template>
                </v-select>
                <div class="d-flex align-center mt-1">
                    <span class="text-body-2">
                        Leave empty to use the endless spool match mode. If none of the chosen spools is ready, the
                        match mode is used.
                    </span>
                    <v-spacer />
                    <v-btn
                        small
                        outlined
                        color="primary"
                        class="ml-2"
                        :disabled="!klipperReadyForGui"
                        @click="saveChain">
                        Save chain
                    </v-btn>
                </div>

                <v-divider class="my-4" />

                <div class="text-subtitle-2 mb-1">Slot actions</div>
                <div v-if="moveBlockedReason" class="text-body-2 warning--text mb-2">{{ moveBlockedReason }}</div>
                <div class="d-flex flex-wrap ace-actions">
                    <v-btn
                        v-if="!isActive"
                        small
                        color="primary"
                        :disabled="!aceCanMove || empty"
                        @click="run(`T${tool}`, true)">
                        Load T{{ tool }}
                    </v-btn>
                    <v-btn
                        v-else
                        small
                        color="warning"
                        :disabled="!aceCanMove"
                        @click="run('ACE_CHANGE_TOOL TOOL=-1', true)">
                        Unload T{{ tool }}
                    </v-btn>
                    <v-btn small outlined color="primary" :disabled="!aceCanMove || empty" @click="fullUnload">
                        Retract to ACE
                    </v-btn>
                    <v-btn
                        small
                        outlined
                        :color="feeding ? 'orange' : 'primary'"
                        :disabled="!canAssist"
                        @click="run(`ACE_${feeding ? 'DISABLE' : 'ENABLE'}_FEED_ASSIST T=${tool}`)">
                        {{ feeding ? 'Feed assist off' : 'Feed assist on' }}
                    </v-btn>
                </div>
                <v-row dense class="mt-2 align-center">
                    <v-col cols="4">
                        <v-text-field
                            v-model.number="moveLength"
                            label="Length"
                            suffix="mm"
                            type="number"
                            min="1"
                            max="2000"
                            dense
                            outlined
                            hide-details />
                    </v-col>
                    <v-col cols="3">
                        <v-text-field
                            v-model.number="moveSpeed"
                            label="Speed"
                            suffix="mm/s"
                            type="number"
                            min="1"
                            max="100"
                            dense
                            outlined
                            hide-details />
                    </v-col>
                    <v-col cols="5" class="d-flex">
                        <v-btn
                            small
                            outlined
                            color="success"
                            class="mr-1"
                            :disabled="!aceCanMove || !validMove"
                            @click="run(`ACE_FEED T=${tool} LENGTH=${moveLength} SPEED=${moveSpeed}`)">
                            Feed
                        </v-btn>
                        <v-btn
                            small
                            outlined
                            color="error"
                            :disabled="!aceCanMove || !validMove"
                            @click="run(`ACE_RETRACT T=${tool} LENGTH=${moveLength} SPEED=${moveSpeed}`)">
                            Retract
                        </v-btn>
                    </v-col>
                </v-row>
                <v-btn
                    small
                    text
                    color="primary"
                    class="mt-1"
                    :disabled="!klipperReadyForGui || !aceEnabled"
                    @click="run(`ACE_STOP_FEED T=${tool}\nACE_STOP_RETRACT T=${tool}`)">
                    Stop motor
                </v-btn>
            </v-card-text>
            <v-divider />
            <v-card-actions class="flex-wrap">
                <v-btn text color="warning" :disabled="!klipperReadyForGui || isActive" @click="markEmpty">
                    <v-icon left>{{ mdiTrayRemove }}</v-icon>
                    Mark empty
                </v-btn>
                <v-spacer />
                <v-btn text :disabled="!canSave" @click="saveToLibrary">
                    <v-icon left>{{ mdiDatabase }}</v-icon>
                    Save to library
                </v-btn>
                <v-btn color="primary" text :disabled="!canSave || !klipperReadyForGui" @click="save">
                    <v-icon left>{{ mdiContentSave }}</v-icon>
                    Assign
                </v-btn>
            </v-card-actions>
        </v-card>
    </v-dialog>
</template>

<script lang="ts">
import { Component, Mixins, Prop, VModel, Watch } from 'vue-property-decorator'
import { mdiClose, mdiContentSave, mdiDatabase, mdiPencil, mdiTrayRemove } from '@mdi/js'
import AceMixin from '@/components/mixins/ace'
import AceColorPicker from '@/components/ace/AceColorPicker.vue'
import { AceFilament, AceSlot, AceUnit } from '@/types/ace'
import {
    ACE_MATERIALS,
    aceDefaultTemp,
    aceFilamentLabel,
    aceNewFilamentId,
    aceRgbToHex,
    aceSetSlotCommand,
} from '@/plugins/aceHelpers'

const MAX_MOVE_LENGTH = 2000
const MAX_MOVE_SPEED = 100

@Component({ components: { AceColorPicker } })
export default class AceSlotDialog extends Mixins(AceMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean
    @Prop({ type: Number, required: true }) readonly unitIndex!: number
    @Prop({ type: Number, required: true }) readonly slotIndex!: number

    mdiClose = mdiClose
    mdiContentSave = mdiContentSave
    mdiDatabase = mdiDatabase
    mdiPencil = mdiPencil
    mdiTrayRemove = mdiTrayRemove

    profileId: string | null = null
    material = ''
    temp = 210
    color = '#FFFFFF'
    preset = ''
    chain: number[] = []
    error = ''
    moveLength = 50
    moveSpeed = 25
    // Set while a profile fills the form, so the material watcher keeps the profile temperature.
    applying = false

    get unit(): AceUnit {
        return this.aceUnits.find((u) => u.index === this.unitIndex) ?? { index: this.unitIndex, state: {} }
    }

    get slotState(): AceSlot {
        return this.aceUnitSlots(this.unit)[this.slotIndex]
    }

    get tool(): number {
        return this.slotState.tool
    }

    get title(): string {
        const where =
            this.aceUnits.length > 1
                ? `ACE ${this.unitIndex + 1}, slot ${this.slotIndex + 1}`
                : `Slot ${this.slotIndex + 1}`
        return `T${this.tool} · ${where}`
    }

    get empty(): boolean {
        return this.aceSlotIsEmpty(this.slotState)
    }

    get rfid(): boolean {
        return this.aceSlotIsRfid(this.slotState)
    }

    get tagLabel(): string {
        return [this.slotState.brand, this.slotState.sku].filter(Boolean).join(' · ')
    }

    get rfidText(): string {
        const tag = this.tagLabel ? ` (${this.tagLabel})` : ''
        return `Read from the RFID tag${tag}. Saving here overrides it until the spool is swapped.`
    }

    get rfidProfile(): AceFilament | null {
        return this.aceRfidProfile(this.slotState)
    }

    get rfidNeedsApply(): boolean {
        return this.aceRfidNeedsApply(this.slotState)
    }

    get isActive(): boolean {
        return this.aceCurrentTool === this.tool
    }

    get feeding(): boolean {
        return this.unit.state.feed_assist_slot === this.slotIndex
    }

    get canAssist(): boolean {
        return this.klipperReadyForGui && this.aceEnabled && !(this.printerIsPrinting && !this.feeding)
    }

    get endlessEnabled(): boolean {
        return this.aceManager?.endless_spool_enabled === true
    }

    get materials(): string[] {
        return [...new Set([...ACE_MATERIALS, ...this.aceLibrary.map((f) => f.material)])]
    }

    get profileItems(): { value: string; text: string }[] {
        return this.aceLibrary.map((f) => ({ value: f.id, text: `${aceFilamentLabel(f) || f.material} · ${f.temp}°C` }))
    }

    get chainItems() {
        return this.aceSlotTargets.filter((target) => target.tool !== this.tool)
    }

    get moveBlockedReason(): string {
        if (!this.klipperReadyForGui) return 'Klipper is not ready.'
        if (!this.aceEnabled) return 'ACE Pro support is off — turn it on to move filament.'
        if (this.printerIsPrinting) return 'Moves are locked while a print is running or paused.'
        if (this.aceToolchangeActive) return 'A tool change is running.'
        return ''
    }

    get validMove(): boolean {
        return (
            this.moveLength > 0 &&
            this.moveLength <= MAX_MOVE_LENGTH &&
            this.moveSpeed > 0 &&
            this.moveSpeed <= MAX_MOVE_SPEED
        )
    }

    get canSave(): boolean {
        return !!(this.material ?? '').trim() && this.temp >= 1 && this.temp <= 300
    }

    @Watch('showDialog', { immediate: true })
    onOpen(open: boolean): void {
        if (!open) return
        const s = this.slotState
        const known = !!s.material && s.material !== 'Unknown' && (s.temp ?? 0) > 0
        this.applying = true
        this.profileId = null
        this.material = known && !this.empty ? (s.material ?? '') : 'PLA'
        // the ACE decodes some RFID temperatures wrongly (e.g. 975 °C on Bambu Lab tags)
        this.temp = known && !this.empty && (s.temp ?? 0) <= 300 ? (s.temp ?? 210) : aceDefaultTemp(this.material)
        this.color = this.empty ? '#FFFFFF' : aceRgbToHex(s.color)
        this.preset = s.custom_name && s.custom_name !== s.material ? s.custom_name : ''
        this.chain = [...(this.aceManager?.endless_chain?.[String(this.tool)] ?? [])]
        this.error = ''
        this.$nextTick(() => (this.applying = false))
    }

    @Watch('material')
    onMaterial(value: string, old: string): void {
        // A material typed by hand gets its usual temperature.
        if (!this.applying && value && value !== old) this.temp = aceDefaultTemp(value)
    }

    applyProfile(id: string | null): void {
        const f = this.aceLibrary.find((p) => p.id === id)
        if (!f) return
        this.applying = true
        this.material = f.material
        this.temp = f.temp
        this.color = f.color
        this.preset = f.preset ?? ''
        this.$nextTick(() => (this.applying = false))
    }

    applyRfidProfile(): void {
        this.aceApplyProfile(this.slotState, this.rfidProfile)
        this.close()
    }

    save(): void {
        try {
            const cmd = aceSetSlotCommand(this.tool, {
                material: this.material,
                color: this.color,
                temp: this.temp,
                preset: this.preset,
            })
            this.aceSend(cmd, `ace_slot_${this.tool}`)
            this.close()
        } catch (e) {
            this.error = (e as Error).message
        }
    }

    saveToLibrary(): void {
        const library = [...this.aceLibrary]
        library.push({
            id: aceNewFilamentId(library),
            brand: this.slotState.brand ?? '',
            name: '',
            material: (this.material ?? '').trim(),
            color: this.color,
            temp: Math.round(this.temp),
            preset: (this.preset ?? '').trim(),
            rfidSkus: this.rfid && this.slotState.sku ? [this.slotState.sku] : [],
        })
        this.$store.dispatch('gui/saveSetting', { name: 'ace.filaments', value: library })
        this.$toast.success('Profile saved to the ACE filament library')
    }

    saveChain(): void {
        this.aceSend(`ACE_SET_ENDLESS_CHAIN TOOL=${this.tool} NEXT=${this.chain.join(',')}`, 'ace_chain')
    }

    run(gcode: string, close = false): void {
        this.aceSend(gcode, `ace_slot_${this.tool}`)
        if (close) this.close()
    }

    markEmpty(): void {
        this.aceConfirm(
            'Mark slot empty',
            `Mark T${this.tool} as empty? This only clears the saved filament info.`,
            `ACE_SET_SLOT T=${this.tool} EMPTY=1`
        )
        this.close()
    }

    fullUnload(): void {
        this.aceConfirm(
            'Retract to ACE',
            `Retract T${this.tool} all the way back into the ACE until the slot reads empty?`,
            `ACE_FULL_UNLOAD TOOL=${this.tool}`
        )
        this.close()
    }

    close(): void {
        this.showDialog = false
    }
}
</script>

<style scoped>
.ace-swatch {
    border-radius: 50%;
    border: 1px solid rgba(128, 128, 128, 0.6);
}

.ace-swatch--small {
    width: 20px;
    height: 20px;
    flex: none;
}

.ace-actions > * {
    margin: 0 6px 6px 0;
}
</style>
