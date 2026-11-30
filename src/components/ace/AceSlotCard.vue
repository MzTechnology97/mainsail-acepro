<template>
    <div
        class="ace-slot rounded text-center py-1"
        :class="{ 'ace-slot--active': active, 'ace-slot--empty': empty }"
        role="button"
        tabindex="0"
        :title="tooltip"
        @click="open"
        @keydown.enter="open">
        <div class="text-subtitle-1 font-weight-bold">T{{ slotState.tool }}</div>
        <div class="text-body-2 font-weight-bold ace-slot__status" :class="statusClass">{{ statusLabel }}</div>

        <svg viewBox="0 0 64 64" class="ace-spool" :class="{ 'ace-spool--feeding': feeding }" aria-hidden="true">
            <circle
                cx="32"
                cy="32"
                r="29"
                :fill="empty ? 'transparent' : color"
                :stroke="empty ? '#888' : 'rgba(0,0,0,0.35)'"
                stroke-width="2"
                :stroke-dasharray="empty ? '4 3' : undefined" />
            <circle v-if="!empty" cx="32" cy="32" r="20" fill="none" stroke="rgba(0,0,0,0.18)" stroke-width="1" />
            <circle cx="32" cy="32" r="11" :fill="hubColor" stroke="rgba(0,0,0,0.4)" stroke-width="1" />
            <circle cx="32" cy="32" r="4" fill="rgba(0,0,0,0.6)" />
        </svg>

        <div class="text-subtitle-1 font-weight-bold text-truncate px-1">
            {{ empty ? '---' : material }}
            <v-icon v-if="rfid" small title="Read from RFID tag">{{ mdiNfcVariant }}</v-icon>
        </div>
        <div class="text-body-2">{{ empty || !slotState.temp ? '--' : `${slotState.temp}°C` }}</div>
        <div v-if="rfid && slotState.sku" class="text-caption text--secondary text-truncate px-1">
            {{ [slotState.brand, slotState.sku].filter(Boolean).join(' ') }}
        </div>
        <div v-if="needsApply || unknownTag" class="mt-1">
            <v-btn
                v-if="needsApply"
                x-small
                color="primary"
                :title="`Apply library profile: ${aceProfileLabel(profile)}`"
                @click.stop="aceApplyProfile(slotState, profile)">
                <v-icon x-small left>{{ mdiCheck }}</v-icon>
                Apply
            </v-btn>
            <v-btn
                v-else
                x-small
                outlined
                title="Unknown RFID tag: add it to the filament library"
                @click.stop="aceAddTagToLibrary(slotState)">
                <v-icon x-small left>{{ mdiPlus }}</v-icon>
                Library
            </v-btn>
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { mdiCheck, mdiNfcVariant, mdiPlus } from '@mdi/js'
import AceMixin from '@/components/mixins/ace'
import { AceFilament, AceSlot } from '@/types/ace'

@Component
export default class AceSlotCard extends Mixins(AceMixin) {
    @Prop({ type: Object, required: true }) readonly slotState!: AceSlot
    @Prop({ type: Number, required: true }) readonly unitIndex!: number
    @Prop({ type: Boolean, default: false }) readonly feeding!: boolean

    mdiCheck = mdiCheck
    mdiNfcVariant = mdiNfcVariant
    mdiPlus = mdiPlus

    get active(): boolean {
        return this.slotState.tool === this.aceCurrentTool
    }

    get empty(): boolean {
        return this.aceSlotIsEmpty(this.slotState)
    }

    get color(): string {
        return this.aceSlotColor(this.slotState)
    }

    get hubColor(): string {
        return this.$vuetify.theme.dark ? '#2b2b2b' : '#e0e0e0'
    }

    get material(): string {
        return this.aceSlotMaterial(this.slotState)
    }

    get rfid(): boolean {
        return this.aceSlotIsRfid(this.slotState)
    }

    get profile(): AceFilament | null {
        return this.aceRfidProfile(this.slotState)
    }

    get needsApply(): boolean {
        return this.aceRfidNeedsApply(this.slotState)
    }

    get unknownTag(): boolean {
        return this.aceRfidUnknown(this.slotState)
    }

    get statusLabel(): string {
        if (this.active) return 'loaded'
        if (this.feeding) return 'feeding'
        return this.slotState.status || 'unknown'
    }

    get statusClass(): string {
        if (this.active) return 'primary--text'
        if (this.feeding) return 'orange--text'
        if (this.empty) return ''
        return this.slotState.status === 'ready' ? 'success--text' : 'warning--text'
    }

    get tooltip(): string {
        const parts = [`T${this.slotState.tool}`, this.material, this.slotState.brand, this.slotState.sku]
        return `${parts.filter(Boolean).join(' · ')} — click to edit or move`
    }

    open(): void {
        this.aceOpenSlot(this.unitIndex, this.slotState.index)
    }
}
</script>

<style scoped>
.ace-slot {
    cursor: pointer;
    border: 2px solid transparent;
    transition:
        border-color 0.15s,
        background-color 0.15s;
}

.ace-slot:hover,
.ace-slot:focus-visible {
    background-color: rgba(128, 128, 128, 0.12);
    outline: none;
}

.ace-slot--active {
    border-color: var(--v-primary-base);
}

.ace-slot__status {
    line-height: 1.2;
}

.ace-spool {
    width: 96px;
    max-width: 100%;
    height: auto;
    margin: 2px auto;
    display: block;
}

.ace-spool--feeding {
    animation: ace-spin 3s linear infinite;
}

@keyframes ace-spin {
    to {
        transform: rotate(-360deg);
    }
}
</style>
