<template>
    <v-combobox
        :value="value"
        :items="items"
        :filter="filter"
        :search-input.sync="typed"
        dense
        outlined
        clearable
        persistent-hint
        :label="label"
        :hint="hint"
        :disabled="disabled"
        :error-messages="error"
        @change="onChange">
        <template #selection="{ item }">
            <span class="ace-orca-selection">
                <span v-if="nameOf(item)" class="ace-orca-name">{{ nameOf(item) }}</span>
                <code>{{ item }}</code>
            </span>
        </template>
        <template #item="{ item }">
            <v-list-item-content>
                <v-list-item-title>{{ nameOf(item) || item }}</v-list-item-title>
                <v-list-item-subtitle>
                    <code>{{ item }}</code>
                    <template v-if="presetOf(item)">· {{ presetOf(item).vendor }} {{ presetOf(item).type }}</template>
                    <template v-if="presetOf(item) && presetOf(item).user">· tuo preset</template>
                    <template v-if="item === defaultId">· predefinito</template>
                </v-list-item-subtitle>
            </v-list-item-content>
        </template>
    </v-combobox>
</template>

<script lang="ts">
import { Component, Prop, Vue } from 'vue-property-decorator'
import { AceOrcaPreset } from '@/types/ace'
import { aceOrcaIdValid, aceOrcaPresetMatches, aceOrcaPresetsFor } from '@/plugins/aceOrca'

/**
 * OrcaSlicer preset picker: search the printer's presets and the user's saved presets by name, ID, vendor
 * or type, or type the ID of any other OrcaSlicer preset (P… or U…). Emits the ID.
 */
@Component
export default class AceOrcaPresetField extends Vue {
    @Prop({ type: String, default: '' }) readonly value!: string
    @Prop({ type: Array, default: () => [] }) readonly presets!: AceOrcaPreset[]
    @Prop({ type: String, default: '' }) readonly material!: string
    @Prop({ type: String, default: '' }) readonly defaultId!: string
    @Prop({ type: String, default: 'Preset OrcaSlicer' }) readonly label!: string
    @Prop({ type: Boolean, default: false }) readonly disabled!: boolean

    typed: string | null = null

    get byId(): Record<string, AceOrcaPreset> {
        const map: Record<string, AceOrcaPreset> = {}
        for (const preset of this.presets) map[preset.id] = preset
        return map
    }

    get items(): string[] {
        return aceOrcaPresetsFor(this.presets, this.material).map((preset) => preset.id)
    }

    presetOf(id: string): AceOrcaPreset | null {
        return this.byId[id] ?? null
    }

    nameOf(id: string): string {
        return this.presetOf(id)?.name ?? ''
    }

    filter(item: string, query: string): boolean {
        const preset = this.presetOf(item)
        return preset ? aceOrcaPresetMatches(preset, query) : item.toLowerCase().includes((query ?? '').toLowerCase())
    }

    get error(): string[] {
        return aceOrcaIdValid(this.value) ? [] : ['Solo lettere, cifre e . _ + - (max 40)']
    }

    get hint(): string {
        const fallback = this.defaultId
        const fallbackName = fallback ? this.nameOf(fallback) || fallback : ''
        if (!this.value) {
            return fallback ? `Predefinito: ${fallbackName}` : 'Nessun preset OrcaSlicer: lo slicer usa quello generico'
        }
        if (this.value === fallback) return 'Preset predefinito per questo filamento'
        if (this.presetOf(this.value)?.user) return 'Uno dei tuoi preset OrcaSlicer'
        if (this.presetOf(this.value)) return fallback ? `Cambiato dal predefinito ${fallbackName}` : 'Scelto da te'
        return 'filament_id di OrcaSlicer (P… o U…): aggiungilo in "I miei preset OrcaSlicer" per vederne il nome'
    }

    onChange(value: unknown): void {
        const text = typeof value === 'string' ? value.trim() : ''
        this.$emit('input', text)
    }
}
</script>

<style scoped>
.ace-orca-selection {
    display: inline-flex;
    gap: 8px;
    align-items: baseline;
    min-width: 0;
}

.ace-orca-name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
</style>
