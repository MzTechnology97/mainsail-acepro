<template>
    <div v-if="supported && (sequence.length || groups.length || showEmpty)" class="ace-runout">
        <div v-if="!sequence.length && !groups.length" class="text-caption text--secondary">
            No two ready spools share material and colour. Endless spool uses the match mode.
        </div>

        <div v-if="sequence.length && !activeGroupKey" class="ace-runout-group ace-runout-group--active">
            <div class="ace-runout-group-head">
                <span class="ace-runout-group-name">Active sequence</span>
            </div>
            <div class="ace-runout-chain">
                <template v-for="(step, index) in sequence">
                    <span
                        :key="`seq-${step.tool}`"
                        class="ace-runout-step"
                        :class="{ 'ace-runout-step--loaded': step.loaded }"
                        :title="step.title">
                        <span class="ace-runout-dot" :style="{ backgroundColor: step.color }" />
                        {{ step.label }}
                        <span v-if="step.loaded" class="ace-runout-inuse">in use</span>
                    </span>
                    <v-icon v-if="index < sequence.length - 1" :key="`seq-arrow-${step.tool}`" small>
                        {{ mdiArrowRightThin }}
                    </v-icon>
                </template>
            </div>
        </div>

        <div
            v-for="group in groups"
            :key="group.key"
            class="ace-runout-group"
            :class="{
                'ace-runout-group--active': group.key === activeGroupKey,
                'ace-runout-group--editing': group.key === editing,
            }"
            :style="{ '--ace-group-color': group.color }">
            <div class="ace-runout-group-head">
                <span class="ace-runout-dot" :style="{ backgroundColor: group.color }" />
                <span class="ace-runout-group-name">{{ group.material }}</span>
                <span v-if="group.key === activeGroupKey" class="ace-runout-inuse">active</span>
                <span class="ace-runout-group-note">
                    {{ group.steps.length }} spools · {{ group.manual ? 'your order' : 'slot order' }}
                </span>
                <v-spacer />
                <v-btn
                    v-if="group.key !== editing"
                    x-small
                    text
                    :disabled="!klipperReadyForGui"
                    title="Choose the order in which these spools are used"
                    @click="startOrder(group)">
                    <v-icon x-small left>{{ mdiSortVariant }}</v-icon>
                    Order
                </v-btn>
            </div>

            <div v-if="group.key !== editing" class="ace-runout-chain">
                <template v-for="(step, index) in group.steps">
                    <span
                        :key="`${group.key}-${step.tool}`"
                        class="ace-runout-step"
                        :class="{ 'ace-runout-step--loaded': step.loaded }"
                        :title="step.title">
                        <span class="ace-runout-dot" :style="{ backgroundColor: step.color }" />
                        {{ step.label }}
                        <span v-if="step.loaded" class="ace-runout-inuse">in use</span>
                    </span>
                    <v-icon v-if="index < group.steps.length - 1" :key="`${group.key}-arrow-${step.tool}`" small>
                        {{ mdiArrowRightThin }}
                    </v-icon>
                </template>
            </div>

            <div v-else>
                <div class="ace-runout-hint">
                    Spools are used from first to last. Move them with the arrows, then save. Saving replaces the old
                    per-spool chains.
                </div>
                <ol class="ace-runout-editor">
                    <li v-for="(tool, position) in draft" :key="`draft-${tool}`" class="ace-runout-editor-row">
                        <span class="ace-runout-editor-pos">{{ position + 1 }}</span>
                        <span class="ace-runout-dot" :style="{ backgroundColor: step(tool).color }" />
                        <span class="ace-runout-editor-text">
                            <span class="font-weight-bold">{{ step(tool).label }}</span>
                            <span class="text-caption text--secondary text-truncate">{{ step(tool).title }}</span>
                        </span>
                        <v-btn
                            icon
                            small
                            :disabled="position === 0"
                            :aria-label="`Use T${tool} earlier`"
                            @click="move(position, -1)">
                            <v-icon small>{{ mdiArrowUp }}</v-icon>
                        </v-btn>
                        <v-btn
                            icon
                            small
                            :disabled="position === draft.length - 1"
                            :aria-label="`Use T${tool} later`"
                            @click="move(position, 1)">
                            <v-icon small>{{ mdiArrowDown }}</v-icon>
                        </v-btn>
                    </li>
                </ol>
                <div class="d-flex align-center">
                    <v-btn x-small text @click="editing = null">Cancel</v-btn>
                    <v-btn
                        x-small
                        text
                        :disabled="!group.manual"
                        title="Use the slot order again"
                        @click="resetOrder(group)">
                        Automatic
                    </v-btn>
                    <v-spacer />
                    <v-btn x-small color="primary" :disabled="!klipperReadyForGui" @click="saveOrder">
                        <v-icon x-small left>{{ mdiContentSave }}</v-icon>
                        Save
                    </v-btn>
                </div>
            </div>
        </div>
    </div>
</template>

<script lang="ts">
// Port of the K2-OpenHost CfsPanel runout swap section (mainsail-k2openhost).
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { mdiArrowDown, mdiArrowRightThin, mdiArrowUp, mdiContentSave, mdiSortVariant } from '@mdi/js'
import AceMixin from '@/components/mixins/ace'
import { aceSlotColor, aceSlotMaterial } from '@/plugins/aceHelpers'

interface RunoutStep {
    tool: number
    label: string
    title: string
    color: string
    loaded: boolean
}

interface RunoutGroupView {
    key: string
    material: string
    color: string
    manual: boolean
    steps: RunoutStep[]
}

@Component
export default class AceRunoutGroups extends Mixins(AceMixin) {
    /** Say so when there is no group (the ACE page); the dashboard panel stays quiet. */
    @Prop({ type: Boolean, default: false }) readonly showEmpty!: boolean

    mdiArrowDown = mdiArrowDown
    mdiArrowRightThin = mdiArrowRightThin
    mdiArrowUp = mdiArrowUp
    mdiContentSave = mdiContentSave
    mdiSortVariant = mdiSortVariant

    editing: string | null = null
    draft: number[] = []

    /** Endless spool on and a driver that publishes the runout order. */
    get supported(): boolean {
        return this.aceManager?.endless_spool_enabled === true && Array.isArray(this.aceManager?.runout_order)
    }

    get runoutOrder(): number[] {
        return this.aceManager?.runout_order ?? []
    }

    get sequence(): RunoutStep[] {
        const sequence = this.aceManager?.runout?.sequence
        return Array.isArray(sequence) ? sequence.map((tool) => this.step(tool)) : []
    }

    get groups(): RunoutGroupView[] {
        return this.aceRunoutGroups.map((group) => ({
            key: `${group.material}-${group.color}`,
            material: group.material,
            color: group.color,
            manual: group.strategy === 'manual_order',
            steps: group.slots.map((tool) => this.step(tool)),
        }))
    }

    /** The group the active runout sequence runs through, if any. */
    get activeGroupKey(): string | null {
        const tools = this.sequence.map((s) => s.tool)
        if (!tools.length) return null
        const group = this.groups.find((g) => tools.every((tool) => g.steps.some((s) => s.tool === tool)))
        return group?.key ?? null
    }

    step(tool: number): RunoutStep {
        const entry = this.aceAllSlots.find(({ slot }) => slot.tool === tool)
        const many = this.aceUnits.length > 1
        const where = entry && many ? ` (ACE ${entry.unit.index + 1})` : ''
        return {
            tool,
            label: `T${tool}`,
            title: entry ? `${aceSlotMaterial(entry.slot)}${where}` : '',
            color: entry ? aceSlotColor(entry.slot) : '#888888',
            loaded: tool === this.aceCurrentTool,
        }
    }

    startOrder(group: RunoutGroupView): void {
        this.draft = group.steps.map((s) => s.tool)
        this.editing = group.key
    }

    move(position: number, delta: number): void {
        const target = position + delta
        if (target < 0 || target >= this.draft.length) return
        const next = this.draft.slice()
        ;[next[position], next[target]] = [next[target], next[position]]
        this.draft = next
    }

    sendOrder(order: number[]): void {
        this.aceSend(`ACE_SET_RUNOUT_ORDER ORDER=${order.length ? order.join(',') : 'AUTO'}`, 'ace_runout_order')
        this.editing = null
    }

    /** The group's new order first; the other groups keep their place in the stored order. */
    saveOrder(): void {
        const draft = this.draft.slice()
        this.sendOrder([...draft, ...this.runoutOrder.filter((tool) => !draft.includes(tool))])
    }

    resetOrder(group: RunoutGroupView): void {
        const members = group.steps.map((s) => s.tool)
        this.sendOrder(this.runoutOrder.filter((tool) => !members.includes(tool)))
    }
}
</script>

<style scoped>
.ace-runout-group {
    padding: 8px 10px;
    border: 1px solid rgba(128, 128, 128, 0.28);
    border-left: 4px solid var(--ace-group-color, var(--v-primary-base));
    border-radius: 8px;
    background: rgba(128, 128, 128, 0.07);
}

.ace-runout-group + .ace-runout-group {
    margin-top: 8px;
}

.ace-runout-group--active,
.ace-runout-group--editing {
    border-top-color: var(--v-primary-base);
    border-right-color: var(--v-primary-base);
    border-bottom-color: var(--v-primary-base);
}

.ace-runout-group-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 8px;
    margin-bottom: 6px;
}

.ace-runout-group-name {
    font-size: 0.86rem;
    font-weight: 700;
}

.ace-runout-group-note,
.ace-runout-hint {
    font-size: 0.74rem;
    opacity: 0.75;
}

.ace-runout-hint {
    margin-bottom: 6px;
}

.ace-runout-chain {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 2px;
}

.ace-runout-step {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 3px 10px;
    border: 1px solid rgba(128, 128, 128, 0.45);
    border-radius: 15px;
    background: rgba(128, 128, 128, 0.12);
    font-size: 0.82rem;
    font-weight: 700;
    white-space: nowrap;
}

.ace-runout-step--loaded {
    border-color: var(--v-primary-base);
    box-shadow: inset 0 0 0 1px var(--v-primary-base);
}

.ace-runout-dot {
    display: inline-block;
    flex: 0 0 auto;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    box-shadow: 0 0 0 1px rgba(128, 128, 128, 0.6);
}

.ace-runout-inuse {
    padding: 0 6px;
    border-radius: 8px;
    background: var(--v-primary-base);
    color: #fff;
    font-size: 0.66rem;
    line-height: 16px;
}

.ace-runout-editor {
    display: grid;
    gap: 6px;
    margin: 0 0 8px;
    padding: 0;
    list-style: none;
}

.ace-runout-editor-row {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    padding: 4px 4px 4px 8px;
    border: 1px solid rgba(128, 128, 128, 0.35);
    border-radius: 10px;
    background: rgba(128, 128, 128, 0.08);
}

.ace-runout-editor-pos {
    display: inline-flex;
    flex: 0 0 22px;
    align-items: center;
    justify-content: center;
    height: 22px;
    border-radius: 50%;
    background: var(--v-primary-base);
    color: #fff;
    font-size: 0.74rem;
    font-weight: 800;
}

.ace-runout-editor-text {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-width: 0;
}
</style>
