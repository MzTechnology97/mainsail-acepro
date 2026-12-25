<template>
    <div class="d-flex align-center flex-wrap ace-dryer">
        <v-icon class="mr-2" :color="iconColor">{{ mdiFan }}</v-icon>
        <span v-if="!compact" class="text-subtitle-1 font-weight-medium mr-2">Essiccatore</span>
        <v-chip small label :color="chipColor" :class="{ 'ace-pulse': drying }" class="mr-2 my-1">
            {{ chipText }}
        </v-chip>
        <v-spacer />

        <template v-if="!drying">
            <v-menu offset-y left>
                <template #activator="{ on, attrs }">
                    <v-btn
                        small
                        outlined
                        color="primary"
                        class="mr-1 my-1"
                        :disabled="!canUse"
                        v-bind="attrs"
                        v-on="on">
                        Preset
                        <v-icon x-small right>{{ mdiChevronDown }}</v-icon>
                    </v-btn>
                </template>
                <v-list dense>
                    <v-list-item
                        v-for="preset in presets"
                        :key="preset.id"
                        :disabled="preset.temp > maxTemp"
                        @click="applyPreset(preset)">
                        <v-list-item-title>
                            {{ preset.label }}
                            <span class="text-body-2 ml-1">
                                {{ preset.temp }}°C · {{ formatMinutes(preset.minutes) }}
                            </span>
                            <v-chip
                                v-if="suggested && suggested.id === preset.id"
                                x-small
                                label
                                color="primary"
                                class="ml-1">
                                per questa unità
                            </v-chip>
                        </v-list-item-title>
                    </v-list-item>
                </v-list>
            </v-menu>
            <v-select
                v-model="dryTemp"
                :items="tempOptions"
                suffix="°C"
                aria-label="Temperatura di essiccazione"
                dense
                outlined
                hide-details
                class="ace-compact-select mr-1 my-1" />
            <v-select
                v-model="dryDuration"
                :items="durationOptions"
                aria-label="Durata essiccazione"
                dense
                outlined
                hide-details
                class="ace-compact-select mr-1 my-1" />
        </template>

        <v-btn
            small
            class="my-1"
            :color="drying ? 'error' : 'primary'"
            :disabled="!canUse"
            :loading="loadings.includes(loadingName)"
            @click="toggle">
            {{ drying ? 'Ferma' : 'Essicca' }}
        </v-btn>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { mdiChevronDown, mdiFan } from '@mdi/js'
import AceMixin from '@/components/mixins/ace'
import { AceDryerStatus, AceDryPreset, AceUnit } from '@/types/ace'
import {
    ACE_DRY_PRESETS,
    AceDryerState,
    aceDryerRemainSeconds,
    aceDryerState,
    aceFormatDuration,
    aceFormatMinutes,
    aceGentlestPreset,
} from '@/plugins/aceHelpers'

const DEFAULT_MAX_DRYER_TEMP = 65

@Component
export default class AceDryer extends Mixins(AceMixin) {
    @Prop({ type: Object, required: true }) readonly unit!: AceUnit
    @Prop({ type: Boolean, default: false }) readonly compact!: boolean

    mdiChevronDown = mdiChevronDown
    mdiFan = mdiFan

    dryTemp = 50
    dryDuration = 240

    readonly presets = ACE_DRY_PRESETS
    readonly formatMinutes = aceFormatMinutes
    readonly durationOptions = [30, 60, 120, 180, 240, 360, 480, 720].map((value) => ({
        value,
        text: aceFormatMinutes(value),
    }))

    get dryer(): AceDryerStatus {
        return this.aceUnitDryer(this.unit)
    }

    get state(): AceDryerState {
        return aceDryerState(this.dryer)
    }

    get drying(): boolean {
        return this.state === 'drying'
    }

    get maxTemp(): number {
        return Number(this.unit.state.max_dryer_temperature) || DEFAULT_MAX_DRYER_TEMP
    }

    get tempOptions(): number[] {
        return [35, 40, 45, 50, 55, 60, 65, 70].filter((t) => t <= this.maxTemp)
    }

    get canUse(): boolean {
        return this.klipperReadyForGui && this.aceUnitConnected(this.unit)
    }

    get loadingName(): string {
        return `ace_dry_${this.unit.index}`
    }

    get suggested(): AceDryPreset | null {
        const materials = this.aceUnitSlots(this.unit)
            .filter((slot) => !this.aceSlotIsEmpty(slot))
            .map((slot) => slot.material)
        return aceGentlestPreset(materials)
    }

    get iconColor(): string | undefined {
        if (this.state === 'error') return 'error'
        return this.drying ? 'orange' : undefined
    }

    get chipColor(): string | undefined {
        if (this.state === 'error') return 'error'
        return this.drying ? 'orange' : undefined
    }

    get chipText(): string {
        if (this.state === 'error') return `Errore: ${this.dryer.status}`
        if (!this.drying) return 'Inattivo'
        const remaining = aceFormatDuration(aceDryerRemainSeconds(this.dryer, this.unit.index))
        const temp = this.unit.state.temp ? `${this.unit.state.temp}/` : ''
        return `${temp}${this.dryer.target_temp ?? '?'}°C · ${remaining} rimanenti`
    }

    created(): void {
        if (this.suggested) this.applyPreset(this.suggested)
    }

    applyPreset(preset: AceDryPreset): void {
        this.dryTemp = Math.min(preset.temp, this.maxTemp)
        this.dryDuration = preset.minutes
    }

    toggle(): void {
        const instance = this.unit.index
        if (this.drying) {
            this.aceConfirm(
                'Ferma essiccatore',
                "Fermare l'essiccazione? Spegne il riscaldatore e le ventole dell'ACE.",
                `ACE_STOP_DRYING INSTANCE=${instance}`
            )
            return
        }

        this.aceSend(
            `ACE_START_DRYING INSTANCE=${instance} TEMP=${this.dryTemp} DURATION=${this.dryDuration}`,
            this.loadingName
        )
    }
}
</script>

<style scoped>
.ace-compact-select {
    max-width: 124px;
}

.ace-pulse {
    animation: ace-pulse 2s infinite ease-in-out;
}

@keyframes ace-pulse {
    0%,
    100% {
        opacity: 1;
    }
    50% {
        opacity: 0.8;
    }
}
</style>
