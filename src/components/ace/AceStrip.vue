<template>
    <div class="ace-strip">
        <div class="d-flex flex-wrap align-end">
            <div v-for="unit in aceUnits" :key="unit.index" class="d-flex align-end mr-3 mb-1">
                <span v-if="aceUnits.length > 1" class="text-body-2 font-weight-bold mr-1 ace-strip__label">
                    ACE {{ unit.index + 1 }}
                </span>
                <div
                    v-for="slot in aceUnitSlots(unit)"
                    :key="slot.index"
                    class="ace-strip__slot text-center"
                    :class="{
                        'ace-strip__slot--active': slot.tool === aceCurrentTool,
                        'ace-strip__slot--selected': isSelected(unit.index, slot.index),
                    }"
                    role="button"
                    tabindex="0"
                    :title="tooltip(slot)"
                    @click="select(unit.index, slot.index)"
                    @keydown.enter="select(unit.index, slot.index)">
                    <div
                        class="ace-strip__dot"
                        :class="{ 'ace-strip__dot--empty': aceSlotIsEmpty(slot) }"
                        :style="dotStyle(slot)" />
                    <div class="text-body-2 ace-strip__tool">{{ aceToolLabel(slot.tool) }}</div>
                </div>
            </div>
        </div>

        <v-expand-transition>
            <div
                v-if="selectedEntry"
                class="rounded pa-2 mt-2"
                :class="$vuetify.theme.dark ? 'grey darken-4' : 'grey lighten-4'">
                <div class="d-flex align-center flex-wrap">
                    <div
                        class="ace-strip__dot ace-strip__dot--small mr-2"
                        :class="{ 'ace-strip__dot--empty': selectedEmpty }"
                        :style="dotStyle(selectedEntry.slot)" />
                    <div>
                        <div class="text-body-2 font-weight-bold">{{ selectedTitle }}</div>
                        <div class="text-body-2">{{ details }}</div>
                    </div>
                    <v-spacer />
                    <v-btn
                        v-if="selectedEntry.slot.tool !== aceCurrentTool"
                        x-small
                        color="primary"
                        class="mr-1"
                        :disabled="!aceCanMove || selectedEmpty"
                        @click="aceSend(`T${selectedEntry.slot.tool}`, `ace_load_${selectedEntry.slot.tool}`)">
                        Carica
                    </v-btn>
                    <v-btn
                        v-else
                        x-small
                        color="warning"
                        class="mr-1"
                        :disabled="!aceCanMove"
                        @click="aceSend('ACE_CHANGE_TOOL TOOL=-1', 'ace_unload')">
                        Scarica
                    </v-btn>
                    <v-btn small outlined @click="aceOpenSlot(selectedEntry.unit.index, selectedEntry.slot.index)">
                        Modifica
                    </v-btn>
                </div>
            </div>
        </v-expand-transition>

        <div class="mt-2">
            <v-btn small text @click="showDryers = !showDryers">
                <v-icon x-small left>{{ mdiFan }}</v-icon>
                Essiccatori
                <v-icon x-small right>{{ showDryers ? mdiChevronUp : mdiChevronDown }}</v-icon>
                <v-chip v-if="dryingCount > 0" x-small label color="orange" class="ml-1">
                    {{ dryingCount }} in essiccazione
                </v-chip>
            </v-btn>
            <v-expand-transition>
                <div v-if="showDryers">
                    <div v-for="unit in aceUnits" :key="unit.index" class="d-flex align-center mt-1">
                        <span v-if="aceUnits.length > 1" class="text-body-2 font-weight-bold mr-2">
                            ACE {{ unit.index + 1 }}
                        </span>
                        <ace-dryer :unit="unit" compact class="flex-grow-1" />
                    </div>
                </div>
            </v-expand-transition>
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import { mdiChevronDown, mdiChevronUp, mdiFan } from '@mdi/js'
import AceMixin from '@/components/mixins/ace'
import { aceStateLabel } from '@/components/ace/aceLabels'
import AceDryer from '@/components/ace/AceDryer.vue'
import { aceDryerState } from '@/plugins/aceHelpers'
import { AceSlot, AceUnit } from '@/types/ace'

@Component({ components: { AceDryer } })
export default class AceStrip extends Mixins(AceMixin) {
    mdiChevronDown = mdiChevronDown
    mdiChevronUp = mdiChevronUp
    mdiFan = mdiFan

    selected: { unit: number; slot: number } | null = null
    showDryers = false

    get selectedEntry(): { unit: AceUnit; slot: AceSlot } | null {
        const sel = this.selected
        if (!sel) return null
        return this.aceAllSlots.find((e) => e.unit.index === sel.unit && e.slot.index === sel.slot) ?? null
    }

    get selectedEmpty(): boolean {
        return this.selectedEntry !== null && this.aceSlotIsEmpty(this.selectedEntry.slot)
    }

    get selectedTitle(): string {
        const slot = this.selectedEntry?.slot
        if (!slot) return ''
        const temp = !this.selectedEmpty && slot.temp ? ` · ${slot.temp}°C` : ''
        return `${this.aceToolLabel(slot.tool)} · ${this.selectedEmpty ? 'Vuoto' : this.aceSlotMaterial(slot)}${temp}`
    }

    get dryingCount(): number {
        return this.aceUnits.filter((unit) => aceDryerState(this.aceUnitDryer(unit)) === 'drying').length
    }

    get details(): string {
        const slot = this.selectedEntry?.slot
        if (!slot) return ''
        return [
            aceStateLabel(slot.status),
            slot.brand,
            slot.custom_name && slot.custom_name !== slot.material ? slot.custom_name : undefined,
            this.aceSlotIsRfid(slot) ? 'RFID' : undefined,
        ]
            .filter(Boolean)
            .join(' · ')
    }

    dotStyle(slot: AceSlot): Record<string, string> | undefined {
        return this.aceSlotIsEmpty(slot) ? undefined : { backgroundColor: this.aceSlotColor(slot) }
    }

    isSelected(unit: number, slot: number): boolean {
        return this.selected?.unit === unit && this.selected?.slot === slot
    }

    select(unit: number, slot: number): void {
        this.selected = this.isSelected(unit, slot) ? null : { unit, slot }
    }

    tooltip(slot: AceSlot): string {
        if (this.aceSlotIsEmpty(slot)) return `${this.aceToolLabel(slot.tool)} · vuoto`
        return `${this.aceToolLabel(slot.tool)} · ${this.aceSlotMaterial(slot)}${slot.temp ? ` · ${slot.temp}°C` : ''}`
    }
}
</script>

<style scoped>
.ace-strip__slot {
    cursor: pointer;
    padding: 2px 4px;
    margin-right: 2px;
    border-radius: 6px;
    border: 2px solid transparent;
    transition: background-color 0.15s;
}

.ace-strip__slot:hover,
.ace-strip__slot:focus-visible {
    background-color: rgba(128, 128, 128, 0.15);
    outline: none;
}

.ace-strip__slot--active {
    border-color: var(--v-primary-base);
}

.ace-strip__slot--selected {
    background-color: rgba(128, 128, 128, 0.2);
}

.ace-strip__dot {
    width: 40px;
    height: 40px;
    margin: 0 auto;
    border-radius: 50%;
    border: 1px solid rgba(128, 128, 128, 0.7);
    box-shadow: inset 0 0 0 9px rgba(0, 0, 0, 0.12);
}

.ace-strip__dot--small {
    width: 22px;
    height: 22px;
}

.ace-strip__dot--empty {
    border-style: dashed;
    background: transparent;
    box-shadow: none;
}

.ace-strip__tool {
    line-height: 1.1;
}

.ace-strip__label {
    padding-bottom: 14px;
}
</style>
