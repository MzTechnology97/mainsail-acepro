<template>
    <!-- One ACE slot as a K2-OpenHost CFS tile (.cfs-tile). -->
    <article
        class="ace-tile"
        :class="{
            'ace-tile--loaded': active,
            'ace-tile--empty': empty,
            'ace-tile--warning': unknownTag,
            'ace-tile--feeding': feeding,
        }"
        :style="{ '--ace-slot-color': color, '--ace-slot-outline': outline, '--ace-slot-edge': edge, '--ace-spool-rim': rim }"
        :aria-label="`${aceToolLabel(slotState.tool)}: ${primary}`">
        <div class="ace-tile-head">
            <span class="ace-tile-badge" :title="`Slot ${slotState.index + 1}`">
                {{ external ? 'E' : slotState.index + 1 }}
            </span>
            <span v-if="active" class="ace-tile-active">Attivo</span>
            <span v-if="!empty" class="ace-tile-source" :title="source.hint">{{ source.label }}</span>
        </div>

        <v-tooltip bottom>
            <template #activator="{ on, attrs }">
                <div class="ace-spool" v-bind="attrs" v-on="on">
                    <div class="ace-spool-ring" :style="ringStyle" />
                    <div class="ace-spool-hole">
                        <span v-if="!empty && remaining" class="ace-spool-pct">{{ Math.round(remaining.percent) }}%</span>
                        <span v-else-if="!empty" class="ace-spool-core" />
                    </div>
                </div>
            </template>
            <span>{{ tooltip }}</span>
        </v-tooltip>

        <div class="ace-tile-text">
            <div class="ace-tile-material" :title="primary">{{ primary }}</div>
            <div class="ace-tile-meta" :title="secondary">{{ secondary }}</div>
            <div v-if="remainingText" class="ace-tile-remaining">{{ remainingText }}</div>
            <div class="ace-tile-status" :class="statusClass" :title="statusLine">{{ statusLine }}</div>
        </div>

        <div class="ace-tile-actions">
            <template v-if="!external">
                <v-btn
                    v-if="!active"
                    icon
                    small
                    color="primary"
                    :disabled="!aceCanMove || empty"
                    :loading="loadings.includes(`ace_load_${slotState.tool}`)"
                    :title="`Carica ${aceToolLabel(slotState.tool)}`"
                    :aria-label="`Carica ${aceToolLabel(slotState.tool)}`"
                    @click="aceSend(`T${slotState.tool}`, `ace_load_${slotState.tool}`)">
                    <v-icon small>{{ mdiPlay }}</v-icon>
                </v-btn>
                <v-btn
                    v-else
                    icon
                    small
                    color="warning"
                    :disabled="!aceCanUnload"
                    :loading="loadings.includes('ace_unload')"
                    :title="`Scarica ${aceToolLabel(slotState.tool)}`"
                    :aria-label="`Scarica ${aceToolLabel(slotState.tool)}`"
                    @click="aceUnloadCurrent">
                    <v-icon small>{{ mdiEject }}</v-icon>
                </v-btn>
            </template>
            <v-btn
                v-if="unknownTag"
                icon
                small
                color="warning"
                title="Tag RFID sconosciuto: aggiungilo alla libreria filamenti"
                aria-label="Tag RFID sconosciuto: aggiungilo alla libreria filamenti"
                @click="aceAddTagToLibrary(slotState)">
                <v-icon small>{{ mdiNfcVariant }}</v-icon>
            </v-btn>
            <v-btn
                icon
                small
                :title="rfid ? 'Dati RFID del filamento' : 'Modifica il filamento dello slot'"
                :aria-label="rfid ? 'Dati RFID del filamento' : 'Modifica il filamento dello slot'"
                @click="aceOpenSlot(unit.index, slotState.index)">
                <v-icon small>{{ rfid ? mdiNfc : mdiPencil }}</v-icon>
            </v-btn>
            <v-btn
                v-if="!external && canScan && !empty"
                icon
                small
                :disabled="!aceCanRfidScan"
                :loading="scanning"
                :title="`Rileggi RFID di ${aceToolLabel(slotState.tool)}`"
                :aria-label="`Rileggi RFID di ${aceToolLabel(slotState.tool)}`"
                @click="aceSend(scanCommand, scanLoading)">
                <v-icon small>{{ mdiRefresh }}</v-icon>
            </v-btn>
        </div>
    </article>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { mdiEject, mdiNfc, mdiNfcVariant, mdiPencil, mdiPlay, mdiRefresh } from '@mdi/js'
import AceMixin from '@/components/mixins/ace'
import { aceStateLabel } from '@/components/ace/aceLabels'
import { aceColorEdge, aceColorOutline } from '@/plugins/aceHelpers'
import { AceSlot, AceSpoolRemaining, AceUnit } from '@/types/ace'

@Component
export default class AceSlotCard extends Mixins(AceMixin) {
    @Prop({ type: Object, required: true }) readonly slotState!: AceSlot
    @Prop({ type: Object, required: true }) readonly unit!: AceUnit
    @Prop({ type: Boolean, default: false }) readonly external!: boolean

    mdiEject = mdiEject
    mdiNfc = mdiNfc
    mdiNfcVariant = mdiNfcVariant
    mdiPencil = mdiPencil
    mdiPlay = mdiPlay
    mdiRefresh = mdiRefresh

    get active(): boolean {
        if (this.external) return !this.aceEnabled && !this.empty
        return this.slotState.tool === this.aceCurrentTool
    }

    get feeding(): boolean {
        return this.unit.state.feed_assist_slot === this.slotState.index
    }

    get empty(): boolean {
        return this.aceSlotIsEmpty(this.slotState)
    }

    get color(): string {
        return this.aceSlotColor(this.slotState)
    }

    get outline(): string {
        return aceColorOutline(this.color)
    }

    get edge(): string {
        return aceColorEdge(this.color)
    }

    /** Rim around the whole spool, against the theme: any filament colour keeps a visible edge. */
    get rim(): string {
        return this.$vuetify.theme.dark ? 'rgba(255, 255, 255, 0.32)' : 'rgba(0, 0, 0, 0.3)'
    }

    get rfid(): boolean {
        return this.aceSlotIsRfid(this.slotState)
    }

    get unknownTag(): boolean {
        return this.aceRfidUnknown(this.slotState)
    }

    /** Where the slot data comes from: the spool tag, a library profile, or values typed in. */
    get source(): { label: string; hint: string } {
        if (this.unknownTag) return { label: 'RFID ?', hint: 'Tag RFID sconosciuto: aggiungilo alla libreria' }
        if (this.rfid) return { label: 'RFID', hint: 'Letto dal tag RFID della bobina' }
        if (this.slotState.source === 'library' || this.slotState.filament_id)
            return { label: 'Libreria', hint: 'Assegnato dalla libreria filamenti' }
        return { label: 'Manuale', hint: 'Inserito a mano' }
    }

    get primary(): string {
        if (this.empty) return 'Vuoto'
        return this.slotState.material || 'Non impostato'
    }

    /** Profile (or brand) · nozzle temperature, like K2. */
    get secondary(): string {
        if (this.empty) return 'Nessun filamento'
        const slot = this.slotState
        const material = (slot.material ?? '').toLocaleLowerCase()
        const profile = [slot.name, slot.custom_name, slot.brand]
            .map((text) => (text ?? '').trim())
            .find((text) => text && text.toLocaleLowerCase() !== material)
        const parts = [profile, slot.temp ? `${slot.temp} °C` : ''].filter(Boolean)
        return parts.length ? parts.join(' · ') : 'Assegna un filamento'
    }

    get statusLine(): string {
        const label = this.feeding ? 'in alimentazione' : aceStateLabel(this.slotState.status) || 'sconosciuto'
        const text = label.charAt(0).toUpperCase() + label.slice(1)
        return this.rfid && this.slotState.sku ? `${text} · ${this.slotState.sku}` : text
    }

    get statusClass(): string {
        if (this.feeding) return 'orange--text'
        if (this.empty || this.slotState.status === 'ready') return ''
        return 'warning--text'
    }

    /** Remaining filament of the spool (K2's rfid_percent), estimated by Klipper until the ACE reads it. */
    get remaining(): AceSpoolRemaining | null {
        return this.aceManager?.spool_remaining?.[String(this.slotState.tool)] ?? null
    }

    /** The coloured sector is the filament still on the spool (K2-OpenHost spoolRingStyle). */
    get ringStyle(): Record<string, string> {
        if (this.empty) return {}
        const left = this.remaining
        if (!left || !Number.isFinite(left.percent)) return { background: this.color }
        const degrees = Math.max(0, Math.min(100, left.percent)) * 3.6
        // used part: a solid track a step above the hub; a thin line marks where the filament ends
        const track = this.$vuetify.theme.dark ? '#3d3d3d' : '#c8c8c8'
        if (degrees <= 0 || degrees >= 360) {
            return { background: degrees > 0 ? this.color : track }
        }
        const line = this.edge
        return {
            background:
                `conic-gradient(${line} 0deg 1.5deg, ${this.color} 1.5deg ${degrees}deg, ` +
                `${line} ${degrees}deg ${degrees + 1.5}deg, ${track} ${degrees + 1.5}deg 360deg)`,
        }
    }

    get remainingText(): string {
        const left = this.remaining?.remaining_g
        if (this.empty || typeof left !== 'number' || !Number.isFinite(left)) return ''
        return `${Math.round(left)} g rimasti`
    }

    get tooltip(): string {
        const slot = this.slotState
        const left = this.remaining
        const remaining = left
            ? `~${left.remaining_g} g, ${Math.round(left.remaining_m)} di ${Math.round(left.total_m)} m` +
              (left.source === 'klipper' ? ' (stima Klipper)' : '')
            : ''
        const parts = [this.aceToolLabel(slot.tool), this.aceSlotMaterial(slot), slot.brand, slot.sku, remaining]
        return parts.filter(Boolean).join(' · ')
    }

    get canScan(): boolean {
        return !!this.unit.state.firmware_features?.fa_rfid_scan_jobs
    }

    get scanCommand(): string {
        return `ACE_SCAN_RFID INSTANCE=${this.unit.index} SLOT=${this.slotState.index}`
    }

    get scanLoading(): string {
        return `ace_rfid_${this.unit.index}_${this.slotState.index}`
    }

    /** Our command is running, or the firmware still has this slot queued or reading. */
    get scanning(): boolean {
        const job = this.unit.state.rfid_job ?? {}
        const bit = 1 << this.slotState.index
        return (
            this.loadings.includes(this.scanLoading) ||
            this.loadings.includes('ace_rfid_scan') ||
            ((job.pending_mask ?? 0) & bit) !== 0 ||
            job.active_slot_plus1 === this.slotState.index + 1
        )
    }
}
</script>

<style scoped>
/* Styles from K2-OpenHost .cfs-tile; the unit (AceUnitGrid) is the size container. */
.ace-tile {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 0;
    height: 100%;
    padding: 12px 8px 6px;
    overflow: hidden;
    text-align: center;
    border: 1px solid rgba(128, 128, 128, 0.3);
    border-radius: 10px;
    background: rgba(128, 128, 128, 0.06);
}

/* Filament colour stripe along the top edge. */
.ace-tile::before {
    content: '';
    position: absolute;
    inset: 0 0 auto 0;
    height: 4px;
    background: var(--ace-slot-color);
    box-shadow: inset 0 -1px 0 var(--ace-slot-outline, transparent);
}

.ace-tile--empty {
    border-style: dashed;
    background: transparent;
}

.ace-tile--empty::before {
    background: transparent;
}

.ace-tile--empty .ace-tile-text {
    opacity: 0.6;
}

.ace-tile--loaded {
    border-color: var(--v-primary-base);
    box-shadow: inset 0 0 0 1px var(--v-primary-base);
}

.ace-tile--warning {
    border-color: var(--v-warning-base);
}

.ace-tile-head {
    display: flex;
    align-items: center;
    gap: 4px;
    width: 100%;
    min-height: 20px;
}

.ace-tile-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 20px;
    height: 20px;
    padding: 0 5px;
    border-radius: 10px;
    background: rgba(128, 128, 128, 0.22);
    font-size: 0.72rem;
    font-weight: 700;
}

.ace-tile-active,
.ace-tile-source {
    overflow: hidden;
    padding: 1px 6px;
    border-radius: 9px;
    font-size: 0.66rem;
    font-weight: 600;
    line-height: 16px;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.ace-tile-active {
    background: var(--v-primary-base);
    color: #fff;
}

.ace-tile-source {
    margin-left: auto;
    border: 1px solid rgba(128, 128, 128, 0.45);
    opacity: 0.85;
}

.ace-spool {
    position: relative;
    flex: 0 0 auto;
    width: 64px;
    height: 64px;
    margin: 8px 0 6px;
}

.ace-spool-ring,
.ace-spool-hole,
.ace-spool-core {
    position: absolute;
    border-radius: 50%;
}

.ace-spool-ring {
    inset: 0;
    border: 2px dashed rgba(128, 128, 128, 0.5);
}

.ace-tile:not(.ace-tile--empty) .ace-spool-ring {
    border: 0;
    box-shadow:
        0 2px 8px rgba(0, 0, 0, 0.35),
        inset 0 0 0 1px var(--ace-slot-edge, rgba(255, 255, 255, 0.18)),
        0 0 0 2px var(--ace-spool-rim, transparent);
}

/* Feed assist on this slot: a light sector turns over the spool (its own layer, so the remaining sector stays put). */
.ace-tile--feeding .ace-spool-ring::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background: conic-gradient(transparent 0deg 320deg, rgba(255, 255, 255, 0.35) 320deg 360deg);
    animation: ace-spool-spin 3s linear infinite;
}

@keyframes ace-spool-spin {
    to {
        transform: rotate(-360deg);
    }
}

.ace-spool-hole {
    inset: 16px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(20, 20, 20, 0.88);
    box-shadow:
        inset 0 2px 4px rgba(0, 0, 0, 0.5),
        0 0 0 1px var(--ace-slot-edge, transparent);
}

.ace-tile--empty .ace-spool-hole {
    background: transparent;
    box-shadow: none;
}

.ace-spool-core {
    width: 10px;
    height: 10px;
    background: var(--ace-slot-color);
    box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.3);
}

.ace-spool-pct {
    color: #fff;
    font-size: 0.72rem;
    font-weight: 800;
    line-height: 1;
    text-shadow: 0 0 2px #000, 0 0 2px #000; /* readable where it touches a light ring */
}

.ace-tile-remaining {
    margin-top: 2px;
    font-size: 0.74rem;
    font-weight: 600;
}

.ace-tile-text {
    width: 100%;
    min-width: 0;
}

.ace-tile-material {
    overflow: hidden;
    font-size: 0.98rem;
    font-weight: 700;
    line-height: 1.25;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.ace-tile-meta {
    display: -webkit-box;
    overflow: hidden;
    font-size: 0.76rem;
    line-height: 1.3;
    opacity: 0.75;
    overflow-wrap: anywhere;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
}

.ace-tile-status {
    overflow: hidden;
    font-size: 0.7rem;
    opacity: 0.75;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.ace-tile-actions {
    display: flex;
    justify-content: center;
    gap: 2px;
    width: 100%;
    margin-top: auto;
    padding-top: 6px;
}

/* Narrow unit: compact horizontal tiles with the spool on the left (K2 layout). */
@container (max-width: 499px) {
    .ace-tile {
        display: grid;
        grid-template-columns: 46px minmax(0, 1fr);
        grid-template-areas:
            'head head'
            'spool text'
            'actions actions';
        column-gap: 10px;
        align-items: center;
        padding: 10px 8px 2px;
        text-align: left;
    }

    .ace-tile-head {
        grid-area: head;
        margin-bottom: 6px;
    }

    .ace-spool {
        grid-area: spool;
        width: 52px;
        height: 52px;
        margin: 0;
    }

    .ace-spool-hole {
        inset: 12px; /* room for "100%" */
    }

    .ace-spool-pct {
        font-size: 0.6rem;
    }

    .ace-tile-text {
        grid-area: text;
        align-self: start;
    }

    .ace-tile-material {
        font-size: 0.92rem;
    }

    .ace-tile-actions {
        grid-area: actions;
        justify-content: flex-start;
        margin-left: -6px;
        padding-top: 2px;
    }
}

/* Larger touch targets on touch screens. */
@media (pointer: coarse) {
    .ace-tile-actions .v-btn.v-btn--icon.v-size--small {
        width: 36px;
        height: 36px;
    }
}
</style>
