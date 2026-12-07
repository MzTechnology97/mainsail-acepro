<template>
    <v-simple-table dense class="ace-table">
        <thead>
            <tr>
                <th class="text-left">Tool</th>
                <th />
                <th class="text-left">Materiale</th>
                <th class="text-left">Temp</th>
                <th class="text-left">Stato</th>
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
                                {{ aceStateLabel(unit.state.connection_state) || 'nessun dato' }}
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
                    <td class="font-weight-bold">{{ aceToolLabel(slot.tool) }}</td>
                    <td>
                        <div
                            class="ace-table__dot"
                            :class="{ 'ace-table__dot--empty': aceSlotIsEmpty(slot) }"
                            :style="aceSlotIsEmpty(slot) ? undefined : { backgroundColor: aceSlotColor(slot) }" />
                    </td>
                    <td>
                        {{ aceSlotIsEmpty(slot) ? '---' : aceSlotMaterial(slot) }}
                        <v-icon v-if="aceSlotIsRfid(slot)" x-small title="Letto dal tag RFID">
                            {{ mdiNfcVariant }}
                        </v-icon>
                    </td>
                    <td>{{ aceSlotIsEmpty(slot) || !slot.temp ? '--' : `${slot.temp}°C` }}</td>
                    <td :class="statusClass(slot)">{{ statusLabel(slot, unit.state.feed_assist_slot) }}</td>
                    <td class="text-right text-no-wrap">
                        <v-btn
                            v-if="aceRfidUnknown(slot)"
                            x-small
                            text
                            title="Tag RFID sconosciuto: aggiungilo alla libreria filamenti"
                            @click="aceAddTagToLibrary(slot)">
                            + Libreria
                        </v-btn>
                        <v-btn
                            v-if="slot.tool !== aceCurrentTool"
                            x-small
                            color="primary"
                            text
                            :disabled="!aceCanMove || aceSlotIsEmpty(slot)"
                            @click="aceSend(`T${slot.tool}`, `ace_load_${slot.tool}`)">
                            Carica
                        </v-btn>
                        <v-btn
                            v-else
                            x-small
                            color="warning"
                            text
                            :disabled="!aceCanMove"
                            @click="aceSend('ACE_CHANGE_TOOL TOOL=-1', 'ace_unload')">
                            Scarica
                        </v-btn>
                        <v-btn small text @click="aceOpenSlot(unit.index, slot.index)">Modifica</v-btn>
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
import { aceStateLabel } from '@/components/ace/aceLabels'
import AceDryer from '@/components/ace/AceDryer.vue'
import { AceSlot } from '@/types/ace'

@Component({ components: { AceDryer } })
export default class AceTable extends Mixins(AceMixin) {
    mdiNfcVariant = mdiNfcVariant
    readonly aceStateLabel = aceStateLabel

    statusLabel(slot: AceSlot, feedSlot: number | undefined): string {
        if (slot.tool === this.aceCurrentTool) return 'caricato'
        if (feedSlot === slot.index) return 'in alimentazione'
        return aceStateLabel(slot.status) || 'sconosciuto'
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
