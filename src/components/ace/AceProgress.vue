<template>
    <v-alert v-if="aceToolchangeActive" dense text color="primary" class="mb-3">
        <div class="d-flex align-center flex-wrap">
            <v-icon small left color="primary">{{ mdiSwapHorizontal }}</v-icon>
            <span class="font-weight-bold mr-2">Cambio tool</span>
            <v-chip small label class="mr-2">{{ fromLabel }}</v-chip>
            <v-icon small>{{ mdiChevronRight }}</v-icon>
            <v-chip small label color="primary" class="ml-2">{{ toLabel }}</v-chip>
            <v-spacer />
            <span class="text-body-2">{{ stageLabel }}</span>
        </div>

        <div class="d-flex mt-2">
            <div
                v-for="(step, index) in steps"
                :key="step.id"
                class="ace-step flex-grow-1 text-center"
                :class="{ 'ace-step--done': index < stageIndex, 'ace-step--now': index === stageIndex }">
                <div class="ace-step__bar" />
                <div class="text-body-2">{{ step.label }}</div>
            </div>
        </div>
        <div class="mt-2">
            <div
                v-for="(step, index) in steps"
                :key="`check-${step.id}`"
                class="d-flex align-center text-body-2 ace-check"
                :class="{ 'ace-check--done': index < stageIndex, 'ace-check--now': index === stageIndex }">
                <span class="ace-check__dot" />
                {{ step.long }}
            </div>
        </div>
    </v-alert>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import { mdiChevronRight, mdiSwapHorizontal } from '@mdi/js'
import AceMixin from '@/components/mixins/ace'

interface AceStep {
    id: string
    label: string
    long: string
}

@Component
export default class AceProgress extends Mixins(AceMixin) {
    mdiChevronRight = mdiChevronRight
    mdiSwapHorizontal = mdiSwapHorizontal

    get target(): number {
        const value = this.aceManager?.target_index
        return typeof value === 'number' ? value : -1
    }

    // The driver reports the steps of the running job (toolchange_steps) and the running one (toolchange_phase).
    get steps(): AceStep[] {
        const reported = this.aceManager?.toolchange_steps
        const ids = Array.isArray(reported) && reported.length ? reported : ['heat', 'cut', 'retract']
        const from = this.aceCurrentTool >= 0 ? this.aceToolLabel(this.aceCurrentTool) : 'filamento'
        const to = this.target >= 0 ? this.aceToolLabel(this.target) : 'filamento'
        const names: Record<string, [string, string]> = {
            heat: ['Riscalda', "Riscaldamento dell'ugello"],
            cut: ['Taglio', 'Taglio del filamento'],
            retract: ['Ritrai', `Ritrazione di ${from} nell'ACE`],
            load: ['Carica', `Caricamento di ${to}`],
            purge: ['Spurgo', 'Spurgo del nuovo filamento'],
            wipe: ['Pulizia', "Pulizia dell'ugello"],
        }

        return ids.map((id) => ({ id, label: names[id]?.[0] ?? id, long: names[id]?.[1] ?? id }))
    }

    get fromLabel(): string {
        return this.aceCurrentTool >= 0 ? this.aceToolLabel(this.aceCurrentTool) : 'vuoto'
    }

    get toLabel(): string {
        return this.target >= 0 ? this.aceToolLabel(this.target) : 'scarica'
    }

    get stageIndex(): number {
        const index = this.steps.findIndex((step) => step.id === this.aceManager?.toolchange_phase)
        return index < 0 ? 0 : index
    }

    get stageLabel(): string {
        const step = this.steps[this.stageIndex]
        return step ? `${step.long}…` : ''
    }
}
</script>

<style scoped>
.ace-step {
    padding: 0 2px;
    opacity: 0.9;
}

.ace-step__bar {
    height: 4px;
    border-radius: 2px;
    background: rgba(128, 128, 128, 0.4);
    margin-bottom: 2px;
}

.ace-step--done .ace-step__bar {
    background: var(--v-primary-base);
}

.ace-step--now {
    opacity: 1;
    font-weight: bold;
}

.ace-step--now .ace-step__bar {
    background: var(--v-primary-base);
    animation: ace-step-pulse 1.2s infinite ease-in-out;
}

.ace-check {
    opacity: 0.55;
    margin-bottom: 3px;
}

.ace-check__dot {
    display: inline-block;
    flex: none;
    width: 14px;
    height: 14px;
    box-sizing: border-box;
    margin-right: 8px;
    border-radius: 50%;
    border: 2px solid rgba(128, 128, 128, 0.6);
}

.ace-check--done,
.ace-check--now {
    opacity: 1;
}

.ace-check--done .ace-check__dot {
    background: var(--v-primary-base);
    border-color: var(--v-primary-base);
}

.ace-check--now {
    font-weight: bold;
}

.ace-check--now .ace-check__dot {
    border-color: var(--v-primary-base);
    animation: ace-step-pulse 1.2s infinite ease-in-out;
}

@keyframes ace-step-pulse {
    0%,
    100% {
        opacity: 1;
    }
    50% {
        opacity: 0.35;
    }
}
</style>
