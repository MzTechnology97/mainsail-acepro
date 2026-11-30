<template>
    <v-dialog v-model="showDialog" max-width="720" scrollable :fullscreen="isMobile">
        <v-card class="ace-lib">
            <v-card-title>
                <v-icon class="mr-2">{{ mdiDatabase }}</v-icon>
                <span>{{ heading }}</span>
                <v-spacer />
                <v-btn icon aria-label="Close" @click="close">
                    <v-icon>{{ mdiClose }}</v-icon>
                </v-btn>
            </v-card-title>
            <v-divider />

            <!-- list -->
            <v-card-text v-if="!editing" class="pt-3">
                <p class="text--secondary mb-3">
                    Profiles fill an ACE slot in one click. Add the RFID SKU of a spool (e.g. Bambu Lab "A01-K1") to a
                    profile: when the ACE reads that tag, the panel offers to apply the profile with the right
                    temperature instead of the one decoded from the tag.
                </p>
                <v-text-field
                    v-model="search"
                    :prepend-inner-icon="mdiMagnify"
                    label="Search brand, name or material"
                    :hint="search ? `${filtered.length} of ${aceLibrary.length} profiles` : ''"
                    clearable
                    outlined
                    dense
                    hide-details
                    class="mb-2" />
                <v-list v-if="filtered.length" dense>
                    <v-list-item v-for="f in filtered" :key="f.id" @click="edit(f)">
                        <v-list-item-avatar size="28">
                            <div class="ace-lib-dot" :style="{ background: f.color }" />
                        </v-list-item-avatar>
                        <v-list-item-content>
                            <v-list-item-title>{{ label(f) }}</v-list-item-title>
                            <v-list-item-subtitle>{{ details(f) }}</v-list-item-subtitle>
                        </v-list-item-content>
                        <v-list-item-action>
                            <v-btn icon small aria-label="Delete profile" @click.stop="deleting = f">
                                <v-icon small>{{ mdiDelete }}</v-icon>
                            </v-btn>
                        </v-list-item-action>
                    </v-list-item>
                </v-list>
                <p v-else class="text-center text--secondary my-6">
                    {{ aceLibrary.length ? 'No profile matches the search.' : 'No profiles yet.' }}
                </p>
            </v-card-text>

            <!-- editor -->
            <v-card-text v-else class="pt-4">
                <v-row dense>
                    <v-col cols="12" sm="6">
                        <v-combobox v-model="editing.brand" :items="brands" label="Brand" outlined dense />
                    </v-col>
                    <v-col cols="12" sm="6">
                        <v-text-field v-model="editing.name" label="Name (e.g. PLA Matte Ivory)" outlined dense />
                    </v-col>
                    <v-col cols="12" sm="6">
                        <v-combobox v-model="editing.material" :items="materials" label="Material" outlined dense />
                    </v-col>
                    <v-col cols="12" sm="6">
                        <v-text-field
                            v-model.number="editing.temp"
                            type="number"
                            min="1"
                            max="300"
                            suffix="°C"
                            label="Nozzle temperature"
                            outlined
                            dense />
                    </v-col>
                    <v-col cols="12">
                        <v-text-field
                            v-model="editing.preset"
                            label="Slicer filament preset (optional)"
                            outlined
                            dense />
                    </v-col>
                    <v-col cols="12">
                        <v-combobox
                            v-model="editing.rfidSkus"
                            label="RFID SKUs"
                            hint="Press Enter after each SKU"
                            persistent-hint
                            multiple
                            small-chips
                            deletable-chips
                            outlined
                            dense />
                    </v-col>
                    <v-col cols="12">
                        <ace-color-picker v-model="editing.color" label="Color" />
                    </v-col>
                    <v-col cols="12" class="text-subtitle-2 pb-0">Optional details</v-col>
                    <v-col v-for="field in optionalFields" :key="field.key" cols="6" sm="4">
                        <v-text-field
                            v-model="editing[field.key]"
                            type="number"
                            :min="field.min"
                            :max="field.max"
                            :step="field.step"
                            :suffix="field.suffix"
                            :label="field.label"
                            placeholder="not set"
                            persistent-placeholder
                            outlined
                            dense
                            hide-details />
                    </v-col>
                </v-row>
                <v-alert v-if="error" dense text type="error" class="mt-2 mb-0">{{ error }}</v-alert>
            </v-card-text>

            <v-divider />
            <v-card-actions>
                <template v-if="!editing">
                    <v-spacer />
                    <v-btn color="primary" text @click="create()">
                        <v-icon left>{{ mdiPlus }}</v-icon>
                        New profile
                    </v-btn>
                </template>
                <template v-else>
                    <v-btn text @click="editing = null">Back</v-btn>
                    <v-spacer />
                    <v-btn color="primary" text @click="save">
                        <v-icon left>{{ mdiContentSave }}</v-icon>
                        Save
                    </v-btn>
                </template>
            </v-card-actions>
        </v-card>
        <confirmation-dialog
            :value="deleting !== null"
            title="Delete profile"
            :text="deleteText"
            action-button-text="Delete"
            @input="deleting = null"
            @action="remove" />
    </v-dialog>
</template>

<script lang="ts">
import { Component, Mixins, Prop, VModel, Watch } from 'vue-property-decorator'
import { mdiClose, mdiContentSave, mdiDatabase, mdiDelete, mdiMagnify, mdiPlus } from '@mdi/js'
import AceMixin from '@/components/mixins/ace'
import AceColorPicker from '@/components/ace/AceColorPicker.vue'
import ConfirmationDialog from '@/components/dialogs/ConfirmationDialog.vue'
import { AceFilament } from '@/types/ace'
import {
    ACE_MATERIALS,
    aceDefaultTemp,
    aceFilamentLabel,
    aceNewFilamentId,
    aceNormalizeSku,
} from '@/plugins/aceHelpers'

type OptionalKey = 'minTemp' | 'maxTemp' | 'pressureAdvance' | 'maxFlow' | 'nominalLengthM'

// The form keeps what was typed; save() turns it into numbers or unset.
type EditingProfile = Omit<AceFilament, OptionalKey> &
    Partial<Record<OptionalKey, number | string>> & { isNew: boolean }

const OPTIONAL_FIELDS: { key: OptionalKey; label: string; suffix: string; min: number; max: number; step: number }[] = [
    { key: 'minTemp', label: 'Min nozzle', suffix: '°C', min: 1, max: 350, step: 1 },
    { key: 'maxTemp', label: 'Max nozzle', suffix: '°C', min: 1, max: 350, step: 1 },
    { key: 'pressureAdvance', label: 'Pressure advance', suffix: '', min: 0, max: 2, step: 0.001 },
    { key: 'maxFlow', label: 'Max flow', suffix: 'mm³/s', min: 0.1, max: 100, step: 0.1 },
    { key: 'nominalLengthM', label: 'Spool length', suffix: 'm', min: 1, max: 2000, step: 1 },
]

@Component({ components: { AceColorPicker, ConfirmationDialog } })
export default class AceFilamentLibraryDialog extends Mixins(AceMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean
    /** Opens straight into a new profile with these values (e.g. from an unknown RFID tag). */
    @Prop({ type: Object, default: null }) readonly prefill!: Partial<AceFilament> | null

    mdiClose = mdiClose
    mdiContentSave = mdiContentSave
    mdiDatabase = mdiDatabase
    mdiDelete = mdiDelete
    mdiMagnify = mdiMagnify
    mdiPlus = mdiPlus

    search = ''
    editing: EditingProfile | null = null
    deleting: AceFilament | null = null
    error = ''
    readonly optionalFields = OPTIONAL_FIELDS

    get heading(): string {
        if (!this.editing) return 'ACE filament library'
        return this.editing.isNew ? 'New filament profile' : 'Edit filament profile'
    }

    get filtered(): AceFilament[] {
        const q = (this.search ?? '').trim().toLowerCase()
        const list = [...this.aceLibrary].sort((a, b) => this.label(a).localeCompare(this.label(b)))
        if (!q) return list
        return list.filter((f) =>
            [f.brand, f.name, f.material, f.preset, ...(f.rfidSkus ?? [])].join(' ').toLowerCase().includes(q)
        )
    }

    get brands(): string[] {
        return [...new Set(this.aceLibrary.map((f) => f.brand).filter(Boolean))].sort()
    }

    get materials(): string[] {
        return [...new Set([...ACE_MATERIALS, ...this.aceLibrary.map((f) => f.material)])]
    }

    get deleteText(): string {
        return this.deleting ? `Delete "${this.label(this.deleting)}" from the ACE filament library?` : ''
    }

    @Watch('showDialog', { immediate: true })
    onOpen(open: boolean): void {
        this.error = ''
        this.search = ''
        this.editing = null
        if (open && this.prefill) this.create(this.prefill)
    }

    label(f: AceFilament): string {
        return aceFilamentLabel(f) || f.material
    }

    details(f: AceFilament): string {
        const parts = [`${f.material} · ${f.temp}°C`]
        if (f.minTemp !== undefined || f.maxTemp !== undefined) {
            parts.push(`range ${f.minTemp ?? '?'}–${f.maxTemp ?? '?'}°C`)
        }
        if (f.preset) parts.push(f.preset)
        if ((f.rfidSkus ?? []).length) parts.push(`RFID ${f.rfidSkus.join(', ')}`)
        return parts.join(' · ')
    }

    create(values: Partial<AceFilament> = {}): void {
        const material = values.material ?? 'PLA'
        this.error = ''
        this.editing = {
            id: aceNewFilamentId(this.aceLibrary),
            brand: values.brand ?? '',
            name: values.name ?? '',
            material,
            color: values.color ?? '#FFFFFF',
            temp: values.temp && values.temp > 0 && values.temp <= 300 ? values.temp : aceDefaultTemp(material),
            preset: values.preset ?? '',
            rfidSkus: values.rfidSkus ?? [],
            minTemp: values.minTemp,
            maxTemp: values.maxTemp,
            pressureAdvance: values.pressureAdvance,
            maxFlow: values.maxFlow,
            nominalLengthM: values.nominalLengthM,
            source: 'user',
            isNew: true,
        }
    }

    edit(f: AceFilament): void {
        this.error = ''
        this.editing = { ...f, rfidSkus: [...(f.rfidSkus ?? [])], isNew: false }
    }

    save(): void {
        const e = this.editing
        if (!e) return
        const material = (e.material ?? '').trim()
        const temp = Math.round(Number(e.temp))
        if (!material) {
            this.error = 'Material is required'
            return
        }
        if (!(temp >= 1 && temp <= 300)) {
            this.error = 'Temperature must be 1-300 °C'
            return
        }

        const optional: Partial<Record<OptionalKey, number>> = {}
        for (const field of OPTIONAL_FIELDS) {
            const raw = e[field.key]
            if (raw === undefined || raw === null || String(raw).trim() === '') continue
            const value = Number(raw)
            if (!Number.isFinite(value) || value < field.min || value > field.max) {
                this.error = `${field.label} must be ${field.min}-${field.max}${field.suffix ? ' ' + field.suffix : ''}`
                return
            }
            optional[field.key] = value
        }
        if (optional.minTemp !== undefined && optional.maxTemp !== undefined && optional.minTemp > optional.maxTemp) {
            this.error = 'Min nozzle temperature is above the max'
            return
        }

        const skus = [...new Set((e.rfidSkus ?? []).map(aceNormalizeSku).filter(Boolean))]
        const clash = this.aceLibrary.find(
            (f) => f.id !== e.id && (f.rfidSkus ?? []).some((s) => skus.includes(aceNormalizeSku(s)))
        )
        if (clash) {
            this.error = `RFID SKU already used by "${this.label(clash)}"`
            return
        }

        const profile: AceFilament = {
            id: e.id,
            brand: (e.brand ?? '').trim(),
            name: (e.name ?? '').trim(),
            material,
            color: (e.color ?? '#FFFFFF').toUpperCase(),
            temp,
            preset: (e.preset ?? '').trim(),
            rfidSkus: skus,
            ...optional,
            source: e.source ?? 'user',
        }
        this.store([...this.aceLibrary.filter((f) => f.id !== e.id), profile])
        this.editing = null
    }

    remove(): void {
        const target = this.deleting
        if (!target) return
        this.store(this.aceLibrary.filter((p) => p.id !== target.id))
        this.deleting = null
    }

    store(library: AceFilament[]): void {
        this.$store.dispatch('gui/saveSetting', { name: 'ace.filaments', value: library })
    }

    close(): void {
        this.showDialog = false
    }
}
</script>

<style scoped>
.ace-lib-dot {
    width: 24px;
    height: 24px;
    border-radius: 50%;
    border: 1px solid rgba(128, 128, 128, 0.5);
}
</style>
