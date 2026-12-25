import Vue from 'vue'
import Component from 'vue-class-component'
import { Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import {
    AceDryerStatus,
    AceFilament,
    AceInstanceState,
    AceLayout,
    AceManagerState,
    AceRunoutGroup,
    AceSlot,
    AceSlotTarget,
    AceUnit,
} from '@/types/ace'
import {
    aceNormalizeSlots,
    aceProfileForSku,
    aceSlotColor,
    aceSlotIsEmpty,
    aceSlotIsRfid,
    aceSlotMaterial,
    aceSortFilaments,
    aceTagPrefill,
} from '@/plugins/aceHelpers'

const isObject = (value: unknown): value is Record<string, unknown> =>
    value !== null && typeof value === 'object' && !Array.isArray(value)

// Dialogs shared by the dashboard panel and the ACE page; AceDialogs renders them once.
export const aceUi = Vue.observable({
    slot: { show: false, unit: 0, slot: 0 },
    library: { show: false, prefill: null as Partial<AceFilament> | null },
    cutterWizard: false,
    health: false,
    confirm: { show: false, title: '', text: '', gcode: '', loading: 'ace_command' },
})

@Component
export default class AceMixin extends Mixins(BaseMixin) {
    get aceManager(): AceManagerState | null {
        const ace = this.$store.state.printer.ace
        return isObject(ace) ? (ace as AceManagerState) : null
    }

    get aceExists(): boolean {
        return this.aceManager !== null
    }

    get aceEnablePinName(): string | null {
        return this.aceOutputPinName('ace_pro')
    }

    get aceEnabled(): boolean {
        const pin = this.aceEnablePinName ? this.$store.state.printer[`output_pin ${this.aceEnablePinName}`] : null
        if (pin && typeof pin.value === 'number') return pin.value >= 0.5
        return this.aceManager?.ace_pro_enabled === true
    }

    /** The external spool (fed straight to the toolhead with the ACE off) as a slot, unit -1. */
    get aceExternalSlot(): AceSlot | null {
        const ext = this.aceManager?.external_spool
        if (!ext || typeof ext.tool !== 'number') return null
        return { ...ext, index: 0, tool: ext.tool, status: ext.status || 'empty' }
    }

    get aceUnits(): AceUnit[] {
        const count = Math.max(1, Number(this.aceManager?.ace_instances) || 1)
        const units: AceUnit[] = []
        for (let index = 0; index < count; index++) {
            const state = this.$store.state.printer[`ace_instance_${index}`]
            units.push({ index, state: isObject(state) ? (state as AceInstanceState) : {} })
        }
        return units
    }

    get aceAllSlots(): { unit: AceUnit; slot: AceSlot }[] {
        return this.aceUnits.flatMap((unit) => this.aceUnitSlots(unit).map((slot) => ({ unit, slot })))
    }

    /** User-facing name of an ACE tool: its slot (1-based), not the T number. */
    aceToolLabel(tool: number | null | undefined): string {
        const entry = this.aceAllSlots.find(({ slot }) => slot.tool === tool)
        if (!entry) return `T${tool}`
        const slot = `Slot ${entry.slot.index + 1}`
        return this.aceUnits.length > 1 ? `ACE ${entry.unit.index + 1} ${slot}` : slot
    }

    get aceSlotTargets(): AceSlotTarget[] {
        return this.aceAllSlots.map(({ slot }) => {
            const empty = aceSlotIsEmpty(slot)
            const material = aceSlotMaterial(slot)
            const temp = slot.temp && !empty ? ` · ${slot.temp}°C` : ''
            return {
                tool: slot.tool,
                text: `${this.aceToolLabel(slot.tool)} · ${empty ? 'vuoto' : material}${temp}`,
                color: aceSlotColor(slot),
                type: empty ? '' : slot.material || material,
                disabled: empty,
                name: slot.custom_name,
                brand: slot.brand,
                runoutRank: this.aceRunoutRanks[slot.tool] ?? null,
                loaded: slot.tool === this.aceCurrentTool,
            }
        })
    }

    get aceRunoutGroups(): AceRunoutGroup[] {
        const groups = this.aceManager?.runout_groups
        return Array.isArray(groups) ? groups : []
    }

    /** Position of a tool in its group: the user's order or the emptiest spool first (K2 runout_rank). */
    get aceRunoutRanks(): Record<number, number> {
        const ranks: Record<number, number> = {}
        for (const group of this.aceRunoutGroups) {
            if (group.strategy !== 'manual_order' && group.strategy !== 'remaining_order') continue
            group.slots.forEach((tool, index) => (ranks[tool] = index))
        }
        return ranks
    }

    get aceCurrentTool(): number {
        const value = this.aceManager?.current_index
        return typeof value === 'number' ? value : -1
    }

    get aceFilamentPosition(): string {
        const value = this.$store.state.printer.save_variables?.variables?.ace_filament_pos
        return typeof value === 'string' ? value : 'unknown'
    }

    get aceToolchangeActive(): boolean {
        return this.aceManager?.toolchange_in_progress === true
    }

    get aceCanMove(): boolean {
        return this.klipperReadyForGui && this.aceEnabled && !this.printerIsPrinting && !this.aceToolchangeActive
    }

    get aceToolMapText(): string {
        return Object.entries(this.aceManager?.tool_map ?? {})
            .map(([from, to]) => `file T${from} → T${to}`)
            .join(', ')
    }

    /** The driver's filament library (system catalog and user profiles), custom profiles first. */
    get aceLibrary(): AceFilament[] {
        const filaments = this.aceManager?.filaments
        return isObject(filaments) ? aceSortFilaments(Object.values(filaments)) : []
    }

    get aceLayout(): AceLayout {
        return this.$store.state.gui.ace?.layout ?? 'grid'
    }

    get aceMacroVars(): Record<string, unknown> {
        const key = this.aceFindObject('gcode_macro _ace_vars')
        const vars = key ? this.$store.state.printer[key] : null
        return isObject(vars) ? vars : {}
    }

    /** The driver's CUT_TIP only cuts with the cutter variables set and cutter_enable on (tip-forming printers have neither). */
    get aceHasCutter(): boolean {
        const vars = this.aceMacroVars
        const enabled = String(vars.cutter_enable ?? true).toLowerCase() !== 'false'
        return enabled && Number.isFinite(Number(vars.cut_full_x ?? NaN)) && this.aceHasMacro('CUT_TIP')
    }

    get aceHasBasket(): boolean {
        const enabled = String(this.aceMacroVars.servo_enable ?? true).toLowerCase() !== 'false'
        return enabled && this.aceHasMacro('SERVO_TEST')
    }

    // Klipper keeps the case of config section names, so object lookups are case-insensitive.
    aceFindObject(lowerName: string): string | null {
        return Object.keys(this.$store.state.printer).find((k) => k.toLowerCase() === lowerName) ?? null
    }

    aceHasMacro(name: string): boolean {
        return this.aceFindObject(`gcode_macro ${name.toLowerCase()}`) !== null
    }

    aceOutputPinName(lowerName: string): string | null {
        const key = this.aceFindObject(`output_pin ${lowerName}`)
        return key ? key.substring('output_pin '.length) : null
    }

    aceUnitSlots(unit: AceUnit): AceSlot[] {
        return aceNormalizeSlots(unit.index, unit.state.slots)
    }

    aceUnitDryer(unit: AceUnit): AceDryerStatus {
        return unit.state.dryer_status ?? unit.state.dryer ?? { status: 'stop' }
    }

    aceUnitConnected(unit: AceUnit): boolean {
        return unit.state.connection_state === 'connected'
    }

    aceConnectionColor(unit: AceUnit): string | undefined {
        switch (unit.state.connection_state) {
            case 'connected':
                return 'success'
            case 'connecting':
            case 'initializing':
            case 'reconnecting':
                return 'warning'
            case 'disabled':
                return undefined
            default:
                return 'error'
        }
    }

    aceSlotIsEmpty(slot: AceSlot): boolean {
        return aceSlotIsEmpty(slot)
    }

    aceSlotIsRfid(slot: AceSlot): boolean {
        return aceSlotIsRfid(slot)
    }

    aceSlotColor(slot: AceSlot): string {
        return aceSlotColor(slot)
    }

    aceSlotMaterial(slot: AceSlot): string {
        return aceSlotMaterial(slot)
    }

    /** Library profile the driver applies for the slot's tag (same SKU matching as the driver). */
    aceRfidProfile(slot: AceSlot): AceFilament | null {
        return aceSlotIsRfid(slot) ? aceProfileForSku(this.aceLibrary, slot.sku) : null
    }

    aceRfidUnknown(slot: AceSlot): boolean {
        return aceSlotIsRfid(slot) && !!slot.sku && this.aceRfidProfile(slot) === null
    }

    /** Opens the library on a new profile prefilled from the tag. */
    aceAddTagToLibrary(slot: AceSlot): void {
        this.aceOpenLibrary(aceTagPrefill(slot))
    }

    aceOpenSlot(unit: number, slot: number): void {
        aceUi.slot = { show: true, unit, slot }
    }

    aceOpenLibrary(prefill: Partial<AceFilament> | null = null): void {
        aceUi.library = { show: true, prefill }
    }

    aceConfirm(title: string, text: string, gcode: string, loading = 'ace_command'): void {
        aceUi.confirm = { show: true, title, text, gcode, loading }
    }

    get aceCanUnload(): boolean {
        return this.aceCanMove && this.aceCurrentTool >= 0
    }

    aceUnloadCurrent(): void {
        this.aceConfirm(
            'Scarica tool',
            `Scaricare T${this.aceCurrentTool} riportandolo nell'ACE?`,
            'ACE_CHANGE_TOOL TOOL=-1',
            'ace_unload'
        )
    }

    /** Units whose firmware reads RFID tags on demand (OpenACE scan jobs). */
    get aceRfidScanUnits(): AceUnit[] {
        return this.aceUnits.filter((unit) => !!unit.state.firmware_features?.fa_rfid_scan_jobs)
    }

    // The firmware refuses a scan it cannot do safely (e.g. a loaded slot on the shared path), so only these block it.
    get aceCanRfidScan(): boolean {
        return this.klipperReadyForGui && !this.printerIsPrinting
    }

    aceScanAllRfid(): void {
        const gcode = this.aceRfidScanUnits.map((unit) => `ACE_SCAN_RFID INSTANCE=${unit.index} ALL=1`).join('\n')
        if (gcode) this.aceSend(gcode, 'ace_rfid_scan')
    }

    aceSend(gcode: string, loading = 'ace_command'): void {
        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode }, { loading })
    }

    aceSetPin(pin: string, on: boolean): void {
        this.aceSend(`SET_PIN PIN=${pin} VALUE=${on ? 1 : 0}`, `ace_pin_${pin}`)
    }
}
