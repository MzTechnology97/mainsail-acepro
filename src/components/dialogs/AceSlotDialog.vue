<template>
    <v-dialog v-model="showDialog" max-width="900" scrollable :fullscreen="isMobile">
        <v-card class="ace-sd">
            <v-card-title class="ace-sd-title">
                <v-icon class="mr-2">{{ rfid ? mdiNfcVariant : mdiSpool }}</v-icon>
                <div class="ace-sd-heading">
                    <div>Filamento dello slot</div>
                    <div class="ace-sd-subtitle">{{ subtitle }}</div>
                </div>
                <v-spacer />
                <v-btn icon aria-label="Chiudi" @click="close">
                    <v-icon>{{ mdiClose }}</v-icon>
                </v-btn>
            </v-card-title>
            <v-divider />

            <v-card-text class="ace-sd-body">
                <div class="ace-sd-split">
                    <div class="ace-sd-main">
                        <!-- RFID tag ------------------------------------------------------------------- -->
                        <section v-if="rfid" class="ace-sd-section">
                            <h3>Dettagli del tag</h3>
                            <dl class="ace-sd-details">
                                <template v-for="row in tagRows">
                                    <dt :key="`${row.label}-label`">{{ row.label }}</dt>
                                    <dd :key="`${row.label}-value`">
                                        <span
                                            v-if="row.color"
                                            class="ace-sd-dot"
                                            :style="{ backgroundColor: row.color }" />
                                        <code v-if="row.code">{{ row.value }}</code>
                                        <template v-else>{{ row.value }}</template>
                                    </dd>
                                </template>
                            </dl>
                            <v-alert v-if="tagProfile" dense text type="success" class="text-body-2 mt-3 mb-0">
                                Tag riconosciuto: il driver applica il profilo
                                <strong>{{ tagProfile.name || tagProfile.id }}</strong>
                                della libreria.
                            </v-alert>
                            <v-alert v-else-if="tagSku" dense text type="warning" class="text-body-2 mt-3 mb-0">
                                <div class="d-flex align-center flex-wrap ace-sd-alert">
                                    <span class="mr-2">
                                        Tag sconosciuto, temperature e nome vengono dal tag. Nessun profilo della
                                        libreria corrisponde allo SKU
                                        <code>{{ tagSku }}</code>
                                    </span>
                                    <v-spacer />
                                    <v-btn small outlined @click="addTagToLibrary">
                                        <v-icon left small>{{ mdiPlus }}</v-icon>
                                        Aggiungi alla libreria
                                    </v-btn>
                                </div>
                            </v-alert>
                        </section>

                        <!-- From the library ------------------------------------------------------------ -->
                        <template v-if="mode === 'library'">
                            <section class="ace-sd-section">
                                <h3>Profilo</h3>
                                <div class="ace-sd-grid">
                                    <v-select
                                        v-model="brand"
                                        :items="brandOptions"
                                        dense
                                        outlined
                                        clearable
                                        hide-details
                                        label="Marca"
                                        @change="onBrandChanged" />
                                    <v-select
                                        v-model="material"
                                        :items="materialOptions"
                                        dense
                                        outlined
                                        clearable
                                        hide-details
                                        label="Materiale"
                                        @change="onMaterialChanged" />
                                    <v-autocomplete
                                        v-model="selectedId"
                                        :items="profileItems"
                                        item-text="text"
                                        item-value="value"
                                        dense
                                        outlined
                                        hide-details
                                        label="Profilo filamento"
                                        no-data-text="Nessun profilo corrispondente nella libreria"
                                        class="ace-sd-wide"
                                        @change="loadSelected">
                                        <template #item="{ item }">
                                            <span class="ace-sd-dot mr-3" :style="{ backgroundColor: item.color }" />
                                            <v-list-item-content>
                                                <v-list-item-title>{{ item.name }}</v-list-item-title>
                                                <v-list-item-subtitle>{{ item.detail }}</v-list-item-subtitle>
                                            </v-list-item-content>
                                        </template>
                                    </v-autocomplete>
                                </div>
                                <div class="ace-sd-hint">
                                    {{ matchingProfiles.length }} profili corrispondenti. Marca e materiale restringono
                                    la lista.
                                    <a href="#" @click.prevent="openLibrary">Apri la libreria</a>
                                </div>
                            </section>

                            <section class="ace-sd-section">
                                <ace-color-picker v-model="color" label="Colore di questa bobina" />
                            </section>

                            <v-checkbox
                                v-if="canLinkTag"
                                v-model="linkTag"
                                dense
                                hide-details
                                class="mt-0 mb-3"
                                :label="`Associa il tag RFID di questa bobina al profilo (${tagSku})`" />
                            <v-alert v-else-if="systemNeedsCopy" dense text type="info" class="text-body-2 mb-3">
                                <div class="d-flex align-center flex-wrap ace-sd-alert">
                                    <span class="mr-2">
                                        I profili di sistema non si modificano: per associarvi il tag crea un profilo
                                        personalizzato da questo.
                                    </span>
                                    <v-spacer />
                                    <v-btn small outlined @click="copySystemProfile">
                                        <v-icon left small>{{ mdiContentCopy }}</v-icon>
                                        Crea profilo personalizzato da questo
                                    </v-btn>
                                </div>
                            </v-alert>
                        </template>

                        <!-- Manual values --------------------------------------------------------------- -->
                        <template v-else>
                            <section class="ace-sd-section">
                                <h3>Valori manuali</h3>
                                <div class="ace-sd-grid">
                                    <v-combobox
                                        v-model="manualMaterial"
                                        :items="materials"
                                        dense
                                        outlined
                                        hide-details
                                        label="Materiale"
                                        @change="onManualMaterial" />
                                    <v-text-field
                                        v-model.number="manualTemp"
                                        type="number"
                                        min="1"
                                        max="300"
                                        suffix="°C"
                                        dense
                                        outlined
                                        hide-details
                                        label="Temperatura ugello" />
                                    <v-text-field
                                        v-model="manualPreset"
                                        dense
                                        outlined
                                        label="Preset slicer (facoltativo)"
                                        hint="Inviato come FILAMENT_SETTINGS_ID e mostrato a OrcaSlicer"
                                        persistent-hint
                                        class="ace-sd-wide" />
                                </div>
                                <div class="ace-sd-hint">
                                    Senza profilo della libreria: solo materiale, temperatura e colore.
                                </div>
                            </section>
                            <section class="ace-sd-section">
                                <ace-color-picker v-model="color" label="Colore di questa bobina" />
                            </section>
                        </template>

                        <!-- Remaining filament ---------------------------------------------------------- -->
                        <section v-if="!empty && !external" class="ace-sd-section">
                            <h3>Filamento rimanente</h3>
                            <div class="d-flex align-center">
                                <v-text-field
                                    v-model.number="remainingGrams"
                                    type="number"
                                    min="0"
                                    max="10000"
                                    step="10"
                                    suffix="g"
                                    dense
                                    outlined
                                    hide-details
                                    label="Grammi sulla bobina"
                                    @keydown.enter="setRemaining" />
                                <v-btn
                                    outlined
                                    color="primary"
                                    class="ml-3"
                                    :disabled="!validRemaining || !klipperReadyForGui"
                                    @click="setRemaining">
                                    Imposta
                                </v-btn>
                            </div>
                            <div class="ace-sd-hint">{{ remainingHint }}</div>
                        </section>
                        <v-alert v-if="error" dense text type="error" class="mb-3">{{ error }}</v-alert>

                        <!-- Motion ----------------------------------------------------------------------- -->
                        <v-expansion-panels v-if="!external" flat class="ace-sd-motion">
                            <v-expansion-panel>
                                <v-expansion-panel-header>Movimento filamento e feed assist</v-expansion-panel-header>
                                <v-expansion-panel-content>
                                    <div v-if="moveBlockedReason" class="text-body-2 warning--text mb-2">
                                        {{ moveBlockedReason }}
                                    </div>
                                    <div class="d-flex flex-wrap ace-actions">
                                        <v-btn
                                            v-if="!isActive"
                                            small
                                            color="primary"
                                            :disabled="!aceCanMove || empty"
                                            @click="run(`T${tool}`, true)">
                                            Carica {{ aceToolLabel(tool) }}
                                        </v-btn>
                                        <v-btn
                                            v-else
                                            small
                                            color="warning"
                                            :disabled="!aceCanMove"
                                            @click="run('ACE_CHANGE_TOOL TOOL=-1', true)">
                                            Scarica {{ aceToolLabel(tool) }}
                                        </v-btn>
                                        <v-btn
                                            small
                                            outlined
                                            color="primary"
                                            :disabled="!aceCanMove || empty"
                                            @click="fullUnload">
                                            Ritira nell'ACE
                                        </v-btn>
                                        <v-btn
                                            small
                                            outlined
                                            :color="feeding ? 'orange' : 'primary'"
                                            :disabled="!canAssist"
                                            @click="run(`ACE_${feeding ? 'DISABLE' : 'ENABLE'}_FEED_ASSIST T=${tool}`)">
                                            {{ feeding ? 'Disattiva feed assist' : 'Attiva feed assist' }}
                                        </v-btn>
                                    </div>
                                    <v-switch
                                        :input-value="syncOn"
                                        :disabled="!klipperReadyForGui || !aceEnabled"
                                        label="Sincronizzazione con l'estrusore in stampa (filamento flessibile)"
                                        :hint="syncHint"
                                        persistent-hint
                                        dense
                                        class="mt-3"
                                        @change="setSync" />
                                    <v-row dense class="mt-2 align-center">
                                        <v-col cols="4">
                                            <v-text-field
                                                v-model.number="moveLength"
                                                label="Lunghezza"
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
                                                label="Velocità"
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
                                                @click="
                                                    run(`ACE_FEED T=${tool} LENGTH=${moveLength} SPEED=${moveSpeed}`)
                                                ">
                                                Alimenta
                                            </v-btn>
                                            <v-btn
                                                small
                                                outlined
                                                color="error"
                                                :disabled="!aceCanMove || !validMove"
                                                @click="
                                                    run(`ACE_RETRACT T=${tool} LENGTH=${moveLength} SPEED=${moveSpeed}`)
                                                ">
                                                Ritira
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
                                        Ferma motore
                                    </v-btn>
                                </v-expansion-panel-content>
                            </v-expansion-panel>
                        </v-expansion-panels>
                    </div>

                    <aside class="ace-sd-preview">
                        <div class="ace-sd-label">Anteprima</div>
                        <ace-filament-card
                            :filament="previewCard"
                            :badges="previewBadges"
                            accent
                            :placeholder="mode === 'library' ? 'Scegli un profilo' : 'Valori manuali'" />
                        <p class="ace-sd-note">
                            <template v-if="mode === 'library'">
                                Il profilo viene dalla libreria; il colore è salvato solo per questo slot.
                            </template>
                            <template v-else>I valori sono salvati solo per questo slot.</template>
                        </p>
                        <div class="ace-sd-label mt-4">Attualmente nello slot</div>
                        <div class="ace-sd-current">
                            <span class="ace-sd-dot" :style="{ backgroundColor: aceSlotColor(slotState) }" />
                            <span>{{ currentText }}</span>
                        </div>
                    </aside>
                </div>
            </v-card-text>

            <v-divider />
            <v-card-actions class="ace-sd-actions">
                <v-btn text color="error" :disabled="!klipperReadyForGui || isActive" @click="markEmpty">
                    <v-icon left small>{{ mdiTrayRemove }}</v-icon>
                    Segna vuoto
                </v-btn>
                <v-btn
                    v-if="canRescanRfid"
                    text
                    color="primary"
                    :disabled="!klipperReadyForGui || printerIsPrinting"
                    @click="rescanRfid">
                    <v-icon left small>{{ mdiNfcVariant }}</v-icon>
                    Rileggi RFID
                </v-btn>
                <v-btn text color="primary" @click="mode = mode === 'library' ? 'manual' : 'library'">
                    <v-icon left small>{{ mode === 'library' ? mdiPencil : mdiDatabase }}</v-icon>
                    {{ mode === 'library' ? 'Inserimento manuale' : 'Dalla libreria' }}
                </v-btn>
                <v-spacer />
                <v-btn text @click="close">Annulla</v-btn>
                <v-btn color="primary" :disabled="!canSave || !klipperReadyForGui" @click="save">
                    <v-icon left>{{ mdiContentSave }}</v-icon>
                    Assegna
                </v-btn>
            </v-card-actions>
        </v-card>
    </v-dialog>
</template>

<script lang="ts">
import { Component, Mixins, Prop, VModel, Watch } from 'vue-property-decorator'
import {
    mdiClose,
    mdiContentCopy,
    mdiContentSave,
    mdiDatabase,
    mdiNfcVariant,
    mdiPackageVariantClosed,
    mdiPencil,
    mdiPlus,
    mdiTrayRemove,
} from '@mdi/js'
import AceMixin from '@/components/mixins/ace'
import AceColorPicker from '@/components/ace/AceColorPicker.vue'
import AceFilamentCard, { AceFilamentCardBadge, AceFilamentCardData } from '@/components/ace/AceFilamentCard.vue'
import { AceFilament, AceSlot, AceSpoolRemaining, AceUnit } from '@/types/ace'
import {
    ACE_MATERIALS,
    aceDefaultTemp,
    aceFilamentSource,
    aceIsSystem,
    aceNormalizeFilamentId,
    aceNormalizeSku,
    aceRgbToHex,
    aceSetSlotCommand,
    aceSlotAssignCommand,
} from '@/plugins/aceHelpers'

const MAX_MOVE_LENGTH = 2000
const MAX_MOVE_SPEED = 100

interface ProfileItem {
    value: string
    text: string
    name: string
    detail: string
    color: string
}

/** One ACE slot: its filament (library profile, or manual values) and the filament moves (K2-OpenHost slot flow). */
@Component({ components: { AceColorPicker, AceFilamentCard } })
export default class AceSlotDialog extends Mixins(AceMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean
    @Prop({ type: Number, required: true }) readonly unitIndex!: number
    @Prop({ type: Number, required: true }) readonly slotIndex!: number

    mdiClose = mdiClose
    mdiContentCopy = mdiContentCopy
    mdiContentSave = mdiContentSave
    mdiDatabase = mdiDatabase
    mdiNfcVariant = mdiNfcVariant
    mdiPencil = mdiPencil
    mdiPlus = mdiPlus
    mdiSpool = mdiPackageVariantClosed
    mdiTrayRemove = mdiTrayRemove

    mode: 'library' | 'manual' = 'library'
    selectedId: string | null = null
    brand = ''
    material = ''
    color = '#808080'
    linkTag = false
    manualMaterial = 'PLA'
    manualTemp = 210
    manualPreset = ''
    remainingGrams: number | null = null
    error = ''
    moveLength = 50
    moveSpeed = 25

    get unit(): AceUnit {
        return this.aceUnits.find((u) => u.index === this.unitIndex) ?? { index: this.unitIndex, state: {} }
    }

    get external(): boolean {
        return this.unitIndex < 0
    }

    get slotState(): AceSlot {
        if (this.external) return this.aceExternalSlot ?? { index: 0, tool: -1, status: 'empty' }
        return this.aceUnitSlots(this.unit)[this.slotIndex]
    }

    get tool(): number {
        return this.slotState.tool
    }

    get subtitle(): string {
        const where = this.external
            ? 'bobina esterna (ACE spento)'
            : this.aceUnits.length > 1
              ? `ACE ${this.unitIndex + 1}, slot ${this.slotIndex + 1}`
              : `slot ${this.slotIndex + 1}`
        return `${this.aceToolLabel(this.tool)} · ${where} · ${this.mode === 'library' ? 'assegnazione da libreria' : 'assegnazione manuale'}`
    }

    get empty(): boolean {
        return this.aceSlotIsEmpty(this.slotState)
    }

    get filamentsById(): Record<string, AceFilament> {
        return this.aceManager?.filaments ?? {}
    }

    // RFID tag --------------------------------------------------------------------------------------------------

    get rfid(): boolean {
        return this.aceSlotIsRfid(this.slotState)
    }

    get tagSku(): string {
        return this.rfid ? aceNormalizeSku(this.slotState.sku) : ''
    }

    get tagProfile(): AceFilament | null {
        return this.aceRfidProfile(this.slotState)
    }

    get tagRows(): { label: string; value: string; code?: boolean; color?: string }[] {
        const slot = this.slotState
        const range = (value?: { min?: number; max?: number }) =>
            value && (value.min || value.max) ? `${value.min ?? '?'}–${value.max ?? '?'} °C` : '—'
        const hex = aceRgbToHex(slot.color)
        return [
            { label: 'Marca', value: slot.brand || '—' },
            { label: 'Materiale', value: slot.material || '—' },
            { label: 'Nome', value: slot.name || '—' },
            { label: 'SKU', value: this.tagSku || '—', code: true },
            { label: 'Colore', value: hex, code: true, color: hex },
            { label: 'Ugello', value: range(slot.extruder_temp) },
            { label: 'Piano', value: range(slot.hotbed_temp) },
        ]
    }

    addTagToLibrary(): void {
        this.aceAddTagToLibrary(this.slotState)
        this.close()
    }

    // From the library ------------------------------------------------------------------------------------------

    get brandOptions(): string[] {
        const values = new Set<string>()
        for (const item of this.aceLibrary) if (item.brand) values.add(item.brand)
        if (this.brand) values.add(this.brand)
        return Array.from(values).sort((a, b) => a.localeCompare(b))
    }

    get materialOptions(): string[] {
        const values = new Set<string>()
        for (const item of this.aceLibrary) {
            if (this.brand && item.brand !== this.brand) continue
            if (item.material) values.add(item.material)
        }
        if (this.material) values.add(this.material)
        return Array.from(values).sort((a, b) => a.localeCompare(b))
    }

    get matchingProfiles(): AceFilament[] {
        return this.aceLibrary.filter((item) => {
            if (this.brand && item.brand !== this.brand) return false
            if (this.material && item.material !== this.material) return false
            return true
        })
    }

    get profileItems(): ProfileItem[] {
        return this.matchingProfiles.map((item) => ({
            value: item.id,
            name: item.name || item.id,
            detail: `${item.brand || 'Generico'} · ${item.material} · ${aceFilamentSource(item).text} · ${item.id}`,
            text: `${item.name || item.id} · ${item.brand || 'Generico'} · ${item.material} · ${item.id}`,
            color: this.validColor(item.color),
        }))
    }

    get selectedProfile(): AceFilament | null {
        return this.selectedId ? (this.filamentsById[this.selectedId] ?? null) : null
    }

    /** LINK_TAG adds the tag's SKU to a user profile that does not claim it yet. */
    get canLinkTag(): boolean {
        const profile = this.selectedProfile
        return !!this.tagSku && !!profile && !aceIsSystem(profile) && this.tagProfile?.id !== profile.id
    }

    get systemNeedsCopy(): boolean {
        const profile = this.selectedProfile
        return !!this.tagSku && !!profile && aceIsSystem(profile) && this.tagProfile?.id !== profile.id
    }

    onBrandChanged(): void {
        if (this.selectedProfile && this.brand && this.selectedProfile.brand !== this.brand) this.selectedId = null
        if (this.material && !this.materialOptions.includes(this.material)) this.material = ''
    }

    onMaterialChanged(): void {
        if (this.selectedProfile && this.material && this.selectedProfile.material !== this.material) {
            this.selectedId = null
        }
    }

    loadSelected(id: string | null): void {
        const filament = id ? this.filamentsById[id] : null
        if (!filament) return
        this.brand = filament.brand ?? ''
        this.material = filament.material ?? ''
        if (this.empty && filament.color) this.color = this.validColor(filament.color)
    }

    copySystemProfile(): void {
        const profile = this.selectedProfile
        if (!profile) return
        this.aceOpenLibrary({ ...profile, source: 'user', color: this.color, rfid_codes: [this.tagSku], aliases: [] })
        this.close()
    }

    openLibrary(): void {
        this.aceOpenLibrary()
        this.close()
    }

    // Manual values ---------------------------------------------------------------------------------------------

    get materials(): string[] {
        return [...new Set([...ACE_MATERIALS, ...this.aceLibrary.map((f) => f.material).filter(Boolean)])]
    }

    onManualMaterial(value: unknown): void {
        if (typeof value === 'string' && value.trim()) this.manualTemp = aceDefaultTemp(value)
    }

    // Preview ---------------------------------------------------------------------------------------------------

    get previewCard(): AceFilamentCardData {
        if (this.mode === 'manual') {
            return { material: this.manualMaterial, target_temp: this.manualTemp || null, color: this.color }
        }
        const profile = this.selectedProfile
        if (!profile) return { material: this.material, brand: this.brand, color: this.color }
        return { ...profile, color: this.color }
    }

    get previewBadges(): AceFilamentCardBadge[] {
        if (this.mode === 'manual') return [{ text: 'Manuale' }]
        const profile = this.selectedProfile
        if (!profile) return []
        const source = aceFilamentSource(profile)
        return [aceIsSystem(profile) ? source : { ...source, kind: 'info' }, { text: 'Libreria' }]
    }

    get currentText(): string {
        const slot = this.slotState
        if (this.empty) return 'Vuoto'
        const what = [this.aceSlotMaterial(slot), slot.name || slot.brand].filter(Boolean).join(' · ')
        return [what || 'Non impostato', slot.temp ? `${slot.temp} °C` : ''].filter(Boolean).join(' · ')
    }

    get canSave(): boolean {
        if (this.mode === 'library') return !!this.selectedProfile
        return !!(this.manualMaterial ?? '').trim() && this.manualTemp >= 1 && this.manualTemp <= 300
    }

    validColor(value: string): string {
        return /^#[0-9a-f]{6}$/i.test(value ?? '') ? value.toUpperCase() : '#808080'
    }

    resetFromSlot(): void {
        const slot = this.slotState
        const assigned = this.filamentsById[aceNormalizeFilamentId(slot.filament_id)] ?? null
        const profile = assigned ?? this.tagProfile
        this.selectedId = profile?.id ?? null
        this.brand = profile?.brand || slot.brand || ''
        this.material = profile?.material || ''
        this.color = this.empty ? this.validColor(profile?.color ?? '') : aceRgbToHex(slot.color)
        // Default on for a tag no profile knows yet.
        this.linkTag = !!this.tagSku && !this.tagProfile
        this.mode = (slot.source === 'manual' && !assigned) || !this.aceLibrary.length ? 'manual' : 'library'

        const known =
            !this.empty && !!slot.material && !['UNKNOWN', 'SCONOSCIUTO'].includes(slot.material.toUpperCase())
        this.manualMaterial = known ? (slot.material ?? 'PLA') : 'PLA'
        // The ACE decodes some RFID temperatures wrongly (e.g. 975 °C on Bambu Lab tags).
        const temp = Number(slot.temp)
        this.manualTemp = known && temp >= 1 && temp <= 300 ? temp : aceDefaultTemp(this.manualMaterial)
        this.manualPreset = !assigned && slot.custom_name && slot.custom_name !== slot.material ? slot.custom_name : ''
        this.remainingGrams = this.remaining ? this.remaining.remaining_g : null
        this.error = ''
    }

    // Remaining filament ----------------------------------------------------------------------------------------

    get remaining(): AceSpoolRemaining | null {
        return this.aceManager?.spool_remaining?.[String(this.tool)] ?? null
    }

    get validRemaining(): boolean {
        const g = this.remainingGrams
        return typeof g === 'number' && Number.isFinite(g) && g >= 0 && g <= 10000
    }

    get remainingHint(): string {
        const left = this.remaining
        if (left) {
            const how = left.calibrated === 'rotation' ? 'misurata in stampa' : left.calibrated ? 'impostata a mano' : 'stima'
            return `Ora ${left.remaining_g} g · ${Math.round(left.percent)} % · ${left.remaining_m} m (${how}).`
        }
        if (this.rfid) {
            return 'Bobina con tag: la % compare quando Klipper la misura durante una stampa, oppure impostala qui.'
        }
        return 'Le bobine senza tag ripartono dal 100 % a ogni reinserimento.'
    }

    setRemaining(): void {
        if (!this.validRemaining) return
        this.aceSend(`ACE_SPOOL_NEW T=${this.tool} REMAINING_G=${Math.round(this.remainingGrams ?? 0)}`, `ace_spool_${this.tool}`)
    }

    save(): void {
        this.error = ''
        if (this.mode === 'library' && !this.selectedProfile) return
        try {
            const command =
                this.mode === 'library'
                    ? aceSlotAssignCommand(
                          this.tool,
                          this.selectedId ?? '',
                          this.color,
                          this.canLinkTag && this.linkTag
                      )
                    : aceSetSlotCommand(this.tool, {
                          material: this.manualMaterial,
                          color: this.color,
                          temp: this.manualTemp,
                          preset: this.manualPreset,
                      })
            this.aceSend(command, `ace_slot_${this.tool}`)
            this.close()
        } catch (e) {
            this.error = (e as Error).message
        }
    }

    // Motion ----------------------------------------------------------------------------------------------------

    /** Per-slot setting kept by the driver, also while the slot is empty. */
    get syncOn(): boolean {
        return (this.aceManager?.sync_tools ?? []).includes(this.tool)
    }

    get syncHint(): string {
        if (!this.aceManager?.sync_supported)
            return "Il firmware dell'ACE non ha ancora la sincronizzazione con l'estrusore: questo slot mantiene il feed assist."
        return 'Solo in stampa con questo slot nella testina; caricamenti, scaricamenti e cambi bobina restano invariati. Si può cambiare durante la stampa.'
    }

    setSync(on: boolean): void {
        this.aceSend(`ACE_SET_SYNC T=${this.tool} ENABLE=${on ? 1 : 0}`, `ace_sync_${this.tool}`)
    }

    get isActive(): boolean {
        return this.aceCurrentTool === this.tool
    }

    get feeding(): boolean {
        return this.unit.state.feed_assist_slot === this.slotIndex
    }

    get canAssist(): boolean {
        // allowed while paused: the assist helps hand extrusion, and RESUME keeps it on
        return this.klipperReadyForGui && this.aceEnabled && !(this.printerIsPrintingOnly && !this.feeding)
    }

    get moveBlockedReason(): string {
        if (!this.klipperReadyForGui) return 'Klipper non è pronto.'
        if (!this.aceEnabled) return 'Il supporto ACE Pro è spento: attivalo per muovere il filamento.'
        if (this.printerIsPrinting) return 'Movimenti bloccati durante una stampa in corso o in pausa.'
        if (this.aceToolchangeActive) return 'È in corso un cambio tool.'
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

    run(gcode: string, close = false): void {
        this.aceSend(gcode, `ace_slot_${this.tool}`)
        if (close) this.close()
    }

    markEmpty(): void {
        this.aceConfirm(
            'Segna slot vuoto',
            `Segnare ${this.aceToolLabel(this.tool)} come vuoto? Vengono cancellati solo i dati del filamento salvati per lo slot.`,
            `ACE_SET_SLOT T=${this.tool} EMPTY=1`
        )
        this.close()
    }

    get canRescanRfid(): boolean {
        return Boolean(this.unit.state.firmware_features?.fa_rfid_scan_jobs)
    }

    rescanRfid(): void {
        this.aceConfirm(
            'Rileggi RFID',
            `Rileggere il tag RFID di ${this.aceToolLabel(this.tool)}? La lettura avviene a filamento fermo; la stampante non deve essere in stampa.`,
            `ACE_SCAN_RFID INSTANCE=${this.unitIndex} SLOT=${this.slotIndex}`
        )
        this.close()
    }

    fullUnload(): void {
        this.aceConfirm(
            "Ritira nell'ACE",
            `Ritirare ${this.aceToolLabel(this.tool)} fino in fondo nell'ACE, finché lo slot risulta vuoto?`,
            `ACE_FULL_UNLOAD TOOL=${this.tool}`
        )
        this.close()
    }

    close(): void {
        this.showDialog = false
    }

    @Watch('showDialog', { immediate: true })
    onOpen(open: boolean): void {
        if (open) this.resetFromSlot()
    }
}
</script>

<style scoped>
.ace-sd-title {
    flex-wrap: nowrap;
}

.ace-sd-heading {
    min-width: 0;
    line-height: 1.2;
}

.ace-sd-subtitle {
    font-size: 0.78rem;
    font-weight: 400;
    opacity: 0.7;
}

.ace-sd-body {
    padding-top: 16px !important;
}

.ace-sd-section {
    margin-bottom: 18px;
}

.ace-sd-section h3,
.ace-sd-label {
    margin-bottom: 10px;
    font-size: 0.78rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    opacity: 0.75;
}

.ace-sd-split {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 290px;
    gap: 20px;
    align-items: start;
}

.ace-sd-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
}

.ace-sd-wide {
    grid-column: 1 / -1;
}

.ace-sd-alert {
    gap: 6px;
}

.ace-sd-hint,
.ace-sd-note {
    margin: 8px 0 0;
    font-size: 0.74rem;
    opacity: 0.7;
}

.ace-sd-preview {
    position: sticky;
    top: 0;
}

.ace-sd-current {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 10px;
    border: 1px dashed rgba(128, 128, 128, 0.45);
    border-radius: 8px;
    font-size: 0.85rem;
}

.ace-sd-dot {
    display: inline-block;
    flex: 0 0 auto;
    width: 16px;
    height: 16px;
    margin-right: 6px;
    vertical-align: middle;
    border-radius: 50%;
    box-shadow: 0 0 0 1px rgba(128, 128, 128, 0.6);
}

.ace-sd-details {
    display: grid;
    grid-template-columns: max-content minmax(0, 1fr);
    gap: 8px 18px;
    margin: 0;
    padding: 12px;
    border: 1px solid rgba(128, 128, 128, 0.28);
    border-radius: 10px;
    background: rgba(128, 128, 128, 0.05);
    font-size: 0.86rem;
}

.ace-sd-details dt {
    font-weight: 600;
    opacity: 0.75;
}

.ace-sd-details dd {
    display: flex;
    align-items: center;
    min-width: 0;
    margin: 0;
    overflow-wrap: anywhere;
}

.ace-sd-motion {
    border: 1px solid rgba(128, 128, 128, 0.28);
    border-radius: 8px;
}

.ace-actions > * {
    margin: 0 6px 6px 0;
}

.ace-sd-actions {
    flex-wrap: wrap;
    gap: 6px;
}

@media (max-width: 760px) {
    .ace-sd-split {
        grid-template-columns: minmax(0, 1fr);
    }

    .ace-sd-preview {
        position: static;
        order: -1;
    }
}

@media (max-width: 480px) {
    .ace-sd-grid {
        grid-template-columns: minmax(0, 1fr);
    }

    .ace-sd-details {
        grid-template-columns: minmax(0, 1fr);
        gap: 2px;
    }

    .ace-sd-details dd {
        margin-bottom: 8px;
    }
}
</style>
