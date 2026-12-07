<template>
    <!-- Port of the K2-OpenHost CfsPanel filament path (.cfs-path): ACE -> splitter -> toolhead sensor -> nozzle. -->
    <section
        class="ace-path"
        aria-label="Percorso del filamento"
        :style="{ '--ace-path-color': pathColor, '--ace-path-outline': pathOutline }">
        <div class="ace-path-steps">
            <template v-for="(step, index) in steps">
                <div
                    :key="step.key"
                    class="ace-path-step"
                    :class="[
                        `ace-path-step--${step.key}`,
                        { 'ace-path-step--on': step.on, 'ace-path-step--busy': step.busy },
                    ]"
                    :title="step.hint">
                    <div class="ace-path-icon">
                        <!-- ACE unit: the four spools in their filament colours. -->
                        <svg v-if="step.key === 'ace'" class="ace-path-ace" viewBox="0 0 52 36" role="img" aria-label="ACE">
                            <rect class="ace-path-ace-body" x="1" y="5" width="50" height="30" rx="5" />
                            <rect class="ace-path-ace-lid" x="1" y="1" width="50" height="7" rx="3" />
                            <g v-for="(spool, spoolIndex) in spools" :key="spoolIndex">
                                <circle
                                    class="ace-path-ace-spool"
                                    :class="{
                                        'ace-path-ace-spool--empty': !spool.present,
                                        'ace-path-ace-spool--active': spool.active,
                                    }"
                                    :cx="8.5 + spoolIndex * 11.7"
                                    cy="21"
                                    r="4.9"
                                    :fill="spool.present ? spool.color : 'none'" />
                                <circle class="ace-path-ace-hub" :cx="8.5 + spoolIndex * 11.7" cy="21" r="1.4" />
                            </g>
                        </svg>
                        <v-icon v-else :size="step.key === 'nozzle' ? 30 : 24" :color="step.iconColor">
                            {{ step.icon }}
                        </v-icon>
                    </div>
                    <div class="ace-path-body">
                        <div class="ace-path-label">{{ step.label }}</div>
                        <div class="ace-path-value">
                            <span
                                v-if="step.color"
                                class="ace-path-dot"
                                :style="{ '--ace-slot-color': step.color, '--ace-slot-outline': step.outline }" />
                            <span class="ace-path-text">{{ step.value }}</span>
                        </div>
                        <div v-if="step.sub" class="ace-path-sub">{{ step.sub }}</div>
                    </div>
                </div>
                <div v-if="index < steps.length - 1" :key="`${step.key}-link`" class="ace-path-link">
                    <!-- PTFE tube; the filament inside reaches as far as the sensors report. -->
                    <span class="ace-path-tube" :class="{ 'ace-path-tube--full': segments[index] }">
                        <span class="ace-path-filament" />
                    </span>
                </div>
            </template>
        </div>
        <div class="ace-path-actions">
            <v-btn
                x-small
                outlined
                :disabled="!aceCanUnload"
                :loading="loadings.includes('ace_unload')"
                @click="aceUnloadCurrent">
                Scarica
            </v-btn>
        </div>
    </section>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import { mdiCallMerge, mdiPrinter3dNozzle, mdiTarget } from '@mdi/js'
import AceMixin from '@/components/mixins/ace'
import { aceColorOutline } from '@/plugins/aceHelpers'
import { AceSlot, AceUnit } from '@/types/ace'

interface PathStep {
    key: string
    label: string
    value: string
    hint: string
    on: boolean
    busy?: boolean
    icon?: string
    iconColor?: string
    sub?: string
    color?: string
    outline?: string
}

// How far the driver says the filament reaches (save_variables ace_filament_pos), as a step index.
const POSITION_REACH: Record<string, number> = { bowden: 0, splitter: 1, toolhead: 2, nozzle: 3 }

@Component
export default class AcePath extends Mixins(AceMixin) {
    get loaded(): { unit: AceUnit; slot: AceSlot } | null {
        return this.aceAllSlots.find(({ slot }) => slot.tool === this.aceCurrentTool) ?? null
    }

    /** The unit that feeds the path, or the first one. */
    get feedUnit(): AceUnit | null {
        return this.loaded?.unit ?? this.aceUnits[0] ?? null
    }

    get spools(): { present: boolean; color: string; active: boolean }[] {
        const slots = this.feedUnit ? this.aceUnitSlots(this.feedUnit) : []
        return slots.map((slot) => ({
            present: !this.aceSlotIsEmpty(slot),
            color: this.aceSlotColor(slot),
            active: slot.tool === this.aceCurrentTool,
        }))
    }

    /** Colour of the filament in the path; the tube and nozzle take it on. */
    get pathColor(): string {
        return this.loaded ? this.aceSlotColor(this.loaded.slot) : '#4caf50'
    }

    get pathOutline(): string {
        return aceColorOutline(this.pathColor)
    }

    sensorText(value: boolean | null | undefined): string {
        if (typeof value !== 'boolean') return '--'
        return value ? 'Filamento' : 'Vuoto'
    }

    get nozzleOn(): boolean {
        const position = this.aceFilamentPosition
        if (position !== 'unknown') return position === 'nozzle'
        return this.aceCurrentTool >= 0 && this.aceManager?.toolhead_sensor === true
    }

    get steps(): PathStep[] {
        const loaded = this.loaded
        const splitter = this.aceManager?.rdm_sensor
        const toolhead = this.aceManager?.toolhead_sensor
        const extruder = this.$store.state.printer.extruder
        const hotend =
            typeof extruder?.temperature === 'number'
                ? `${extruder.temperature.toFixed(0)}${
                      extruder.target ? ` / ${Number(extruder.target).toFixed(0)}` : ''
                  } °C`
                : undefined
        const many = this.aceUnits.length > 1
        const color = loaded ? this.aceSlotColor(loaded.slot) : undefined

        return [
            {
                key: 'ace',
                label: many && this.feedUnit ? `ACE ${this.feedUnit.index + 1}` : 'ACE',
                value: loaded ? `Slot ${loaded.slot.index + 1}` : '--',
                sub: loaded ? loaded.slot.material || this.aceSlotMaterial(loaded.slot) : undefined,
                hint: loaded ? `${this.aceToolLabel(loaded.slot.tool)} alimenta la testina` : 'Nessuno slot ACE alimenta la testina',
                on: !!loaded,
                busy: this.aceToolchangeActive,
                color,
                outline: color ? aceColorOutline(color) : undefined,
            },
            {
                key: 'splitter',
                label: 'Splitter',
                icon: mdiCallMerge,
                iconColor: splitter === true ? 'success' : undefined,
                value: this.sensorText(splitter),
                hint: "Sensore all'hub/splitter (RDM), dove i tubi degli slot si uniscono",
                on: splitter === true,
            },
            {
                key: 'toolhead',
                label: 'Sensore testina',
                icon: mdiTarget,
                iconColor: toolhead === true ? 'success' : undefined,
                value: this.sensorText(toolhead),
                hint: 'Sensore del filamento sulla testina',
                on: toolhead === true,
            },
            {
                key: 'nozzle',
                label: 'Ugello',
                icon: mdiPrinter3dNozzle,
                iconColor: this.nozzleOn ? this.pathColor : undefined,
                value: this.nozzleOn ? 'Caricato' : 'Scarico',
                sub: hotend,
                hint: "Filamento nell'ugello e temperatura dell'hotend",
                on: this.nozzleOn,
            },
        ]
    }

    /** Filament inside each tube (0 = ACE→splitter, 1 = splitter→toolhead sensor, 2 = sensor→nozzle). */
    get segments(): boolean[] {
        let reach = POSITION_REACH[this.aceFilamentPosition] ?? -1
        this.steps.forEach((step, index) => {
            if (step.on) reach = Math.max(reach, index)
        })
        return [0, 1, 2].map((index) => reach >= index + 1)
    }
}
</script>

<style scoped>
/* Styles from K2-OpenHost .cfs-path; the section is its own size container. */
.ace-path {
    container-type: inline-size;
    margin-top: 12px;
    padding: 10px;
    border: 1px solid rgba(128, 128, 128, 0.3);
    border-radius: 12px;
    background: rgba(128, 128, 128, 0.05);
}

.ace-path-steps {
    display: flex;
    flex-direction: column;
    align-items: stretch;
}

.ace-path-step {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
    padding: 8px 10px;
    border: 1px solid rgba(128, 128, 128, 0.3);
    border-radius: 10px;
    background: rgba(128, 128, 128, 0.08);
}

.ace-path-step--on {
    border-color: var(--v-success-base);
    box-shadow: inset 0 0 0 1px var(--v-success-base);
}

.ace-path-icon {
    display: flex;
    flex: 0 0 52px;
    align-items: center;
    justify-content: center;
    height: 36px;
    opacity: 0.7;
}

.ace-path-step--on .ace-path-icon,
.ace-path-step--ace .ace-path-icon {
    opacity: 1;
}

.ace-path-ace {
    width: 52px;
    height: 36px;
    overflow: visible;
}

/* Keep a black or white nozzle icon visible on any background. */
.ace-path-step--nozzle.ace-path-step--on .v-icon {
    filter: drop-shadow(0 0 1px var(--ace-path-outline, transparent))
        drop-shadow(0 0 1px var(--ace-path-outline, transparent));
}

.ace-path-ace-body {
    fill: rgba(128, 128, 128, 0.22);
    stroke: rgba(160, 160, 160, 0.75);
    stroke-width: 1.5;
}

.ace-path-ace-lid {
    fill: rgba(160, 160, 160, 0.45);
}

.ace-path-ace-spool {
    stroke: rgba(255, 255, 255, 0.5);
    stroke-width: 1;
}

.ace-path-ace-spool--empty {
    stroke: rgba(160, 160, 160, 0.7);
    stroke-dasharray: 2 1.5;
}

.ace-path-ace-spool--active {
    stroke: var(--v-success-base);
    stroke-width: 2.4;
}

.ace-path-ace-hub {
    fill: rgba(20, 20, 20, 0.85);
}

.ace-path-body {
    display: grid;
    flex: 1 1 auto;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    column-gap: 12px;
    min-width: 0;
}

.ace-path-label {
    grid-row: 1 / span 2;
    font-size: 0.68rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    opacity: 0.75;
}

.ace-path-value {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 6px;
    min-width: 0;
    font-size: 0.9rem;
    font-weight: 700;
}

.ace-path-text {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.ace-path-sub {
    grid-column: 2;
    overflow: hidden;
    font-size: 0.74rem;
    text-align: right;
    text-overflow: ellipsis;
    white-space: nowrap;
    opacity: 0.75;
}

.ace-path-dot {
    flex: 0 0 auto;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: var(--ace-slot-color);
    box-shadow:
        0 0 0 1px rgba(128, 128, 128, 0.6),
        0 0 0 3px var(--ace-slot-outline, transparent);
}

/* PTFE tube between two stages, with the filament inside in the real spool colour. */
.ace-path-link {
    display: flex;
    align-items: stretch;
    justify-content: flex-start;
    height: 24px;
    padding-left: 30px;
}

.ace-path-tube {
    position: relative;
    width: 12px;
    height: 100%;
    overflow: hidden;
    border-radius: 6px;
    background: linear-gradient(
        90deg,
        rgba(128, 128, 128, 0.1),
        rgba(255, 255, 255, 0.22) 45%,
        rgba(128, 128, 128, 0.1)
    );
    box-shadow: inset 0 0 0 1px rgba(160, 160, 160, 0.55);
}

.ace-path-filament {
    position: absolute;
    top: 0;
    left: 50%;
    width: 4px;
    height: 0;
    border-radius: 2px;
    background: var(--ace-path-color);
    box-shadow: 0 0 0 1px var(--ace-path-outline, transparent);
    transform: translateX(-50%);
    transition: height 0.4s ease;
}

.ace-path-tube--full .ace-path-filament {
    height: 100%;
}

.ace-path-step--busy {
    border-color: var(--v-info-base);
    animation: ace-path-pulse 1.4s ease-in-out infinite;
}

@keyframes ace-path-pulse {
    0%,
    100% {
        box-shadow: inset 0 0 0 1px var(--v-info-base);
    }
    50% {
        box-shadow:
            inset 0 0 0 1px var(--v-info-base),
            0 0 0 3px rgba(128, 128, 128, 0.25);
    }
}

@media (prefers-reduced-motion: reduce) {
    .ace-path-step--busy {
        animation: none !important;
    }
}

.ace-path-actions {
    display: flex;
    justify-content: flex-end;
    margin-top: 8px;
}

/* Wide panel: the four stages in one row, ACE on the left, nozzle on the right. */
@container (min-width: 560px) {
    .ace-path-steps {
        flex-direction: row;
        align-items: stretch;
    }

    .ace-path-step {
        flex: 1 1 0;
        flex-direction: column;
        align-items: flex-start;
        gap: 6px;
        min-height: 96px;
    }

    .ace-path-icon {
        flex-basis: auto;
        justify-content: flex-start;
        height: 42px;
    }

    .ace-path-ace {
        width: 60px;
        height: 42px;
    }

    .ace-path-body {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 2px;
        width: 100%;
    }

    .ace-path-value {
        justify-content: flex-start;
        max-width: 100%;
    }

    .ace-path-sub {
        max-width: 100%;
        text-align: left;
    }

    .ace-path-link {
        align-items: center;
        justify-content: center;
        width: 44px;
        height: auto;
        padding-left: 0;
    }

    .ace-path-tube {
        width: 100%;
        height: 12px;
        background: linear-gradient(
            180deg,
            rgba(128, 128, 128, 0.1),
            rgba(255, 255, 255, 0.22) 45%,
            rgba(128, 128, 128, 0.1)
        );
    }

    .ace-path-filament {
        top: 50%;
        left: 0;
        width: 0;
        height: 4px;
        transform: translateY(-50%);
        transition: width 0.4s ease;
    }

    .ace-path-tube--full .ace-path-filament {
        width: 100%;
        height: 4px;
    }
}
</style>
