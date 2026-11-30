import {
    AceDryerStatus,
    AceDryPreset,
    AceFilament,
    AceSlot,
    AceSlotTarget,
    AceSourceRow,
    AceToolMapping,
} from '@/types/ace'

export const ACE_SLOTS_PER_UNIT = 4
const EMPTY_SLOT_COLOR = '#5A5A5A'
// 1.75 mm PLA weighs about 3 g per metre
export const ACE_GRAMS_PER_MM = 0.003

// Drying presets of the driver's Fluidd panel. The ACE heater tops out at 65 °C.
export const ACE_DRY_PRESETS: AceDryPreset[] = [
    { id: 'pla', label: 'PLA', temp: 45, minutes: 240, materials: ['PLA', 'PLA+', 'PLA-CF', 'PVA'] },
    { id: 'petg', label: 'PETG', temp: 55, minutes: 360, materials: ['PETG', 'PETG-CF'] },
    { id: 'abs', label: 'ABS / ASA', temp: 65, minutes: 360, materials: ['ABS', 'ASA', 'HIPS', 'PC'] },
    { id: 'tpu', label: 'TPU', temp: 50, minutes: 360, materials: ['TPU'] },
    { id: 'pa', label: 'Nylon (PA)', temp: 65, minutes: 480, materials: ['PA', 'PA-CF', 'NYLON'] },
]

export const ACE_MATERIALS = [
    'PLA',
    'PLA+',
    'PLA Matte',
    'PLA Silk',
    'PLA-CF',
    'PETG',
    'PETG-CF',
    'ABS',
    'ASA',
    'TPU',
    'PA',
    'PA-CF',
    'PC',
    'PVA',
    'HIPS',
]

// Nozzle temperatures proposed for a material typed by hand (the user can change them).
const MATERIAL_TEMPS: Record<string, number> = {
    PLA: 210,
    'PLA+': 215,
    'PLA MATTE': 210,
    'PLA SILK': 215,
    'PLA-CF': 220,
    PETG: 240,
    'PETG-CF': 250,
    ABS: 250,
    ASA: 255,
    TPU: 225,
    PA: 260,
    'PA-CF': 270,
    PC: 270,
    PVA: 200,
    HIPS: 230,
}

export function aceDefaultTemp(material: string | undefined): number {
    return MATERIAL_TEMPS[(material ?? '').trim().toUpperCase()] ?? 210
}

export function aceRgbToHex(color: number[] | undefined): string {
    if (!Array.isArray(color) || color.length < 3) return '#000000'
    const hex = color
        .slice(0, 3)
        .map((c) =>
            Math.max(0, Math.min(255, Math.round(Number(c) || 0)))
                .toString(16)
                .padStart(2, '0')
        )
        .join('')
    return `#${hex}`.toUpperCase()
}

/** "#RRGGBB" -> "R,G,B" as ACE_SET_SLOT COLOR expects. */
export function aceHexToRgbParam(hex: string): string {
    const m = /^#?([0-9a-f]{6})$/i.exec((hex ?? '').trim())
    if (!m) return '0,0,0'
    const v = parseInt(m[1], 16)
    return `${(v >> 16) & 255},${(v >> 8) & 255},${v & 255}`
}

/** G-code parameter values cannot hold spaces or quotes: keep them readable with underscores. */
export function aceParamValue(value: string | undefined): string {
    return (value ?? '')
        .trim()
        .replace(/["'=\s]+/g, '_')
        .replace(/_+/g, '_')
}

/** Klipper ends a line at ";" and a quoted value at '"', so neither can be sent. */
function aceQuotedValue(value: string): string {
    return `"${value.replace(/[";\r\n]/g, '')}"`
}

export function aceSetSlotCommand(
    tool: number,
    entry: { material: string; color: string; temp: number; preset?: string }
): string {
    const temp = Math.round(Number(entry.temp))
    if (!Number.isFinite(temp) || temp < 1 || temp > 300) throw new Error('Temperature must be 1-300 °C')
    const material = aceParamValue(entry.material)
    if (!material) throw new Error('Material is required')
    let cmd = `ACE_SET_SLOT T=${tool} MATERIAL="${material}" COLOR="${aceHexToRgbParam(entry.color)}" TEMP=${temp}`
    const preset = (entry.preset ?? '').trim().replace(/["\\;]/g, '')
    if (preset) cmd += ` FILAMENT_SETTINGS_ID="${preset}"`
    return cmd
}

/** The four slots of a unit, filled in when the driver has not reported them yet. */
export function aceNormalizeSlots(unitIndex: number, slots: Partial<AceSlot>[] | undefined): AceSlot[] {
    const list = Array.isArray(slots) ? slots : []
    const result: AceSlot[] = []
    for (let index = 0; index < ACE_SLOTS_PER_UNIT; index++) {
        const slot = list.find((s) => s?.index === index)
        result.push({ status: 'unknown', ...slot, index, tool: slot?.tool ?? unitIndex * ACE_SLOTS_PER_UNIT + index })
    }
    return result
}

export function aceSlotIsEmpty(slot: Pick<AceSlot, 'status'>): boolean {
    return slot.status === 'empty'
}

export function aceSlotIsRfid(slot: Pick<AceSlot, 'rfid'>): boolean {
    return slot.rfid === true || slot.rfid === 1 || slot.rfid === 2
}

export function aceSlotColor(slot: Pick<AceSlot, 'status' | 'color'>): string {
    if (aceSlotIsEmpty(slot) || !Array.isArray(slot.color) || slot.color.length < 3) return EMPTY_SLOT_COLOR
    return aceRgbToHex(slot.color)
}

export function aceSlotMaterial(slot: Pick<AceSlot, 'status' | 'material' | 'custom_name'>): string {
    return slot.custom_name || slot.material || (aceSlotIsEmpty(slot) ? '' : 'Unknown')
}

/** Slot statuses that mean the ACE is moving filament in that slot. */
export function aceSlotBusy(status: string): boolean {
    return ['feeding', 'unwinding', 'shifting', 'preload', 'identifying'].includes(status)
}

export type AceDryerState = 'drying' | 'idle' | 'error'

// ACE firmware reports e.g. PTC_err / NTC_err when the heater or its sensor fails.
export function aceDryerState(dryer: AceDryerStatus | undefined): AceDryerState {
    const status = (dryer?.status ?? '').toLowerCase()
    if (status === 'drying') return 'drying'
    if (['', 'stop', 'stopped', 'idle', 'unknown'].includes(status)) return 'idle'
    return 'error'
}

/**
 * Remaining drying time in seconds. ACE firmware reports seconds or minutes; anything larger than the
 * requested duration must be seconds.
 * shortcut: in the last `duration` seconds a seconds-reporting unit reads as minutes; needs a unit flag from the driver.
 */
// ACE units seen reporting remain_time in seconds. Once a unit shows a value above the duration in
// minutes it cannot be minutes, so its last minutes (remain <= duration) are not taken for minutes.
const aceSecondsUnits = new Set<number>()

export function aceDryerRemainSeconds(dryer: AceDryerStatus | undefined, instance?: number): number {
    if (aceDryerState(dryer) !== 'drying') return 0
    const remain = Math.max(0, Number(dryer?.remain_time) || 0)
    const duration = Number(dryer?.duration) || 0
    if (duration > 0 && remain > duration + 1 && instance !== undefined) aceSecondsUnits.add(instance)
    if (instance !== undefined && aceSecondsUnits.has(instance)) return remain
    if (duration > 0) return remain > duration + 1 ? remain : remain * 60
    return remain < 1000 ? remain * 60 : remain
}

export function aceFormatDuration(seconds: number): string {
    const s = Math.max(0, Math.round(seconds))
    const h = Math.floor(s / 3600)
    const m = Math.floor((s % 3600) / 60)
    return h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`
}

export function aceFormatMinutes(minutes: number): string {
    if (minutes < 60) return `${minutes} min`
    const hours = Math.floor(minutes / 60)
    const rest = minutes % 60
    return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`
}

export function aceNormalizeMaterial(value: string | undefined): string {
    return (value ?? '')
        .toUpperCase()
        .replace(/[\s_]+/g, '')
        .replace(/^PA(?=$|[-+])/, 'NYLON')
}

/** Exact material first, then the longest known material the name starts with ("PLA Matte" -> PLA). */
export function aceDryPresetFor(material: string | undefined): AceDryPreset | null {
    const key = (material ?? '').toUpperCase().replace(/[\s_]+/g, '')
    if (!key) return null
    const exact = ACE_DRY_PRESETS.find((p) => p.materials.includes(key))
    if (exact) return exact

    let best: AceDryPreset | null = null
    let bestLength = 0
    for (const preset of ACE_DRY_PRESETS) {
        for (const m of preset.materials) {
            if (key.startsWith(m) && m.length > bestLength) {
                best = preset
                bestLength = m.length
            }
        }
    }
    return best
}

/** The gentlest preset that is safe for every given material. */
export function aceGentlestPreset(materials: (string | undefined)[]): AceDryPreset | null {
    const presets = materials.map(aceDryPresetFor).filter((p): p is AceDryPreset => p !== null)
    return presets.sort((a, b) => a.temp - b.temp)[0] ?? null
}

export function aceNormalizeSku(sku: string | undefined): string {
    return (sku ?? '').trim().toUpperCase()
}

/** Library profile that claims the RFID SKU of a slot. */
export function aceFindBySku(library: AceFilament[], sku: string | undefined): AceFilament | null {
    const key = aceNormalizeSku(sku)
    if (!key) return null
    return library.find((f) => (f.rfidSkus ?? []).some((s) => aceNormalizeSku(s) === key)) ?? null
}

/** True when the slot does not already hold what the profile would set. */
export function aceSlotDiffersFrom(slot: AceSlot, profile: AceFilament): boolean {
    return (
        aceParamValue(slot.material) !== aceParamValue(profile.material) ||
        Number(slot.temp) !== Number(profile.temp) ||
        aceRgbToHex(slot.color) !== (profile.color ?? '').toUpperCase() ||
        (slot.custom_name ?? '') !== (profile.preset ?? '')
    )
}

export function aceFilamentLabel(f: Pick<AceFilament, 'brand' | 'name' | 'material'>): string {
    return [f.brand, f.name || f.material].filter((s) => (s ?? '').trim()).join(' ')
}

export function aceNewFilamentId(library: AceFilament[]): string {
    let n = library.length + 1
    const ids = new Set(library.map((f) => f.id))
    while (ids.has(`f${n}`)) n++
    return `f${n}`
}

function hexToRgb(hex: string): [number, number, number] | null {
    const match = /^#?([0-9a-f]{6})/i.exec((hex ?? '').trim())
    if (!match) return null
    const value = parseInt(match[1], 16)
    return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}

/** Rough perceptual RGB distance (0 = same, ~765 = opposite). */
export function aceColorDistance(a: string, b: string): number {
    const ca = hexToRgb(a)
    const cb = hexToRgb(b)
    if (!ca || !cb) return 400

    const rMean = (ca[0] + cb[0]) / 2
    const dr = ca[0] - cb[0]
    const dg = ca[1] - cb[1]
    const db = ca[2] - cb[2]
    return Math.sqrt((2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db)
}

/** Moonraker reports filament_type / filament_name as "PLA;PETG" strings, some slicers as arrays. */
function metaList(value: unknown): string[] {
    if (Array.isArray(value)) return value.map((v) => String(v ?? ''))
    if (typeof value === 'string' && value !== '') return value.split(';').map((v) => v.trim())
    return []
}

interface AceFileMeta {
    referenced_tools?: number[]
    filament_colors?: string[]
    filament_type?: string | string[]
    filament_name?: string | string[]
    filament_weights?: number[]
}

/** The filaments the sliced file uses, one row per gcode tool. */
export function aceFileRows(meta: AceFileMeta): AceSourceRow[] {
    const colors = metaList(meta.filament_colors)
    const types = metaList(meta.filament_type)
    const names = metaList(meta.filament_name)
    const weights = Array.isArray(meta.filament_weights) ? meta.filament_weights : []
    const pick = (list: string[], index: number) => list[index] ?? (list.length === 1 ? list[0] : '')

    let tools: number[]
    if (Array.isArray(meta.referenced_tools) && meta.referenced_tools.length > 0) {
        tools = [...meta.referenced_tools].sort((a, b) => a - b)
    } else {
        tools = weights.map((w, i) => (w > 0 ? i : -1)).filter((i) => i >= 0)
        if (tools.length === 0) tools = colors.length > 1 ? colors.map((_, i) => i) : [0]
    }

    return tools.map((tool) => ({
        tool,
        color: pick(colors, tool),
        type: pick(types, tool),
        name: pick(names, tool),
        weight: Math.round(Number(weights[tool] ?? 0)),
    }))
}

/**
 * Lower is better. Colour decides first (distance in steps of 12, so near-identical colours tie); the
 * filament type only breaks that tie. The raw distance is a last tiebreaker.
 */
function matchScore(row: AceSourceRow, slot: AceSlotTarget): number {
    const typeMatch = !row.type || aceNormalizeMaterial(row.type) === aceNormalizeMaterial(slot.type)
    const distance = row.color ? aceColorDistance(row.color, slot.color) : 0
    return Math.floor(distance / 12) * 10 + (typeMatch ? 0 : 5) + distance / 1000
}

/** Best ready spool for every filament, each spool used once while possible. */
export function aceAutoMatch(rows: AceSourceRow[], slots: AceSlotTarget[]): AceToolMapping {
    const ready = slots.filter((s) => !s.disabled)
    const used = new Set<number>()
    const mapping: AceToolMapping = {}
    const cost = (row: AceSourceRow, slot: AceSlotTarget) =>
        matchScore(row, slot) + (used.has(slot.tool) ? 1000 : 0) + (slot.tool === row.tool ? -1 : 0)

    for (const row of rows) {
        const best = [...ready].sort((a, b) => cost(row, a) - cost(row, b))[0]?.tool ?? row.tool
        mapping[row.tool] = best
        used.add(best)
    }
    return mapping
}

export function aceRowWarnings(
    row: AceSourceRow,
    rows: AceSourceRow[],
    mapping: AceToolMapping,
    slots: AceSlotTarget[]
): string[] {
    const target = mapping[row.tool]
    const slot = slots.find((s) => s.tool === target)
    if (!slot || slot.disabled) return ['This slot is empty.']

    const warnings: string[] = []
    if (row.type && aceNormalizeMaterial(row.type) !== aceNormalizeMaterial(slot.type)) {
        warnings.push(`Sliced for ${row.type}, spool is ${slot.type || 'unknown'}.`)
    }
    if (row.color && aceColorDistance(row.color, slot.color) > 250) {
        warnings.push('Color differs from the sliced color.')
    }
    const shared = rows.filter((other) => other.tool !== row.tool && mapping[other.tool] === target)
    if (shared.length > 0) warnings.push(`Same spool as ${shared.map((o) => `T${o.tool}`).join(', ')}.`)
    return warnings
}

/** "0:2,1:3" for ACE_SET_TOOL_MAP, identity entries left out. */
export function aceMapString(mapping: AceToolMapping): string {
    return Object.entries(mapping)
        .filter(([from, to]) => Number(from) !== to)
        .map(([from, to]) => `${from}:${to}`)
        .join(',')
}

/** Same file test as the driver's tool_map._same_file (paths may differ in their directories). */
export function aceSameFile(a: string | undefined, b: string | undefined): boolean {
    const x = (a ?? '').replace(/^\/+|\/+$/g, '')
    const y = (b ?? '').replace(/^\/+|\/+$/g, '')
    if (!x || !y) return false
    return x === y || x.endsWith('/' + y) || y.endsWith('/' + x)
}

/** The driver (1.1.2+) matches FILE= by file name, so only the name is sent. */
export function aceToolMapCommand(mapping: AceToolMapping, filename: string): string {
    const name = filename.split('/').pop() ?? filename
    return `ACE_SET_TOOL_MAP MAP=${aceMapString(mapping)} FILE=${aceQuotedValue(name)}`
}

export function aceIsValidMapping(rows: AceSourceRow[], mapping: AceToolMapping, slots: AceSlotTarget[]): boolean {
    return rows.every((row) => slots.some((s) => !s.disabled && s.tool === mapping[row.tool]))
}

/** One drying job per ACE unit that holds a spool this file will use, at the gentlest temperature. */
export function aceDryPlan(
    rows: AceSourceRow[],
    mapping: AceToolMapping,
    slots: AceSlotTarget[]
): { unit: number; preset: AceDryPreset; tools: number[] }[] {
    const plan = new Map<number, { preset: AceDryPreset; tools: number[] }>()

    for (const row of rows) {
        const slot = slots.find((s) => s.tool === mapping[row.tool])
        if (!slot || slot.disabled) continue
        const preset = aceDryPresetFor(slot.type)
        if (!preset) continue

        const unit = Math.floor(slot.tool / ACE_SLOTS_PER_UNIT)
        const current = plan.get(unit)
        if (!current) {
            plan.set(unit, { preset, tools: [slot.tool] })
            continue
        }
        if (!current.tools.includes(slot.tool)) current.tools.push(slot.tool)
        if (preset.temp < current.preset.temp) current.preset = preset
    }

    return [...plan.entries()].map(([unit, value]) => ({ unit, ...value }))
}
