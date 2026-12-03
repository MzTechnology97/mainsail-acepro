<template>
    <div class="ace-unit rounded pa-3" :class="$vuetify.theme.dark ? 'grey darken-4' : 'grey lighten-4'">
        <div class="d-flex align-center flex-wrap mb-2">
            <span v-if="showTitle" class="text-h6 mr-2">ACE {{ unit.index + 1 }}</span>
            <v-chip small label :color="aceConnectionColor(unit)" class="mr-2">
                {{ aceStateLabel(unit.state.connection_state) || 'nessun dato' }}
            </v-chip>
            <span class="text-body-2 text-truncate">{{ deviceLabel }}</span>
            <v-spacer />
            <span class="text-body-1" title="Camera ACE">
                <v-icon small>{{ mdiThermometer }}</v-icon>
                {{ temperatureLabel }}
                <template v-if="unit.state.humidity">· {{ unit.state.humidity }}% UR</template>
            </span>
        </div>

        <v-row dense no-gutters>
            <v-col v-for="slot in slots" :key="slot.index" cols="6" sm="3" class="px-1">
                <ace-slot-card
                    :slot-state="slot"
                    :unit-index="unit.index"
                    :feeding="unit.state.feed_assist_slot === slot.index" />
            </v-col>
        </v-row>

        <v-divider class="my-2" />

        <ace-dryer :unit="unit" />
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { mdiThermometer } from '@mdi/js'
import AceMixin from '@/components/mixins/ace'
import { aceStateLabel } from '@/components/ace/aceLabels'
import AceSlotCard from '@/components/ace/AceSlotCard.vue'
import AceDryer from '@/components/ace/AceDryer.vue'
import { AceSlot, AceUnit } from '@/types/ace'

@Component({ components: { AceSlotCard, AceDryer } })
export default class AceUnitGrid extends Mixins(AceMixin) {
    @Prop({ type: Object, required: true }) readonly unit!: AceUnit
    @Prop({ type: Boolean, default: false }) readonly showTitle!: boolean

    mdiThermometer = mdiThermometer
    readonly aceStateLabel = aceStateLabel

    get slots(): AceSlot[] {
        return this.aceUnitSlots(this.unit)
    }

    get deviceLabel(): string {
        const state = this.unit.state
        return [state.model, state.firmware ? `fw ${state.firmware}` : undefined, state.usb_port]
            .filter(Boolean)
            .join(' · ')
    }

    get temperatureLabel(): string {
        const temp = this.unit.state.temp
        return typeof temp === 'number' && temp > 0 ? `${temp}°C` : '--°C'
    }
}
</script>
