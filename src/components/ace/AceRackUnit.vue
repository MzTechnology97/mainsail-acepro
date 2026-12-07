<template>
    <div class="ace-rack rounded pa-3 mb-3" :class="$vuetify.theme.dark ? 'grey darken-4' : 'grey lighten-4'">
        <div class="d-flex align-center mb-1">
            <span v-if="aceUnits.length > 1" class="text-h6 mr-2">ACE {{ unit.index + 1 }}</span>
            <v-chip small label :color="aceConnectionColor(unit)">
                {{ aceStateLabel(unit.state.connection_state) || 'nessun dato' }}
            </v-chip>
            <v-spacer />
            <span class="text-body-1">
                <v-icon small>{{ mdiThermometer }}</v-icon>
                {{ unit.state.temp ? `${unit.state.temp}°C` : '--°C' }}
            </span>
        </div>

        <svg :viewBox="`0 0 360 ${rows * 58 + 16}`" class="ace-rack__svg">
            <!-- common feed tube on the right -->
            <path :d="`M326 ${rows * 58 + 8} V12 H344`" fill="none" class="ace-rack__tube" />

            <g
                v-for="slot in slots"
                :key="slot.index"
                class="ace-rack__row"
                :class="{ 'ace-rack__row--active': slot.tool === aceCurrentTool }"
                role="button"
                tabindex="0"
                @click="aceOpenSlot(unit.index, slot.index)"
                @keydown.enter="aceOpenSlot(unit.index, slot.index)">
                <title>{{ tooltip(slot) }}</title>
                <rect x="4" :y="8 + slot.index * 58" width="344" height="52" rx="10" class="ace-rack__tray" />
                <text x="14" :y="40 + slot.index * 58" class="ace-rack__tool">{{ aceToolLabel(slot.tool) }}</text>

                <!-- filament from the spool to the common tube -->
                <path
                    :d="`M92 ${34 + slot.index * 58} H326`"
                    fill="none"
                    :stroke="aceSlotIsEmpty(slot) ? 'transparent' : aceSlotColor(slot)"
                    :stroke-width="slot.tool === aceCurrentTool ? 4 : 3"
                    stroke-linecap="round" />

                <circle
                    cx="66"
                    :cy="34 + slot.index * 58"
                    r="22"
                    :fill="aceSlotIsEmpty(slot) ? 'transparent' : aceSlotColor(slot)"
                    :stroke="aceSlotIsEmpty(slot) ? '#888' : 'rgba(0,0,0,0.4)'"
                    stroke-width="2"
                    :stroke-dasharray="aceSlotIsEmpty(slot) ? '4 3' : undefined"
                    :class="{ 'ace-rack__spin': unit.state.feed_assist_slot === slot.index }"
                    :style="{ transformOrigin: `66px ${34 + slot.index * 58}px` }" />
                <circle cx="66" :cy="34 + slot.index * 58" r="10" class="ace-rack__hub" />
                <circle cx="66" :cy="34 + slot.index * 58" r="3.5" fill="rgba(0,0,0,0.6)" />

                <text x="104" :y="28 + slot.index * 58" class="ace-rack__material">
                    {{ aceSlotIsEmpty(slot) ? 'Vuoto' : aceSlotMaterial(slot) }}
                </text>
                <text x="104" :y="52 + slot.index * 58" class="ace-rack__small">{{ caption(slot) }}</text>
            </g>
        </svg>

        <ace-dryer :unit="unit" class="mt-1" />
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { mdiThermometer } from '@mdi/js'
import AceMixin from '@/components/mixins/ace'
import { aceStateLabel } from '@/components/ace/aceLabels'
import AceDryer from '@/components/ace/AceDryer.vue'
import { ACE_SLOTS_PER_UNIT } from '@/plugins/aceHelpers'
import { AceSlot, AceUnit } from '@/types/ace'

@Component({ components: { AceDryer } })
export default class AceRackUnit extends Mixins(AceMixin) {
    @Prop({ type: Object, required: true }) readonly unit!: AceUnit

    mdiThermometer = mdiThermometer
    readonly aceStateLabel = aceStateLabel
    readonly rows = ACE_SLOTS_PER_UNIT

    get slots(): AceSlot[] {
        return this.aceUnitSlots(this.unit)
    }

    caption(slot: AceSlot): string {
        if (slot.tool === this.aceCurrentTool) return 'caricato'
        if (this.aceSlotIsEmpty(slot)) return '--'
        const rfid = this.aceRfidUnknown(slot) ? 'tag RFID sconosciuto' : ''
        return [slot.temp ? `${slot.temp}°C` : '', aceStateLabel(slot.status), rfid].filter(Boolean).join(' · ')
    }

    tooltip(slot: AceSlot): string {
        const what = this.aceSlotIsEmpty(slot) ? 'vuoto' : this.aceSlotMaterial(slot)
        return `${this.aceToolLabel(slot.tool)} · ${what} — clicca per modificare o spostare`
    }
}
</script>

<style scoped>
.ace-rack__svg {
    width: 100%;
    max-width: 520px;
    display: block;
    margin: 0 auto;
}

.ace-rack__tray {
    fill: rgba(128, 128, 128, 0.12);
    stroke: rgba(128, 128, 128, 0.35);
    stroke-width: 1.5;
}

.ace-rack__row {
    cursor: pointer;
    outline: none;
}

.ace-rack__row:hover .ace-rack__tray,
.ace-rack__row:focus-visible .ace-rack__tray {
    fill: rgba(128, 128, 128, 0.22);
}

.ace-rack__row--active .ace-rack__tray {
    stroke: var(--v-primary-base);
    stroke-width: 2.5;
}

.ace-rack__tube {
    stroke: rgba(128, 128, 128, 0.7);
    stroke-width: 4;
    stroke-linecap: round;
}

.ace-rack__tool {
    font-size: 13px;
    font-weight: bold;
    fill: currentColor;
}

.ace-rack__material {
    font-size: 15px;
    font-weight: bold;
    fill: currentColor;
}

.ace-rack__small {
    font-size: 12px;
    fill: currentColor;
}

.ace-rack__hub {
    fill: rgba(128, 128, 128, 0.5);
}

.ace-rack__spin {
    animation: ace-rack-spin 3s linear infinite;
}

@keyframes ace-rack-spin {
    to {
        transform: rotate(-360deg);
    }
}
</style>
