<template>
    <article class="ace-fcard" :class="{ 'ace-fcard--accent': accent }">
        <div class="ace-fcard-main">
            <span class="ace-fcard-spool" :style="{ background: color }" />
            <div class="ace-fcard-text">
                <div class="ace-fcard-name" :title="title">{{ title }}</div>
                <div class="ace-fcard-meta">
                    <span class="ace-fcard-material">{{ filament.material || '—' }}</span>
                    <span v-if="filament.brand">{{ filament.brand }}</span>
                </div>
            </div>
            <slot name="actions" />
        </div>

        <div v-if="badges.length" class="ace-fcard-badges">
            <span
                v-for="badge in badges"
                :key="badge.text"
                class="ace-fcard-badge"
                :class="badge.kind ? `ace-fcard-badge--${badge.kind}` : ''"
                :title="badge.title || ''">
                {{ badge.text }}
            </span>
        </div>

        <div class="ace-fcard-temp" :title="temperatureHint">
            <div class="ace-fcard-temp-track">
                <span class="ace-fcard-temp-range" :style="rangeStyle" />
                <span v-if="target !== null" class="ace-fcard-temp-target" :style="{ left: `${percent(target)}%` }" />
            </div>
            <span class="ace-fcard-temp-text">{{ temperatureText }}</span>
        </div>

        <div v-if="showFoot" class="ace-fcard-foot">
            <span v-if="filament.id" class="ace-fcard-id">{{ filament.id }}</span>
            <span v-if="validNumber(filament.bed_temp)">piano {{ filament.bed_temp }} °C</span>
            <span v-if="validNumber(filament.pressure_advance)">PA {{ filament.pressure_advance }}</span>
            <span v-if="validNumber(filament.max_flow)" title="Flusso volumetrico massimo">
                max {{ filament.max_flow }} mm³/s
            </span>
            <span v-if="validNumber(filament.spoolman_id)">Spoolman #{{ filament.spoolman_id }}</span>
            <v-spacer />
            <slot name="foot" />
        </div>
    </article>
</template>

<script lang="ts">
import { Component, Prop, Vue } from 'vue-property-decorator'
import { aceValidNumber } from '@/plugins/aceHelpers'

export interface AceFilamentCardData {
    id?: string
    name?: string
    material?: string
    brand?: string
    color?: string
    target_temp?: number | null
    min_temp?: number | null
    max_temp?: number | null
    bed_temp?: number | null
    pressure_advance?: number | null
    max_flow?: number | null
    spoolman_id?: number | null
}

export interface AceFilamentCardBadge {
    text: string
    kind?: 'info' | 'success' | 'warning'
    title?: string
}

const SCALE_MIN = 150
const SCALE_MAX = 350

/** Filament profile card shared by the library, the editor preview and the slot dialog (K2-OpenHost design). */
@Component
export default class AceFilamentCard extends Vue {
    @Prop({ type: Object, required: true }) readonly filament!: AceFilamentCardData
    @Prop({ type: Array, default: () => [] }) readonly badges!: AceFilamentCardBadge[]
    @Prop({ type: Boolean, default: false }) readonly accent!: boolean
    @Prop({ type: Boolean, default: true }) readonly showFoot!: boolean
    @Prop({ type: String, default: '' }) readonly placeholder!: string

    get title(): string {
        return this.filament.name || this.filament.id || this.placeholder || 'Filamento senza nome'
    }

    get color(): string {
        return /^#[0-9a-f]{6}$/i.test(this.filament.color ?? '') ? (this.filament.color as string) : '#808080'
    }

    get target(): number | null {
        return this.validNumber(this.filament.target_temp) ? Number(this.filament.target_temp) : null
    }

    get rangeStyle(): Record<string, string> {
        const min = this.validNumber(this.filament.min_temp)
            ? Number(this.filament.min_temp)
            : this.target !== null
              ? this.target - 5
              : null
        const max = this.validNumber(this.filament.max_temp)
            ? Number(this.filament.max_temp)
            : this.target !== null
              ? this.target + 5
              : null
        if (min === null || max === null) return { display: 'none' }
        const left = this.percent(min)
        return { left: `${left}%`, width: `${Math.max(2, this.percent(max) - left)}%` }
    }

    get temperatureText(): string {
        const range =
            this.validNumber(this.filament.min_temp) && this.validNumber(this.filament.max_temp)
                ? `${this.filament.min_temp}–${this.filament.max_temp} °C`
                : ''
        const target = this.target !== null ? `stampa ${this.target} °C` : ''
        return [range, target].filter(Boolean).join(' · ') || 'Nessun dato di temperatura'
    }

    get temperatureHint(): string {
        return `Intervallo ugello su una scala ${SCALE_MIN}–${SCALE_MAX} °C; il segno è la temperatura di stampa`
    }

    percent(value: number): number {
        return Math.max(0, Math.min(100, ((value - SCALE_MIN) / (SCALE_MAX - SCALE_MIN)) * 100))
    }

    validNumber(value: unknown): boolean {
        return aceValidNumber(value)
    }
}
</script>

<style scoped>
.ace-fcard {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
    padding: 12px;
    border: 1px solid rgba(128, 128, 128, 0.28);
    border-radius: 12px;
    background: rgba(128, 128, 128, 0.06);
}

.ace-fcard--accent {
    border-color: rgba(128, 128, 128, 0.45);
    background: rgba(128, 128, 128, 0.1);
}

.ace-fcard-main {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
}

/* Spool: ring in the profile colour with a dark hub. */
.ace-fcard-spool {
    position: relative;
    flex: 0 0 auto;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    box-shadow:
        0 2px 6px rgba(0, 0, 0, 0.35),
        inset 0 0 0 1px rgba(255, 255, 255, 0.2),
        0 0 0 1px rgba(128, 128, 128, 0.5);
}

.ace-fcard-spool::after {
    content: '';
    position: absolute;
    inset: 13px;
    border-radius: 50%;
    background: rgba(20, 20, 20, 0.88);
}

.ace-fcard-text {
    flex: 1 1 auto;
    min-width: 0;
}

.ace-fcard-name {
    overflow: hidden;
    font-size: 0.95rem;
    font-weight: 700;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.ace-fcard-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    margin-top: 2px;
    font-size: 0.78rem;
    opacity: 0.85;
}

.ace-fcard-material {
    padding: 0 6px;
    border-radius: 6px;
    background: rgba(128, 128, 128, 0.22);
    font-weight: 700;
}

.ace-fcard-badges {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
}

.ace-fcard-badge {
    padding: 1px 7px;
    border: 1px solid rgba(128, 128, 128, 0.45);
    border-radius: 9px;
    font-size: 0.68rem;
    font-weight: 600;
    line-height: 16px;
}

.ace-fcard-badge--info {
    border-color: var(--v-info-base);
    color: var(--v-info-base);
}

.ace-fcard-badge--success {
    border-color: var(--v-success-base);
    color: var(--v-success-base);
}

.ace-fcard-badge--warning {
    border-color: var(--v-warning-base);
    color: var(--v-warning-base);
}

.ace-fcard-temp {
    display: grid;
    gap: 4px;
}

.ace-fcard-temp-track {
    position: relative;
    height: 6px;
    border-radius: 3px;
    background: linear-gradient(90deg, rgba(66, 165, 245, 0.25), rgba(255, 167, 38, 0.25), rgba(239, 83, 80, 0.3));
}

.ace-fcard-temp-range {
    position: absolute;
    top: 0;
    bottom: 0;
    border-radius: 3px;
    background: linear-gradient(90deg, #42a5f5, #ffa726, #ef5350);
}

.ace-fcard-temp-target {
    position: absolute;
    top: -3px;
    width: 3px;
    height: 12px;
    margin-left: -1px;
    border-radius: 2px;
    background: #fff;
    box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.5);
}

.ace-fcard-temp-text {
    font-size: 0.74rem;
    opacity: 0.8;
}

.ace-fcard-foot {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 10px;
    margin-top: auto;
    font-size: 0.72rem;
    opacity: 0.85;
}

.ace-fcard-id {
    font-family: monospace;
}
</style>
