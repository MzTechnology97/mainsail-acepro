import {
    AceDryerStatus,
    AceDryPreset,
    AceFilament,
    AceLegacyFilament,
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

/**
 * Klipper cuts a command at an unquoted '#', '*' or ';' and splits the rest with shlex, so user text
 * loses those, double quotes, backslashes and line breaks.
 */
export function aceCleanText(value: unknown): string {
    return String(value ?? '')
        .replace(/["\\;#*\r\n]/g, '')
        .trim()
}

/** A G-code parameter value in double quotes, safe for spaces. */
export function aceQuote(value: unknown): string {
    return `"${aceCleanText(value)}"`
}

export function aceSetSlotCommand(
    tool: number,
    entry: { material: string; color: string; temp: number; preset?: string }
): string {
    const temp = Math.round(Number(entry.temp))
    if (!Number.isFinite(temp) || temp < 1 || temp > 300) throw new Error('La temperatura deve essere 1-300 °C')
    const material = aceCleanText(aceParamValue(entry.material))
    if (!material) throw new Error('Il materiale è obbligatorio')
    let cmd = `ACE_SET_SLOT T=${tool} MATERIAL="${material}" COLOR="${aceHexToRgbParam(entry.color)}" TEMP=${temp}`
    const preset = aceCleanText(entry.preset)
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

/** Relative luminance (WCAG) of a #rrggbb colour; grey when it is not one. */
function aceColorLuminance(color: string): number {
    const hex = /^#[0-9a-f]{6}$/i.test(color) ? color.slice(1) : '808080'
    const [r, g, b] = [0, 2, 4].map((offset) => {
        const channel = parseInt(hex.slice(offset, offset + 2), 16) / 255
        return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Contrast outline so a black or white filament stays visible on any theme (K2 OpenHost colorOutline). */
export function aceColorOutline(color: string): string {
    const luminance = aceColorLuminance(color)
    if (luminance < 0.03) return 'rgba(255, 255, 255, 0.45)'
    if (luminance > 0.8) return 'rgba(0, 0, 0, 0.35)'
    return 'transparent'
}

/** Thin line on a spool's own edges: dark on light filaments (white, cream, pastel), light on the others. */
export function aceColorEdge(color: string): string {
    return aceColorLuminance(color) > 0.45 ? 'rgba(0, 0, 0, 0.55)' : 'rgba(255, 255, 255, 0.18)'
}

export function aceSlotMaterial(slot: Pick<AceSlot, 'status' | 'material' | 'custom_name'>): string {
    return slot.custom_name || slot.material || (aceSlotIsEmpty(slot) ? '' : 'Sconosciuto')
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

/** True for the read-only profiles of the driver's catalog. */
export function aceIsSystem(filament: Pick<AceFilament, 'source'>): boolean {
    return filament.source === 'system'
}

/** Where a library profile comes from, as shown on badges and in profile lists. */
export function aceFilamentSource(filament: Pick<AceFilament, 'source'>): { text: string; title: string } {
    if (filament.source === 'system') return { text: 'Sistema', title: 'Catalogo di sistema, sola lettura' }
    if (filament.source === 'import') return { text: 'Importato', title: 'Importato da un altro database' }
    if (filament.source === 'rfid') {
        return { text: 'Da tag RFID', title: 'Registrato automaticamente alla lettura del tag' }
    }
    return { text: 'Personalizzato', title: 'Creato nella libreria' }
}

/** Custom profiles first, then the system catalog, each by brand and name. */
export function aceSortFilaments(filaments: AceFilament[]): AceFilament[] {
    return [...filaments].sort((a, b) => {
        if (aceIsSystem(a) !== aceIsSystem(b)) return aceIsSystem(a) ? 1 : -1
        const brand = (a.brand ?? '').localeCompare(b.brand ?? '')
        return brand || (a.name || a.id).localeCompare(b.name || b.id)
    })
}

/**
 * Library profile for a tag SKU, as the driver picks it: exact match on ID, RFID codes or aliases
 * (user profiles before system ones), else the series before the first '-' on RFID codes ("A00-K1" -> "A00").
 */
export function aceProfileForSku(filaments: AceFilament[], sku: string | undefined): AceFilament | null {
    const key = aceNormalizeSku(sku)
    if (!key) return null
    const ordered = [...filaments.filter((f) => !aceIsSystem(f)), ...filaments.filter(aceIsSystem)]
    const has = (list: string[] | undefined, code: string) => (list ?? []).some((c) => aceNormalizeSku(c) === code)
    const exact = ordered.find((f) => aceNormalizeSku(f.id) === key || has(f.rfid_codes, key) || has(f.aliases, key))
    if (exact) return exact
    const series = key.split('-')[0]
    return series && series !== key ? (ordered.find((f) => has(f.rfid_codes, series)) ?? null) : null
}

// The IDs of new profiles stay within characters that need no quoting in G-code.
const FILAMENT_ID_RE = /^[A-Z0-9_.+-]{1,64}$/

export function aceNormalizeFilamentId(value: unknown): string {
    return String(value ?? '')
        .trim()
        .toUpperCase()
}

export function aceFilamentIdValid(value: unknown): boolean {
    return FILAMENT_ID_RE.test(aceNormalizeFilamentId(value))
}

/** First free user ID: U0001, U0002, ... */
export function aceSuggestFilamentId(usedIds: Iterable<string>): string {
    const used = new Set([...usedIds].map(aceNormalizeFilamentId))
    for (let n = 1; n <= 9999; n++) {
        const id = `U${String(n).padStart(4, '0')}`
        if (!used.has(id)) return id
    }
    return `U${Date.now()}`
}

export function aceValidNumber(value: unknown): boolean {
    return value !== null && value !== '' && value !== undefined && Number.isFinite(Number(value))
}

/** Fields of ACE_FILAMENT_SET: undefined leaves a field as it is, null or '' clears it. */
export interface AceFilamentFields {
    material?: string
    color?: string // #RRGGBB, '' clears it
    brand?: string
    name?: string
    target_temp?: number | null
    min_temp?: number | null
    max_temp?: number | null
    bed_temp?: number | null
    pressure_advance?: number | null
    max_flow?: number | null
    nominal_length_m?: number | null
    nominal_weight_g?: number | null
    rfid_codes?: string[]
    aliases?: string[]
    spoolman_id?: number | null
    orca_id?: string
}

function numberParam(value: unknown, digits: number): string {
    return aceValidNumber(value) ? String(Number(Number(value).toFixed(digits))) : ''
}

/** "A00,A01-K1": upper case, without separators the driver would split on. */
function codeList(values: string[]): string {
    const codes = values.map((v) => aceNormalizeSku(aceCleanText(v)).replace(/[\s,=']+/g, '')).filter(Boolean)
    return [...new Set(codes)].join(',')
}

/** ACE_FILAMENT_SET for a user profile; only the given fields change. */
export function aceFilamentSetCommand(id: string, fields: AceFilamentFields): string {
    const key = aceNormalizeFilamentId(id)
    if (!aceFilamentIdValid(key)) throw new Error('ID non valido: solo lettere, cifre e . _ + - (max 64)')
    const parts = [`ACE_FILAMENT_SET ID=${key}`]
    const text = (name: string, value: string | undefined) => {
        if (value !== undefined) parts.push(`${name}=${aceQuote(value)}`)
    }
    const num = (name: string, value: number | null | undefined, digits: number) => {
        if (value !== undefined) parts.push(`${name}=${numberParam(value, digits)}`)
    }
    text('MATERIAL', fields.material)
    if (fields.color !== undefined) {
        const hex = /^#?([0-9a-f]{6})$/i.exec((fields.color ?? '').trim())
        parts.push(`COLOR=${hex ? hex[1].toUpperCase() : ''}`)
    }
    text('BRAND', fields.brand)
    text('NAME', fields.name)
    num('TEMP', fields.target_temp, 0)
    num('MIN_TEMP', fields.min_temp, 0)
    num('MAX_TEMP', fields.max_temp, 0)
    num('BED_TEMP', fields.bed_temp, 0)
    num('PA', fields.pressure_advance, 4)
    num('MAX_FLOW', fields.max_flow, 2)
    num('LENGTH', fields.nominal_length_m, 1)
    if (fields.rfid_codes !== undefined) parts.push(`RFID_CODES=${aceQuote(codeList(fields.rfid_codes))}`)
    if (fields.aliases !== undefined) parts.push(`ALIASES=${aceQuote(codeList(fields.aliases))}`)
    num('SPOOLMAN_ID', fields.spoolman_id, 0)
    text('ORCA_ID', fields.orca_id)
    parts.push('SOURCE=user')
    return parts.join(' ')
}

export function aceFilamentDeleteCommand(id: string): string {
    return `ACE_FILAMENT_DELETE ID=${aceQuote(aceNormalizeFilamentId(id))}`
}

/** ACE_SLOT_ASSIGN: a library profile on a slot, with the colour of this spool and optionally its tag. */
export function aceSlotAssignCommand(tool: number, id: string, color?: string, linkTag = false): string {
    let cmd = `ACE_SLOT_ASSIGN T=${tool} ID=${aceQuote(aceNormalizeFilamentId(id))}`
    const hex = /^#?([0-9a-f]{6})$/i.exec((color ?? '').trim())
    if (hex) cmd += ` COLOR=${hex[1].toUpperCase()}`
    if (linkTag) cmd += ' LINK_TAG=1'
    return cmd
}

function plausibleNozzle(value: unknown): number | null {
    const temp = Number(value)
    return aceValidNumber(value) && temp >= 150 && temp <= 350 ? Math.round(temp) : null
}

/** A new profile prefilled from an unknown RFID tag (the ACE decodes some tag temperatures wrongly). */
export function aceTagPrefill(slot: AceSlot): Partial<AceFilament> {
    const known = !!slot.material && !['UNKNOWN', 'SCONOSCIUTO'].includes(slot.material.toUpperCase())
    return {
        brand: slot.brand ?? '',
        name: slot.name ?? '',
        material: known ? slot.material : 'PLA',
        color: aceRgbToHex(slot.color),
        rfid_codes: slot.sku ? [aceNormalizeSku(slot.sku)] : [],
        target_temp: plausibleNozzle(slot.temp),
        min_temp: plausibleNozzle(slot.extruder_temp?.min),
        max_temp: plausibleNozzle(slot.extruder_temp?.max),
    }
}

/** ACE_FILAMENT_SET for each profile of the old Mainsail library, under new U#### IDs. */
export function aceMigrationCommands(legacy: AceLegacyFilament[], usedIds: string[]): string[] {
    const used = [...usedIds]
    const optional = (value: unknown) => (aceValidNumber(value) ? Number(value) : undefined)
    return legacy
        .filter((f) => (f?.material ?? '').trim())
        .map((f) => {
            const id = aceSuggestFilamentId(used)
            used.push(id)
            return aceFilamentSetCommand(id, {
                material: f.material,
                color: f.color,
                brand: f.brand ?? '',
                name: f.name || f.material,
                target_temp: optional(f.temp),
                min_temp: optional(f.minTemp),
                max_temp: optional(f.maxTemp),
                pressure_advance: optional(f.pressureAdvance),
                max_flow: optional(f.maxFlow),
                nominal_length_m: optional(f.nominalLengthM),
                rfid_codes: f.rfidSkus ?? [],
            })
        })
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

// Print-start matching, ported from kalico-k2pro box_auto_mapping.py (K2-OpenHost).

function materialKey(value: string | undefined): string {
    const key = (value ?? '')
        .trim()
        .toUpperCase()
        .replace(/[\s_-]+/g, '')
    // the panel shows "Sconosciuto" for a slot without material: as good as empty
    return key === 'UNKNOWN' || key === 'SCONOSCIUTO' ? '' : key
}

function materialFamily(value: string | undefined): string {
    return /^[A-Z]+/.exec((value ?? '').trim().toUpperCase())?.[0] ?? ''
}

// Reinforcing fillers change how a filament prints, so PETG and PETG-CF are not interchangeable.
const FILLERS = ['CF', 'GF', 'KF', 'AF']

function materialFillers(value: string | undefined): string {
    const tokens = (value ?? '')
        .trim()
        .toUpperCase()
        .split(/[^A-Z0-9]+/)
    return [...new Set(tokens.slice(1).filter((t) => FILLERS.includes(t)))].sort().join(',')
}

/** 0 same material, 0.05 close (unknown side, or same family and fillers), null no match. */
export function aceMaterialCost(a: string | undefined, b: string | undefined): number | null {
    const x = materialKey(a)
    const y = materialKey(b)
    if (!x || !y) return 0.05
    if (x === y) return 0
    const family = materialFamily(a)
    if (!family || family !== materialFamily(b)) return null
    // never a base material on its filled variant (or the reverse)
    if (materialFillers(a) !== materialFillers(b)) return null
    return 0.05
}

/** Same family with different fillers, e.g. PETG and PETG-CF. */
export function aceIsMaterialVariant(a: string | undefined, b: string | undefined): boolean {
    const family = materialFamily(a)
    return !!family && family === materialFamily(b) && materialFillers(a) !== materialFillers(b)
}

function oklab(color: string | undefined): [number, number, number] | null {
    const m = /^#?([0-9a-f]{6})(?:[0-9a-f]{2})?$/i.exec((color ?? '').trim())
    if (!m) return null
    const v = parseInt(m[1], 16)
    const [r, g, b] = [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((c) => {
        const x = c / 255
        return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
    })
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
    const m2 = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
    return [
        0.2104542553 * l + 0.793617785 * m2 - 0.0040720468 * s,
        1.9779984951 * l - 2.428592205 * m2 + 0.4505937099 * s,
        0.0259040371 * l + 0.7827717662 * m2 - 0.808675766 * s,
    ]
}

/** OKLab distance (lightness halved); null when both are coloured with hues >10° apart, or too far apart. */
export function aceColorCost(first: string | undefined, second: string | undefined): number | null {
    const a = oklab(first)
    const b = oklab(second)
    if (!a || !b) return null
    if (Math.hypot(a[1], a[2]) >= 0.05 && Math.hypot(b[1], b[2]) >= 0.05) {
        const hue = (Math.abs(Math.atan2(a[2], a[1]) - Math.atan2(b[2], b[1])) * 180) / Math.PI
        if (Math.min(hue, 360 - hue) > 10) return null
    }
    const distance = Math.sqrt(((a[0] - b[0]) / 2) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2)
    return distance <= 0.12 ? distance : null
}

function sameName(a: string | undefined, b: string | undefined): boolean {
    const x = materialKey(a)
    return !!x && x === materialKey(b)
}

function compareTuples(a: number[], b: number[]): number {
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]
    return 0
}

/**
 * Best ready spool for every sliced filament (K2 suggest_mapping). Material and colour must both match,
 * or the material plus the exact slicer preset name; a filament without such a spool stays unmapped.
 * Equal spools: the brand of the sliced preset first, then the user's runout order.
 * Each spool is used once while possible, then shared.
 */
export function aceAutoMatch(rows: AceSourceRow[], slots: AceSlotTarget[]): AceToolMapping {
    const ready = slots.filter((s) => !s.disabled)
    // [bucket, score, other brand, no rank, rank, slot != tool, slot, tool]
    const candidates: number[][] = []
    for (const row of rows) {
        for (const slot of ready) {
            const material = aceMaterialCost(row.type, slot.type)
            if (material === null) continue
            const color = aceColorCost(row.color, slot.color)
            const nameExact = sameName(row.name, slot.name)
            const generic = materialKey(slot.brand) === 'GENERIC' || materialKey(slot.name).startsWith('GENERIC')
            let bucket: number
            let score: number
            if (color !== null) {
                bucket = 0
                score = material + color + (nameExact ? -0.04 : generic ? 0.01 : 0.03)
            } else if (nameExact) {
                bucket = 1
                score = 0.2 + material
            } else continue
            const rank = slot.runoutRank ?? null
            // shortcut: the brand is read from the preset name (OrcaSlicer names start with the vendor);
            // Moonraker's metadata has no filament_vendor
            const brand = materialKey(slot.brand)
            candidates.push([
                bucket,
                score,
                brand && materialKey(row.name).startsWith(brand) ? 0 : 1,
                rank === null ? 1 : 0,
                rank ?? 0,
                slot.tool !== row.tool ? 1 : 0,
                slot.tool,
                row.tool,
            ])
        }
    }
    candidates.sort(compareTuples)

    const mapping: AceToolMapping = {}
    const used = new Set<number>()
    for (const shared of [false, true]) {
        for (const c of candidates) {
            const [slot, tool] = c.slice(-2)
            if (tool in mapping || (!shared && used.has(slot))) continue
            mapping[tool] = slot
            used.add(slot)
        }
    }

    // A single-filament file without a match prints on the loaded spool, unless that is another material.
    const loaded = ready.filter((s) => s.loaded)
    if (
        rows.length === 1 &&
        !(rows[0].tool in mapping) &&
        loaded.length === 1 &&
        aceMaterialCost(rows[0].type, loaded[0].type) !== null
    ) {
        mapping[rows[0].tool] = loaded[0].tool
    }
    return mapping
}

export type AceRowQualityKind = 'exact' | 'material' | 'other' | 'none'

/** How well the chosen spool matches the sliced filament (K2 StartPrintDialogCfs quality()). */
export function aceRowQuality(
    row: AceSourceRow,
    mapping: AceToolMapping,
    slots: AceSlotTarget[]
): { kind: AceRowQualityKind; text: string } {
    const slot = slots.find((s) => s.tool === mapping[row.tool])
    if (!slot || slot.disabled) return { kind: 'none', text: 'Non mappato' }
    if (aceMaterialCost(row.type, slot.type) === null) {
        if (aceIsMaterialVariant(row.type, slot.type)) {
            return { kind: 'other', text: `Variante di materiale: ${row.type} su ${slot.type}` }
        }
        return { kind: 'other', text: `Materiale diverso (${slot.type || 'non impostato'})` }
    }
    if (row.color && aceColorCost(row.color, slot.color) !== null) {
        return { kind: 'exact', text: 'Stesso materiale e colore' }
    }
    return { kind: 'material', text: 'Stesso materiale' }
}

export function aceRowWarnings(
    row: AceSourceRow,
    rows: AceSourceRow[],
    mapping: AceToolMapping,
    slots: AceSlotTarget[]
): string[] {
    const target = mapping[row.tool]
    if (target === undefined) return [`Non mappato: stampa su T${row.tool} come nel file.`]
    const slot = slots.find((s) => s.tool === target)
    if (!slot || slot.disabled) return ['Questo slot è vuoto.']

    const warnings: string[] = []
    const quality = aceRowQuality(row, mapping, slots)
    if (quality.kind === 'other') warnings.push(`${quality.text}.`)
    if (row.color && aceColorCost(row.color, slot.color) === null) {
        warnings.push('Il colore è diverso da quello del file.')
    }
    const shared = rows.filter((other) => other.tool !== row.tool && mapping[other.tool] === target)
    if (shared.length > 0) warnings.push(`Stessa bobina di ${shared.map((o) => `T${o.tool}`).join(', ')}.`)
    return warnings
}

/** "0:2,1:3" for ACE_SET_TOOL_MAP, identity entries left out. */
export function aceMapString(mapping: AceToolMapping): string {
    return Object.entries(mapping)
        .filter(([from, to]) => Number(from) !== to)
        .map(([from, to]) => `${from}:${to}`)
        .join(',')
}

/**
 * Sent for every print, identity included, so a map the slicer embedded (KEEP_EXISTING=1) cannot
 * override the choice made here. FILE= is the path relative to the gcodes root.
 */
export function aceToolMapCommand(mapping: AceToolMapping, filename: string): string {
    return `ACE_SET_TOOL_MAP MAP=${aceMapString(mapping)} FILE=${aceQuote(filename.replace(/^\/+/, ''))}`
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
