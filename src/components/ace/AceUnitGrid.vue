<template>
    <!-- One ACE unit as a K2-OpenHost CFS unit section (.cfs-unit): header, 2x2 tiles, then the dryer. -->
    <section class="ace-unit" :class="{ 'ace-unit--offline': !aceUnitConnected(unit) }">
        <header class="ace-unit-header">
            <span v-if="external" class="ace-unit-title">Bobina esterna</span>
            <span v-else class="ace-unit-title" :title="deviceLabel">ACE {{ unit.index + 1 }}</span>
            <v-chip v-if="external" x-small outlined :color="aceEnabled ? undefined : 'primary'">
                {{ aceEnabled ? 'usata con ACE spento' : 'in uso: ACE spento' }}
            </v-chip>
            <v-chip v-else x-small outlined :color="aceConnectionColor(unit)">
                {{ aceStateLabel(unit.state.connection_state) || 'nessun dato' }}
            </v-chip>
            <span v-if="!external" class="ace-unit-env" title="Temperatura e umidità della camera ACE">
                <span>
                    <v-icon x-small>{{ mdiThermometer }}</v-icon>
                    {{ temperatureLabel }}
                </span>
                <span v-if="unit.state.humidity">
                    <v-icon x-small>{{ mdiWaterPercent }}</v-icon>
                    {{ unit.state.humidity }}%
                </span>
            </span>
        </header>
        <div v-if="deviceLabel" class="ace-unit-device">{{ deviceLabel }}</div>

        <div class="ace-slot-grid">
            <ace-slot-card
                v-for="slot in slots"
                :key="slot.index"
                :slot-state="slot"
                :unit="unit"
                :external="external" />
        </div>

        <ace-dryer v-if="!external" :unit="unit" class="ace-unit-dryer" />
    </section>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { mdiThermometer, mdiWaterPercent } from '@mdi/js'
import AceMixin from '@/components/mixins/ace'
import { aceStateLabel } from '@/components/ace/aceLabels'
import AceSlotCard from '@/components/ace/AceSlotCard.vue'
import AceDryer from '@/components/ace/AceDryer.vue'
import { AceSlot, AceUnit } from '@/types/ace'

@Component({ components: { AceSlotCard, AceDryer } })
export default class AceUnitGrid extends Mixins(AceMixin) {
    @Prop({ type: Object, required: true }) readonly unit!: AceUnit

    mdiThermometer = mdiThermometer
    mdiWaterPercent = mdiWaterPercent
    readonly aceStateLabel = aceStateLabel

    /** unit index -1: the external spool section (K2-OpenHost shows it after the CFS units). */
    get external(): boolean {
        return this.unit.index < 0
    }

    get slots(): AceSlot[] {
        if (this.external) return this.aceExternalSlot ? [this.aceExternalSlot] : []
        return this.aceUnitSlots(this.unit)
    }

    get deviceLabel(): string {
        if (this.external) return ''
        const state = this.unit.state
        return [state.model, state.firmware ? `fw ${state.firmware}` : undefined, state.usb_port]
            .filter(Boolean)
            .join(' · ')
    }

    get temperatureLabel(): string {
        const temp = this.unit.state.temp
        return typeof temp === 'number' && temp > 0 ? `${temp} °C` : '-- °C'
    }
}
</script>

<style scoped>
/* Styles from K2-OpenHost .cfs-unit; each unit is its own size container for the tiles. */
.ace-unit {
    container-type: inline-size;
    min-width: 0;
    padding: 10px;
    border: 1px solid rgba(128, 128, 128, 0.26);
    border-radius: 12px;
}

.ace-unit--offline {
    border-style: dashed;
}

.ace-unit--offline .ace-slot-grid {
    opacity: 0.55;
}

.ace-unit-header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 8px;
    min-height: 24px;
}

.ace-unit-title {
    font-size: 0.9rem;
    font-weight: 700;
    letter-spacing: 0.02em;
}

.ace-unit-env {
    display: inline-flex;
    gap: 10px;
    margin-left: auto;
    font-size: 0.78rem;
    opacity: 0.85;
    white-space: nowrap;
}

.ace-unit-device {
    overflow: hidden;
    font-size: 0.72rem;
    opacity: 0.6;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.ace-slot-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    margin-top: 8px;
}

.ace-unit-dryer {
    margin-top: 10px;
    padding-top: 6px;
    border-top: 1px solid rgba(128, 128, 128, 0.26);
}

/* Wide unit: one row of four slots. */
@container (min-width: 500px) {
    .ace-slot-grid {
        grid-template-columns: repeat(4, minmax(0, 1fr));
    }
}

@container (max-width: 359px) {
    .ace-slot-grid {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
