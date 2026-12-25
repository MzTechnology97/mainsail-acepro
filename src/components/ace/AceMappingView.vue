<template>
    <div class="ace-map">
        <svg :viewBox="`0 0 560 ${height}`" class="ace-map__svg">
            <text x="20" y="16" class="ace-map__head">Nel file</text>
            <text x="540" y="16" text-anchor="end" class="ace-map__head">Sull'ACE</text>

            <!-- links first so the nodes sit on top -->
            <path
                v-for="row in rows"
                :key="`link-${row.tool}`"
                :d="curve(row)"
                fill="none"
                :stroke="row.color || '#888'"
                stroke-width="4"
                stroke-linecap="round"
                :stroke-dasharray="warned[row.tool] ? '2 7' : undefined"
                :opacity="selected === row.tool ? 1 : 0.85" />

            <g
                v-for="(row, index) in rows"
                :key="`src-${row.tool}`"
                class="ace-map__node"
                :class="{ 'ace-map__node--selected': selected === row.tool }"
                role="button"
                tabindex="0"
                @click="toggle(row.tool)"
                @keydown.enter="toggle(row.tool)">
                <rect x="8" :y="rowY(index) - 18" width="212" height="36" rx="8" class="ace-map__box" />
                <circle cx="30" :cy="rowY(index)" r="10" :fill="row.color || '#888'" stroke="rgba(128,128,128,0.8)" />
                <text x="48" :y="rowY(index) - 2" class="ace-map__label">
                    T{{ row.tool }} · {{ row.type || 'Filamento' }}
                </text>
                <text x="48" :y="rowY(index) + 12" class="ace-map__small">{{ row.name || row.color }}</text>
            </g>

            <g
                v-for="(slot, index) in slots"
                :key="`dst-${slot.tool}`"
                class="ace-map__node"
                :class="{
                    'ace-map__node--disabled': slot.disabled,
                    'ace-map__node--pickable': selected !== null && !slot.disabled,
                }"
                role="button"
                tabindex="0"
                @click="pick(slot)"
                @keydown.enter="pick(slot)">
                <rect x="300" :y="slotY(index) - 14" width="252" height="28" rx="7" class="ace-map__box" />
                <circle
                    cx="540"
                    :cy="slotY(index)"
                    r="8"
                    :fill="slot.disabled ? 'transparent' : slot.color"
                    :stroke="slot.disabled ? '#888' : 'rgba(128,128,128,0.8)'"
                    :stroke-dasharray="slot.disabled ? '3 2' : undefined" />
                <text x="310" :y="slotY(index) + 4" class="ace-map__label">{{ slot.text }}</text>
            </g>
        </svg>
        <div class="text-body-2">
            Clicca un filamento, poi la bobina che deve stamparlo. Le linee tratteggiate richiedono attenzione.
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Prop, Vue } from 'vue-property-decorator'
import { AceSlotTarget, AceSourceRow, AceToolMapping } from '@/types/ace'

const ROW_PITCH = 46
const SLOT_PITCH = 34
const HEADER = 36

@Component
export default class AceMappingView extends Vue {
    @Prop({ type: Array, required: true }) readonly rows!: AceSourceRow[]
    @Prop({ type: Array, required: true }) readonly slots!: AceSlotTarget[]
    @Prop({ type: Object, required: true }) readonly mapping!: AceToolMapping
    @Prop({ type: Object, default: () => ({}) }) readonly warned!: Record<number, boolean>

    selected: number | null = null

    get height(): number {
        return Math.max(this.rows.length * ROW_PITCH, this.slots.length * SLOT_PITCH) + HEADER
    }

    rowY(index: number): number {
        const span = Math.max(this.rows.length * ROW_PITCH, 1)
        const offset = (this.height - HEADER - span) / 2
        return 40 + offset + index * ROW_PITCH
    }

    slotY(index: number): number {
        return 40 + index * SLOT_PITCH
    }

    curve(row: AceSourceRow): string {
        const from = this.rows.findIndex((item) => item.tool === row.tool)
        const to = this.slots.findIndex((item) => item.tool === this.mapping[row.tool])
        if (from < 0 || to < 0) return ''

        const y1 = this.rowY(from)
        const y2 = this.slotY(to)
        return `M220 ${y1} C 260 ${y1}, 260 ${y2}, 300 ${y2}`
    }

    toggle(tool: number): void {
        this.selected = this.selected === tool ? null : tool
    }

    pick(slot: AceSlotTarget): void {
        if (this.selected === null || slot.disabled) return
        this.$emit('change', this.selected, slot.tool)
        this.selected = null
    }
}
</script>

<style scoped>
.ace-map__svg {
    width: 100%;
    display: block;
}

.ace-map__head {
    font-size: 12px;
    fill: currentColor;
    text-transform: uppercase;
}

.ace-map__box {
    fill: rgba(128, 128, 128, 0.12);
    stroke: rgba(128, 128, 128, 0.35);
}

.ace-map__node {
    cursor: pointer;
    outline: none;
}

.ace-map__node:hover .ace-map__box {
    fill: rgba(128, 128, 128, 0.22);
}

.ace-map__node--selected .ace-map__box {
    stroke: var(--v-primary-base);
    stroke-width: 2.5;
}

.ace-map__node--pickable .ace-map__box {
    stroke: var(--v-primary-base);
    stroke-dasharray: 4 3;
}

.ace-map__node--disabled {
    cursor: default;
}

.ace-map__label {
    font-size: 12px;
    font-weight: bold;
    fill: currentColor;
}

.ace-map__small {
    font-size: 11px;
    fill: currentColor;
}
</style>
