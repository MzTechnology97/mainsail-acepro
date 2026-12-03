/**
 * OrcaSlicer preset of an ACE library filament (ported from K2-OpenHost cfsOrca.ts).
 *
 * Every profile, system ones included, carries the OrcaSlicer `filament_id` of its preset: a default the
 * driver derives, or an override set here. The profile's own ID, name and RFID codes never change.
 */
import { AceFilament, AceOrcaPreset } from '@/types/ace'
import { aceQuote } from '@/plugins/aceHelpers'

/** Same rule as the K2 backend (box_orca.ORCA_ID_RE). */
const ORCA_ID_RE = /^[A-Za-z0-9_.+-]{1,40}$/

export function aceOrcaIdValid(value: unknown): boolean {
    const text = String(value ?? '').trim()
    return text === '' || ORCA_ID_RE.test(text)
}

/** "Generic PLA" from "Generic PLA @Sovol SV08". */
export function aceOrcaPresetShortName(name: string): string {
    const text = String(name ?? '').trim()
    const at = text.indexOf('@')
    return (at > 0 ? text.substring(0, at) : text).trim()
}

export function aceOrcaPresetName(presets: AceOrcaPreset[] | undefined, id: string): string {
    const preset = (presets ?? []).find((item) => item.id === id)
    return preset ? preset.name : ''
}

/** Search text of a preset: name, ID, vendor and type. */
export function aceOrcaPresetMatches(preset: AceOrcaPreset, query: string): boolean {
    const words = String(query ?? '')
        .toLocaleLowerCase()
        .split(/\s+/)
        .filter(Boolean)
    if (!words.length) return true
    const text = `${preset.name} ${preset.id} ${preset.vendor} ${preset.type}`.toLocaleLowerCase()
    return words.every((word) => text.includes(word))
}

/** The user's presets read back from Mainsail's settings: valid, unique IDs only. */
export function aceOrcaUserPresets(value: unknown): AceOrcaPreset[] {
    if (!Array.isArray(value)) return []
    const byId = new Map<string, AceOrcaPreset>()
    for (const item of value) {
        const id = String(item?.id ?? '').trim()
        if (!id || !aceOrcaIdValid(id)) continue
        byId.set(id, {
            id,
            name: String(item?.name ?? '').trim() || id,
            type: String(item?.type ?? '')
                .trim()
                .toUpperCase(),
            vendor: String(item?.vendor ?? '').trim(),
            user: true,
        })
    }
    return Array.from(byId.values()).sort((a, b) => a.name.localeCompare(b.name))
}

/** The driver's preset list plus the user's own presets; a user preset with a known ID replaces it. */
export function aceOrcaPresetsWithUser(
    presets: AceOrcaPreset[] | undefined,
    user: AceOrcaPreset[] | undefined
): AceOrcaPreset[] {
    const byId = new Map<string, AceOrcaPreset>()
    for (const preset of presets ?? []) byId.set(preset.id, preset)
    for (const preset of user ?? []) byId.set(preset.id, { ...preset, user: true })
    return Array.from(byId.values())
}

/** Presets of the filament's material first, then the others, each by name. */
export function aceOrcaPresetsFor(presets: AceOrcaPreset[] | undefined, material: string): AceOrcaPreset[] {
    const type = String(material ?? '')
        .trim()
        .toUpperCase()
    const rank = (preset: AceOrcaPreset) => (type && preset.type.toUpperCase() === type ? 0 : 1)
    return [...(presets ?? [])].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
}

/**
 * The command that saves `value` as the filament's OrcaSlicer ID, or null when nothing changes. An empty
 * value, or the default, goes back to the default.
 */
export function aceOrcaCommand(
    filament: Pick<AceFilament, 'id' | 'orca_filament_id' | 'orca_filament_id_default' | 'orca_filament_id_custom'>,
    value: string
): string | null {
    const wanted = String(value ?? '').trim()
    if (!aceOrcaIdValid(wanted)) return null
    const current = filament.orca_filament_id ?? ''
    const fallback = filament.orca_filament_id_default ?? ''
    const id = aceQuote(filament.id)
    if (!wanted || wanted === fallback) {
        return filament.orca_filament_id_custom ? `ACE_FILAMENT_ORCA_ID ID=${id} RESET=1` : null
    }
    if (wanted === current) return null
    return `ACE_FILAMENT_ORCA_ID ID=${id} ORCA_ID=${aceQuote(wanted)}`
}

/** Library card badge: the preset name (from the driver or the user's presets), else the bare ID. */
export function aceOrcaBadge(
    filament: AceFilament,
    presets?: AceOrcaPreset[]
): { text: string; title: string; kind?: 'info' } | null {
    const id = filament.orca_filament_id ?? ''
    if (!id) return null
    const preset = filament.orca_preset || aceOrcaPresetName(presets, id)
    const name = aceOrcaPresetShortName(preset)
    return {
        text: `Orca: ${name || id}`,
        title: `Preset OrcaSlicer ${preset || '(tuo preset)'} · filament_id ${id}${
            filament.orca_filament_id_custom ? ' · scelto da te' : ' · predefinito'
        }`,
        ...(filament.orca_filament_id_custom ? { kind: 'info' as const } : {}),
    }
}
