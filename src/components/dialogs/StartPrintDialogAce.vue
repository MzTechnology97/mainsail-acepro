<template>
    <v-card-text class="pt-0 pb-2 bt-1 ace-start">
        <div class="d-flex align-center flex-wrap pt-3">
            <span class="text-subtitle-2 mr-2">Bobine ACE</span>
            <v-chip v-if="restored" x-small label color="primary" outlined class="mr-2">
                Ultima scelta per questo file
            </v-chip>
            <v-spacer />
            <v-btn-toggle v-if="ready" v-model="view" mandatory dense class="mr-1">
                <v-btn value="list" small title="Elenco" aria-label="Vista elenco">
                    <v-icon small>{{ mdiFormatListBulleted }}</v-icon>
                </v-btn>
                <v-btn value="map" small title="Mappa" aria-label="Vista mappa">
                    <v-icon small>{{ mdiMapOutline }}</v-icon>
                </v-btn>
            </v-btn-toggle>
            <v-menu v-if="ready" offset-y left :close-on-content-click="false">
                <template #activator="{ on, attrs }">
                    <v-btn
                        icon
                        small
                        title="Mappature salvate e abbinamento automatico"
                        aria-label="Opzioni mappatura"
                        v-bind="attrs"
                        v-on="on">
                        <v-icon small>{{ mdiDotsVertical }}</v-icon>
                    </v-btn>
                </template>
                <v-list dense min-width="280">
                    <v-list-item @click="autoMatch">
                        <v-list-item-title>
                            Abbinamento automatico (bobina migliore per ogni filamento)
                        </v-list-item-title>
                    </v-list-item>
                    <v-list-item @click="asSliced">
                        <v-list-item-title>Come da slicer (T0, T1… invariati)</v-list-item-title>
                    </v-list-item>
                    <v-divider />
                    <v-subheader>Mappature salvate</v-subheader>
                    <v-list-item v-for="preset in presets" :key="preset.name" @click="applyPreset(preset)">
                        <v-list-item-title>{{ preset.name }}</v-list-item-title>
                        <v-list-item-action class="my-0">
                            <v-btn
                                icon
                                x-small
                                title="Elimina"
                                aria-label="Elimina mappatura salvata"
                                @click.stop="deletePreset(preset)">
                                <v-icon x-small>{{ mdiClose }}</v-icon>
                            </v-btn>
                        </v-list-item-action>
                    </v-list-item>
                    <v-list-item v-if="presets.length === 0">
                        <v-list-item-title class="text-body-2">Ancora nulla di salvato</v-list-item-title>
                    </v-list-item>
                    <v-list-item class="py-1">
                        <v-text-field
                            v-model="presetName"
                            label="Salva questa mappatura come"
                            dense
                            hide-details
                            @keydown.enter.prevent="savePreset" />
                        <v-btn
                            icon
                            small
                            class="ml-1"
                            title="Salva"
                            aria-label="Salva mappatura"
                            :disabled="!presetName.trim()"
                            @click="savePreset">
                            <v-icon small>{{ mdiContentSave }}</v-icon>
                        </v-btn>
                    </v-list-item>
                </v-list>
            </v-menu>
        </div>

        <div v-if="!ready" class="text-body-2 py-2">
            <v-progress-circular indeterminate size="16" width="2" class="mr-2" />
            Lettura dettagli del file…
        </div>

        <template v-else>
            <div class="text-body-2 text--secondary mb-1">Scegli quale bobina ACE stampa ogni filamento del file.</div>
            <ace-mapping-view
                v-if="view === 'map'"
                :rows="rows"
                :slots="aceSlotTargets"
                :mapping="mapping"
                :warned="warned"
                @change="setMapping" />
            <template v-else>
                <div
                    v-for="row in rows"
                    :key="row.tool"
                    class="d-flex align-center py-2 ace-map-row"
                    :class="{ 'ace-map-row--over': dragOver === row.tool }"
                    :draggable="rows.length > 1"
                    @dragstart="dragFrom = row.tool"
                    @dragend="dragEnd"
                    @dragover.prevent="dragOver = row.tool"
                    @dragleave="dragOver = null"
                    @drop.prevent="dropOn(row.tool)">
                    <v-icon
                        v-if="rows.length > 1"
                        small
                        class="mr-1 ace-drag"
                        title="Trascina su un'altra riga per scambiare le bobine">
                        {{ mdiDragVertical }}
                    </v-icon>
                    <div class="ace-map-source d-flex align-center">
                        <div class="ace-dot mr-2" :style="{ backgroundColor: row.color || '#888' }" />
                        <div class="text-truncate">
                            <div class="text-body-2 font-weight-bold">
                                T{{ row.tool }} · {{ row.type || 'Filamento' }}
                            </div>
                            <div class="text-caption text-truncate">{{ rowSubtitle(row) }}</div>
                        </div>
                    </div>
                    <v-icon small class="mx-1">{{ mdiChevronRight }}</v-icon>
                    <div class="flex-grow-1 ace-map-target">
                        <v-select
                            :value="mapping[row.tool]"
                            :items="aceSlotTargets"
                            item-value="tool"
                            item-disabled="disabled"
                            :aria-label="`Bobina ACE per T${row.tool}`"
                            dense
                            outlined
                            hide-details
                            @change="setMapping(row.tool, $event)">
                            <template #selection="{ item }">
                                <div class="d-flex align-center text-truncate">
                                    <div class="ace-dot ace-dot--small mr-2" :style="{ backgroundColor: item.color }" />
                                    <span class="text-truncate">{{ item.text }}</span>
                                </div>
                            </template>
                            <template #item="{ item }">
                                <div class="ace-dot ace-dot--small mr-2" :style="{ backgroundColor: item.color }" />
                                {{ item.text }}
                            </template>
                        </v-select>
                        <div
                            v-if="qualities[row.tool].kind === 'exact' || qualities[row.tool].kind === 'material'"
                            class="text-caption mt-1"
                            :class="qualities[row.tool].kind === 'exact' ? 'success--text' : 'text--secondary'">
                            {{ qualities[row.tool].text }}
                        </div>
                        <div
                            v-for="warning in warnings[row.tool]"
                            :key="warning"
                            class="text-caption warning--text mt-1">
                            <v-icon x-small color="warning">{{ mdiAlertOutline }}</v-icon>
                            {{ warning }}
                        </div>
                    </div>
                </div>
            </template>

            <div v-if="warningCount > 0 || purgeText" class="text-caption pt-1">
                <span v-if="warningCount > 0" class="warning--text mr-2">
                    {{ warningCount }} {{ warningCount === 1 ? 'punto da controllare' : 'punti da controllare' }}.
                </span>
                {{ purgeText }}
            </div>
            <v-alert v-if="readyCount === 0" dense text type="warning" class="mt-2 mb-0 text-body-2">
                Nessuno slot ACE è pronto. Il file viene stampato come da slicer.
            </v-alert>

            <div v-if="dryPlan.length" class="mt-2">
                <v-btn v-if="!confirmDry" x-small text color="primary" class="px-0" @click="confirmDry = true">
                    Prima essicca queste bobine…
                </v-btn>
                <v-alert v-else dense text type="info" class="mb-0 text-body-2">
                    <div v-for="line in dryLines" :key="line">{{ line }}</div>
                    <div class="mt-1">La stampa non parte. Riavviala quando gli essiccatori hanno finito.</div>
                    <div class="d-flex mt-1">
                        <v-spacer />
                        <v-btn x-small text @click="confirmDry = false">Annulla</v-btn>
                        <v-btn x-small color="primary" :disabled="!klipperReadyForGui" @click="dryFirst">
                            Avvia essiccazione
                        </v-btn>
                    </div>
                </v-alert>
            </div>
        </template>
    </v-card-text>
</template>

<script lang="ts">
import { Component, Mixins, Prop, Watch } from 'vue-property-decorator'
import {
    mdiAlertOutline,
    mdiChevronRight,
    mdiClose,
    mdiContentSave,
    mdiDotsVertical,
    mdiDragVertical,
    mdiFormatListBulleted,
    mdiMapOutline,
} from '@mdi/js'
import AceMixin from '@/components/mixins/ace'
import AceMappingView from '@/components/ace/AceMappingView.vue'
import { FileStateGcodefile } from '@/store/files/types'
import { AceDryPreset, AceSavedMapping, AceSourceRow, AceToolMapping } from '@/types/ace'
import {
    ACE_GRAMS_PER_MM,
    aceAutoMatch,
    aceDryPlan,
    aceFileRows,
    aceFormatMinutes,
    aceIsValidMapping,
    aceRowQuality,
    aceRowWarnings,
    aceToolMapCommand,
} from '@/plugins/aceHelpers'

// keeps the per-file mappings in the Moonraker database from growing without end
const MAX_FILE_MAPPINGS = 100

@Component({ components: { AceMappingView } })
export default class StartPrintDialogAce extends Mixins(AceMixin) {
    @Prop({ type: Object, required: true }) readonly file!: FileStateGcodefile
    /** Path of the file relative to the gcodes root. */
    @Prop({ type: String, required: true }) readonly filename!: string

    mdiAlertOutline = mdiAlertOutline
    mdiChevronRight = mdiChevronRight
    mdiClose = mdiClose
    mdiContentSave = mdiContentSave
    mdiDotsVertical = mdiDotsVertical
    mdiDragVertical = mdiDragVertical
    mdiFormatListBulleted = mdiFormatListBulleted
    mdiMapOutline = mdiMapOutline

    mapping: AceToolMapping = {}
    view: 'list' | 'map' = 'list'
    presetName = ''
    restored = false
    confirmDry = false
    dragFrom: number | null = null
    dragOver: number | null = null

    get ready(): boolean {
        return this.file.metadataPulled === true
    }

    get rows(): AceSourceRow[] {
        return aceFileRows(this.file)
    }

    get readyCount(): number {
        return this.aceSlotTargets.filter((s) => !s.disabled).length
    }

    get presets(): AceSavedMapping[] {
        return this.$store.state.gui.ace?.mapPresets ?? []
    }

    get fileMappings(): Record<string, AceToolMapping> {
        return this.$store.state.gui.ace?.fileMappings ?? {}
    }

    get warnings(): Record<number, string[]> {
        return Object.fromEntries(
            this.rows.map((row) => [row.tool, aceRowWarnings(row, this.rows, this.mapping, this.aceSlotTargets)])
        )
    }

    get qualities(): Record<number, ReturnType<typeof aceRowQuality>> {
        return Object.fromEntries(
            this.rows.map((row) => [row.tool, aceRowQuality(row, this.mapping, this.aceSlotTargets)])
        )
    }

    get warned(): Record<number, boolean> {
        return Object.fromEntries(this.rows.map((row) => [row.tool, (this.warnings[row.tool] ?? []).length > 0]))
    }

    get warningCount(): number {
        if (this.readyCount === 0) return 0
        return Object.values(this.warnings).reduce((total, list) => total + list.length, 0)
    }

    /** Purge per tool change from the [ace] section, when Klipper reports it. */
    get purgeText(): string {
        const settings = this.$store.state.printer.configfile?.settings?.ace ?? {}
        const length = Number(settings.default_color_change_purge_length)
        const multiplier = Number(settings.purge_multiplier ?? 1)
        if (!Number.isFinite(length) || length <= 0 || this.rows.length < 2) return ''

        const mm = length * (Number.isFinite(multiplier) ? multiplier : 1)
        const grams = Math.round(mm * ACE_GRAMS_PER_MM * 100) / 100
        return `Ogni cambio tool spurga circa ${Math.round(mm)} mm di filamento (≈ ${grams} g).`
    }

    get dryPlan(): { unit: number; preset: AceDryPreset; tools: number[] }[] {
        return aceDryPlan(this.rows, this.mapping, this.aceSlotTargets)
    }

    get dryLines(): string[] {
        return this.dryPlan.map((item) => {
            const tools = item.tools.map((t) => `T${t}`).join(', ')
            return `ACE ${item.unit + 1}: ${item.preset.temp}°C per ${aceFormatMinutes(item.preset.minutes)} (${tools})`
        })
    }

    @Watch('ready', { immediate: true })
    onReady(value: boolean): void {
        if (!value || Object.keys(this.mapping).length > 0) return

        const remembered = this.fileMappings[this.filename]
        if (remembered && aceIsValidMapping(this.rows, remembered, this.aceSlotTargets)) {
            this.mapping = { ...remembered }
            this.restored = true
            return
        }
        this.autoMatch()
    }

    rowSubtitle(row: AceSourceRow): string {
        const name = row.name || row.color.toUpperCase()
        return row.weight ? `${name} · ${row.weight} g` : name
    }

    autoMatch(): void {
        this.mapping = this.readyCount > 0 ? aceAutoMatch(this.rows, this.aceSlotTargets) : this.identity()
        this.restored = false
    }

    asSliced(): void {
        this.mapping = this.identity()
        this.restored = false
    }

    identity(): AceToolMapping {
        return Object.fromEntries(this.rows.map((row) => [row.tool, row.tool]))
    }

    setMapping(tool: number, target: number): void {
        this.mapping = { ...this.mapping, [tool]: target }
        this.restored = false
    }

    dragEnd(): void {
        this.dragFrom = null
        this.dragOver = null
    }

    /** Swap the spools of two rows. */
    dropOn(tool: number): void {
        const from = this.dragFrom
        this.dragEnd()
        if (from === null || from === tool) return
        this.mapping = { ...this.mapping, [from]: this.mapping[tool], [tool]: this.mapping[from] }
        this.restored = false
    }

    applyPreset(preset: AceSavedMapping): void {
        const merged = { ...this.mapping }
        for (const row of this.rows) {
            const target = preset.map[row.tool]
            if (this.aceSlotTargets.some((s) => !s.disabled && s.tool === target)) merged[row.tool] = target
        }
        this.mapping = merged
        this.restored = false
    }

    savePreset(): void {
        const name = this.presetName.trim()
        if (!name) return
        const presets = [...this.presets.filter((p) => p.name !== name), { name, map: { ...this.mapping } }]
        this.$store.dispatch('gui/saveSetting', { name: 'ace.mapPresets', value: presets })
        this.presetName = ''
    }

    deletePreset(preset: AceSavedMapping): void {
        const presets = this.presets.filter((p) => p.name !== preset.name)
        this.$store.dispatch('gui/saveSetting', { name: 'ace.mapPresets', value: presets })
    }

    dryFirst(): void {
        for (const item of this.dryPlan) {
            this.aceSend(
                `ACE_START_DRYING INSTANCE=${item.unit} TEMP=${item.preset.temp} DURATION=${item.preset.minutes}`,
                `ace_dry_${item.unit}`
            )
        }
        this.confirmDry = false
        this.$emit('close')
    }

    /**
     * The command to run before the print starts. Always sent, "as sliced" too, so a map embedded in the
     * file cannot override the choice. Remembers the choice for the file.
     */
    prepareStart(): string | null {
        if (!this.ready) return null

        const mapping = this.readyCount > 0 ? this.mapping : this.identity()
        const fileMappings = { ...this.fileMappings, [this.filename]: { ...mapping } }
        const keys = Object.keys(fileMappings)
        keys.slice(0, Math.max(0, keys.length - MAX_FILE_MAPPINGS)).forEach((key) => delete fileMappings[key])
        this.$store.dispatch('gui/saveSetting', { name: 'ace.fileMappings', value: fileMappings })

        return aceToolMapCommand(mapping, this.filename)
    }
}
</script>

<style scoped>
.ace-map-row + .ace-map-row {
    border-top: thin solid rgba(128, 128, 128, 0.2);
}

.ace-map-row--over {
    background-color: rgba(128, 128, 128, 0.18);
}

.ace-drag {
    cursor: grab;
}

.ace-map-source {
    width: 40%;
    min-width: 0;
}

.ace-map-target {
    min-width: 0;
}

.ace-dot {
    flex: 0 0 auto;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    border: 1px solid rgba(128, 128, 128, 0.7);
}

.ace-dot--small {
    width: 14px;
    height: 14px;
}
</style>
