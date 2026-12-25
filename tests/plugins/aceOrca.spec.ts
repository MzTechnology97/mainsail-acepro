import { describe, expect, it } from 'vitest'
import {
    aceOrcaBadge,
    aceOrcaCommand,
    aceOrcaIdValid,
    aceOrcaPresetsWithUser,
    aceOrcaUserPresets,
} from '@/plugins/aceOrca'
import { AceFilament } from '@/types/ace'

const filament = {
    id: 'GEN-PLA',
    orca_filament_id: 'GFL99',
    orca_filament_id_default: 'GFL99',
    orca_filament_id_custom: false,
}

describe('aceOrca', () => {
    it('validates OrcaSlicer IDs', () => {
        expect(aceOrcaIdValid('')).toBe(true)
        expect(aceOrcaIdValid('UMAlq1Ny')).toBe(true)
        expect(aceOrcaIdValid('a b')).toBe(false)
        expect(aceOrcaIdValid('x#1')).toBe(false)
    })

    it('sets, keeps or resets the preset of a filament', () => {
        expect(aceOrcaCommand(filament, 'GFL99')).toBeNull()
        expect(aceOrcaCommand(filament, '')).toBeNull()
        expect(aceOrcaCommand(filament, 'P123')).toBe('ACE_FILAMENT_ORCA_ID ID="GEN-PLA" ORCA_ID="P123"')
        const custom = { ...filament, orca_filament_id: 'P123', orca_filament_id_custom: true }
        expect(aceOrcaCommand(custom, 'P123')).toBeNull()
        expect(aceOrcaCommand(custom, 'GFL99')).toBe('ACE_FILAMENT_ORCA_ID ID="GEN-PLA" RESET=1')
        expect(aceOrcaCommand(custom, '')).toBe('ACE_FILAMENT_ORCA_ID ID="GEN-PLA" RESET=1')
        expect(aceOrcaCommand(custom, 'bad id')).toBeNull()
    })

    it('merges the user presets over the printer presets', () => {
        const user = aceOrcaUserPresets([
            { id: 'U1', name: 'Mine', type: 'pla', vendor: 'X' },
            { id: 'bad id', name: 'x' },
            { id: 'GFL99', name: '' },
        ])
        expect(user.map((preset) => preset.id)).toEqual(['GFL99', 'U1'])
        expect(user[1]).toEqual({ id: 'U1', name: 'Mine', type: 'PLA', vendor: 'X', user: true })
        const merged = aceOrcaPresetsWithUser(
            [{ id: 'GFL99', name: 'Generic PLA @Sovol SV08', type: 'PLA', vendor: 'Generic' }],
            user
        )
        expect(merged.find((preset) => preset.id === 'GFL99')?.user).toBe(true)
    })

    it('labels the card badge', () => {
        const badge = aceOrcaBadge({ ...filament, orca_preset: 'Generic PLA @Sovol SV08' } as AceFilament)
        expect(badge).toEqual({
            text: 'Orca: Generic PLA',
            title: 'Preset OrcaSlicer Generic PLA @Sovol SV08 · filament_id GFL99 · predefinito',
        })
        expect(aceOrcaBadge({ ...filament, orca_filament_id: '' } as AceFilament)).toBeNull()
    })
})
