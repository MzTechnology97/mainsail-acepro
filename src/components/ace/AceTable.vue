<template>
    <v-simple-table dense class="ace-table">
        <thead>
            <tr>
                <th class="text-left">Tool</th>
                <th />
                <th class="text-left">Material</th>
                <th class="text-left">Temp</th>
                <th class="text-left">Status</th>
                <th />
            </tr>
        </thead>
        <tbody>
            <template v-for="unit in aceUnits">
                <tr :key="`unit-${unit.index}`" class="ace-table__unit">
                    <td colspan="6">
                        <div class="d-flex align-center flex-wrap py-1">
                            <span class="font-weight-bold mr-2">ACE {{ unit.index + 1 }}</span>
                            <v-chip x-small label :color="aceConnectionColor(unit)" class="mr-2">
                                {{ unit.state.connection_state || 'no data' }}
                            </v-chip>
                            <span class="text-body-2">{{ unit.state.temp ? `${unit.state.temp}°C` : '' }}</span>
                            <v-spacer />
                            <ace-dryer :unit="unit" compact class="ace-table__dryer" />
                        </div>
                    </td>
                </tr>
                <tr
                    v-for="slot in aceUnitSlots(unit)"
                    :key="`slot-${unit.index}-${slot.index}`"
                    :class="{ 'ace-table__row--active': slot.tool === aceCurrentTool }">
                    <td class="font-weight-bold">T{{ slot.tool }}</td>
                    <td>
                        <div
                            class="ace-table__dot"
                            :class="{ 'ace-table__dot--empty': aceSlotIsEmpty(slot) }"
                            :style="aceSlotIsEmpty(slot) ? undefined : { backgroundColor: aceSlotColor(slot) }" />
                    </td>
                    <td>
                        {{ aceSlotIsEmpty(slot) ? '---' : aceSlotMaterial(slot) }}
                        <v-icon v-if="aceSlotIsRfid(slot)" x-small title="Read from RFID tag">
                            {{ mdiNfcVariant }}
                        </v-icon>
                    </td>
                    <td>{{ aceSlotIsEmpty(slot) || !slot.temp ? '--' : `${slot.temp}°C` }}</td>
                    <td :class="statusClass(slot)">{{ statusLabel(slot, unit.state.feed_assist_slot) }}</td>
                    <td class="text-right text-no-wrap">
                        <v-btn
                            v-if="aceRfidNeedsApply(slot)"
                            x-small
                            text
                            color="primary"
                            :title="`Apply library profile: ${aceProfileLabel(aceRfidProfile(slot))}`"
                            @click="aceApplyProfile(slot, aceRfidProfile(slot))">
                            Apply
                        </v-btn>
                        <v-btn
                            v-else-if="aceRfidUnknown(slot)"
                            x-small
                            text
                            title="Unknown RFID tag: add it to the filament library"
                            @click="aceAddTagToLibrary(slot)">
                            + Library
                        </v-btn>
                        <v-btn
                            v-if="slot.tool !== aceCurrentTool"
                            x-small
                            color="primary"
                            text
                            :disabled="!aceCanMove || aceSlotIsEmpty(slot)"
                            @click="aceSend(`T${slot.tool}`, `ace_load_${slot.tool}`)">
                            Load
                        </v-btn>
                        <v-btn
                            v-else
                            x-small
                            color="warning"
                            text
                            :disabled="!aceCanMove"
                            @click="aceSend('ACE_CHANGE_TOOL TOOL=-1', 'ace_unload')">
                            Unload
                        </v-btn>
                        <v-btn small text @click="aceOpenSlot(unit.index, slot.index)">Edit</v-btn>
                    </td>
                </tr>
            </template>
        </tbody>
    </v-simple-table>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import { mdiNfcVariant } from '@mdi/js'
import AceMixin from '@/components/mixins/ace'
import AceDryer from '@/components/ace/AceDryer.vue'
import { AceSlot } from '@/types/ace'

@Component({ components: { AceDryer } })
export default class AceTable extends Mixins(AceMixin) {
    mdiNfcVariant = mdiNfcVariant

    statusLabel(slot: AceSlot, feedSlot: number | undefined): string {
        if (slot.tool === this.aceCurrentTool) return 'loaded'
        if (feedSlot === slot.index) return 'feeding'
        return slot.status || 'unknown'
    }

    statusClass(slot: AceSlot): string {
        if (slot.tool === this.aceCurrentTool) return 'primary--text'
        if (this.aceSlotIsEmpty(slot)) return ''
        return slot.status === 'ready' ? 'success--text' : 'warning--text'
    }
}
</script>

<style scoped>
.ace-table__unit {
    background-color: rgba(128, 128, 128, 0.1);
}

.ace-table__row--active {
    box-shadow: inset 3px 0 0 var(--v-primary-base);
}

.ace-table__dot {
    width: 18px;
    height: 18px;
    border-radius: 50%;
    border: 1px solid rgba(128, 128, 128, 0.7);
}

.ace-table__dot--empty {
    border-style: dashed;
}

.ace-table__dryer {
    max-width: 460px;
}
</style>
