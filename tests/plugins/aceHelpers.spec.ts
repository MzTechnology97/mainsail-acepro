import { describe, expect, it } from 'vitest'
import {
    aceAutoMatch,
    aceColorOutline,
    aceColorCost,
    aceDefaultTemp,
    aceDryerRemainSeconds,
    aceDryerState,
    aceDryPlan,
    aceDryPresetFor,
    aceFileRows,
    aceFilamentDeleteCommand,
    aceFilamentIdValid,
    aceFilamentSetCommand,
    aceFormatDuration,
    aceFormatMinutes,
    aceGentlestPreset,
    aceHexToRgbParam,
    aceIsValidMapping,
    aceMapString,
    aceMaterialCost,
    aceMigrationCommands,
    aceNormalizeSlots,
    aceParamValue,
    aceProfileForSku,
    aceQuote,
    aceRgbToHex,
    aceRowQuality,
    aceRowWarnings,
    aceSetSlotCommand,
    aceSlotAssignCommand,
    aceSlotColor,
    aceSlotMaterial,
    aceSuggestFilamentId,
    aceTagPrefill,
    aceToolMapCommand,
} from '@/plugins/aceHelpers'
import { AceFilament, AceSlot, AceSlotTarget } from '@/types/ace'

const profile = (id: string, extra: Partial<AceFilament> = {}): AceFilament => ({
    id,
    material: 'PLA',
    color: '#FFFFFF',
    brand: '',
    name: '',
    target_temp: 210,
    min_temp: null,
    max_temp: null,
    bed_temp: null,
    pressure_advance: null,
    max_flow: null,
    nominal_length_m: null,
    rfid_codes: [],
    aliases: [],
    spoolman_id: null,
    source: 'user',
    ...extra,
})

const slot: AceSlot = {
    index: 0,
    tool: 0,
    status: 'ready',
    color: [255, 255, 255],
    material: 'PLA',
    temp: 210,
    rfid: false,
}

const target = (
    tool: number,
    color: string,
    type: string,
    disabled = false,
    extra: Partial<AceSlotTarget> = {}
): AceSlotTarget => ({
    tool,
    text: `T${tool}`,
    color,
    type,
    disabled,
    ...extra,
})

const row = (tool: number, color: string, type: string, name = '') => ({ tool, color, type, name, weight: 0 })

describe('aceHelpers', () => {
    it('converts colors both ways', () => {
        expect(aceRgbToHex([111, 80, 52])).toBe('#6F5034')
        expect(aceRgbToHex(undefined)).toBe('#000000')
        expect(aceHexToRgbParam('#6F5034')).toBe('111,80,52')
        expect(aceHexToRgbParam('bad')).toBe('0,0,0')
    })

    it('builds ACE_SET_SLOT with quoted, space-free values', () => {
        expect(aceSetSlotCommand(2, { material: 'PLA Matte', color: '#FF0000', temp: 205, preset: 'My "PLA"' })).toBe(
            'ACE_SET_SLOT T=2 MATERIAL="PLA_Matte" COLOR="255,0,0" TEMP=205 FILAMENT_SETTINGS_ID="My PLA"'
        )
        expect(aceSetSlotCommand(1, { material: 'PLA', color: '#FFFFFF', temp: 210, preset: 'A #1; *x\\' })).toBe(
            'ACE_SET_SLOT T=1 MATERIAL="PLA" COLOR="255,255,255" TEMP=210 FILAMENT_SETTINGS_ID="A 1 x"'
        )
        expect(aceSetSlotCommand(0, { material: 'PETG', color: '#000000', temp: 240 })).toBe(
            'ACE_SET_SLOT T=0 MATERIAL="PETG" COLOR="0,0,0" TEMP=240'
        )
    })

    it('rejects values the driver refuses', () => {
        expect(() => aceSetSlotCommand(0, { material: 'PLA', color: '#000000', temp: 0 })).toThrow()
        expect(() => aceSetSlotCommand(0, { material: '  ', color: '#000000', temp: 210 })).toThrow()
        expect(aceParamValue(' a  b=c ')).toBe('a_b_c')
    })

    it('fills in the four slots of a unit', () => {
        const slots = aceNormalizeSlots(1, [{ index: 2, status: 'ready', material: 'PETG' }])
        expect(slots.map((s) => s.tool)).toEqual([4, 5, 6, 7])
        expect(slots[2].material).toBe('PETG')
        expect(slots[0].status).toBe('unknown')
        expect(aceSlotColor({ status: 'empty', color: [1, 2, 3] })).toBe('#5A5A5A')
        expect(aceSlotMaterial({ status: 'ready', material: 'PLA', custom_name: 'Sunlu PLA' })).toBe('Sunlu PLA')
        expect(aceSlotMaterial({ status: 'ready' })).toBe('Sconosciuto')
        expect(aceSlotMaterial({ status: 'empty' })).toBe('')
    })

    it('reads the dryer state, including heater faults', () => {
        expect(aceDryerState({ status: 'drying' })).toBe('drying')
        expect(aceDryerState({ status: 'stop' })).toBe('idle')
        expect(aceDryerState(undefined)).toBe('idle')
        expect(aceDryerState({ status: 'PTC_err' })).toBe('error')
    })

    it('guesses the remaining drying time unit', () => {
        expect(aceDryerRemainSeconds({ status: 'drying', duration: 240, remain_time: 7200 })).toBe(7200)
        expect(aceDryerRemainSeconds({ status: 'drying', duration: 240, remain_time: 120 })).toBe(7200)
        // the user's ACE Pro (fw CV1.3.863) reported 292 for a 5 minute test
        expect(aceDryerRemainSeconds({ status: 'drying', duration: 5, remain_time: 292 })).toBe(292)
        // a unit once seen reporting seconds keeps seconds in its last minutes (remain <= duration)
        expect(aceDryerRemainSeconds({ status: 'drying', duration: 240, remain_time: 9000 }, 7)).toBe(9000)
        expect(aceDryerRemainSeconds({ status: 'drying', duration: 240, remain_time: 120 }, 7)).toBe(120)
        expect(aceDryerRemainSeconds({ status: 'stop', duration: 0, remain_time: 0 })).toBe(0)
        expect(aceDryerRemainSeconds({ status: 'PTC_err', duration: 240, remain_time: 100 })).toBe(0)
        expect(aceFormatDuration(7260)).toBe('2h 01m')
        expect(aceFormatDuration(300)).toBe('5m')
        expect(aceFormatMinutes(45)).toBe('45 min')
        expect(aceFormatMinutes(360)).toBe('6 h')
        expect(aceFormatMinutes(90)).toBe('1 h 30 min')
    })

    it('picks dry presets and default temps by material', () => {
        expect(aceDryPresetFor('PLA Matte')?.temp).toBe(45)
        expect(aceDryPresetFor('petg')?.minutes).toBe(360)
        expect(aceDryPresetFor('PETG-CF')?.id).toBe('petg')
        expect(aceDryPresetFor('PA-CF')?.id).toBe('pa')
        expect(aceDryPresetFor('Unknown')).toBeNull()
        expect(aceGentlestPreset(['ABS', 'PLA', undefined])?.id).toBe('pla')
        expect(aceGentlestPreset([])).toBeNull()
        expect(aceDefaultTemp('ABS')).toBe(250)
        expect(aceDefaultTemp('Foo')).toBe(210)
    })

    it('quotes user text the way Klipper parses it', () => {
        expect(aceQuote(' Bambu "Lab" #1; x*y\\ ')).toBe('"Bambu Lab 1 xy"')
        expect(aceQuote(undefined)).toBe('""')
    })

    it('builds ACE_FILAMENT_SET with only the given fields', () => {
        expect(
            aceFilamentSetCommand('u0001', {
                material: 'PLA',
                color: '#ff8000',
                brand: 'Sunlu "Pro"',
                name: 'PLA Matte #2',
                target_temp: 214.6,
                min_temp: null,
                pressure_advance: 0.04,
                rfid_codes: ['a00-k1', ' A00 ', 'a00-k1', 'B,C'],
                orca_id: 'GFL99',
            })
        ).toBe(
            'ACE_FILAMENT_SET ID=U0001 MATERIAL="PLA" COLOR=FF8000 BRAND="Sunlu Pro" NAME="PLA Matte 2" TEMP=215 ' +
                'MIN_TEMP= PA=0.04 RFID_CODES="A00-K1,A00,BC" ORCA_ID="GFL99" SOURCE=user'
        )
        expect(aceFilamentSetCommand('U0002', { brand: '' })).toBe('ACE_FILAMENT_SET ID=U0002 BRAND="" SOURCE=user')
        expect(aceFilamentSetCommand('U0002', { color: '' })).toBe('ACE_FILAMENT_SET ID=U0002 COLOR= SOURCE=user')
        expect(() => aceFilamentSetCommand('BAD ID', {})).toThrow()
        expect(() => aceFilamentSetCommand('A#1', {})).toThrow()
    })

    it('builds the slot and delete commands', () => {
        expect(aceSlotAssignCommand(3, 'bbl-pla-basic')).toBe('ACE_SLOT_ASSIGN T=3 ID="BBL-PLA-BASIC"')
        expect(aceSlotAssignCommand(0, 'U0001', '#00ff00', true)).toBe(
            'ACE_SLOT_ASSIGN T=0 ID="U0001" COLOR=00FF00 LINK_TAG=1'
        )
        expect(aceSlotAssignCommand(0, 'U0001', 'bad')).toBe('ACE_SLOT_ASSIGN T=0 ID="U0001"')
        expect(aceFilamentDeleteCommand('u0003')).toBe('ACE_FILAMENT_DELETE ID="U0003"')
    })

    it('validates and suggests profile IDs', () => {
        expect(aceFilamentIdValid('gen-pla')).toBe(true)
        expect(aceFilamentIdValid('A B')).toBe(false)
        expect(aceFilamentIdValid('A=B')).toBe(false)
        expect(aceFilamentIdValid('x'.repeat(65))).toBe(false)
        expect(aceSuggestFilamentId([])).toBe('U0001')
        expect(aceSuggestFilamentId(['u0001', 'U0003', 'GEN-PLA'])).toBe('U0002')
    })

    it('matches tag SKUs like the driver', () => {
        const series = profile('BBL-PLA-BASIC', { source: 'system', rfid_codes: ['A00'] })
        const exactSystem = profile('BBL-PLA-MATTE', { source: 'system', rfid_codes: ['A01-K1'] })
        const user = profile('U0001', { rfid_codes: ['a01-k1'] })
        const alias = profile('U0002', { aliases: ['SUNLU-PLA'] })
        const library = [series, exactSystem, user, alias]
        expect(aceProfileForSku(library, ' a01-k1 ')?.id).toBe('U0001') // user profiles before system ones
        expect(aceProfileForSku([series, exactSystem], 'A01-K1')?.id).toBe('BBL-PLA-MATTE')
        expect(aceProfileForSku(library, 'A00-W1')?.id).toBe('BBL-PLA-BASIC') // series before the first '-'
        expect(aceProfileForSku(library, 'sunlu-pla')?.id).toBe('U0002')
        expect(aceProfileForSku(library, 'u0001')?.id).toBe('U0001')
        expect(aceProfileForSku(library, 'B00-K0')).toBeNull()
        expect(aceProfileForSku(library, undefined)).toBeNull()
    })

    it('prefills a profile from an unknown tag', () => {
        const tag: AceSlot = {
            ...slot,
            rfid: true,
            sku: 'a50-k0',
            brand: 'Bambu Lab',
            temp: 975,
            extruder_temp: { min: 190, max: 230 },
        }
        expect(aceTagPrefill(tag)).toEqual({
            brand: 'Bambu Lab',
            name: '',
            material: 'PLA',
            color: '#FFFFFF',
            rfid_codes: ['A50-K0'],
            target_temp: null,
            min_temp: 190,
            max_temp: 230,
        })
        expect(aceTagPrefill({ ...tag, material: 'Unknown', temp: 220 })).toMatchObject({
            material: 'PLA',
            target_temp: 220,
        })
    })

    it('imports the old Mainsail library under new IDs', () => {
        const commands = aceMigrationCommands(
            [
                {
                    id: 'f1',
                    brand: 'Bambu Lab',
                    name: '',
                    material: 'PLA',
                    color: '#FFFFFF',
                    temp: 210,
                    preset: 'ignored',
                    rfidSkus: ['A01-K1'],
                    minTemp: 190,
                },
                { id: 'f2', brand: '', name: 'x', material: ' ', color: '', temp: 200 },
            ],
            ['U0001']
        )
        expect(commands).toEqual([
            'ACE_FILAMENT_SET ID=U0002 MATERIAL="PLA" COLOR=FFFFFF BRAND="Bambu Lab" NAME="PLA" TEMP=210 MIN_TEMP=190 ' +
                'RFID_CODES="A01-K1" SOURCE=user',
        ])
    })

    it('reads the filaments of a sliced file', () => {
        const rows = aceFileRows({
            filament_colors: ['#FF0000', '#00FF00', '#0000FF'],
            filament_type: 'PLA;PETG;PLA',
            filament_name: 'Red;Green;Blue',
            filament_weights: [10.4, 0, 3],
        })
        expect(rows.map((r) => r.tool)).toEqual([0, 2])
        expect(rows[1]).toEqual({ tool: 2, color: '#0000FF', type: 'PLA', name: 'Blue', weight: 3 })
        expect(aceFileRows({ referenced_tools: [3, 1], filament_type: 'PLA' }).map((r) => r.type)).toEqual([
            'PLA',
            'PLA',
        ])
        expect(aceFileRows({}).map((r) => r.tool)).toEqual([0])
    })

    it('matches sliced filaments to ready spools', () => {
        const slots = [
            target(0, '#FFFFFF', 'PLA'),
            target(1, '#FF0000', 'PLA'),
            target(2, '#00FF00', 'PETG'),
            target(3, '#5A5A5A', '', true),
        ]
        const rows = aceFileRows({ filament_colors: ['#00FF00', '#FF1010'], filament_type: 'PETG;PLA' })
        const mapping = aceAutoMatch(rows, slots)
        expect(mapping).toEqual({ 0: 2, 1: 1 })
        expect(aceMapString(mapping)).toBe('0:2')
        expect(aceIsValidMapping(rows, mapping, slots)).toBe(true)
        expect(aceIsValidMapping(rows, { 0: 3, 1: 1 }, slots)).toBe(false)
        expect(aceRowWarnings(rows[0], rows, { 0: 3, 1: 1 }, slots)).toEqual(['Questo slot è vuoto.'])
        expect(aceRowWarnings(rows[0], rows, { 0: 1, 1: 1 }, slots)).toEqual([
            'Materiale diverso (PLA).',
            'Il colore è diverso da quello del file.',
            'Stessa bobina di T1.',
        ])
        expect(aceRowWarnings(rows[0], rows, { 1: 1 }, slots)).toEqual(['Non mappato: stampa su T0 come nel file.'])
        expect(aceRowQuality(rows[0], mapping, slots)).toEqual({ kind: 'exact', text: 'Stesso materiale e colore' })
        expect(aceRowQuality(rows[0], {}, slots).kind).toBe('none')
    })

    it('never maps a base material on its filled variant', () => {
        expect(aceMaterialCost('PETG', 'PETG-CF')).toBeNull()
        expect(aceMaterialCost('PETG-CF', 'petg_cf')).toBe(0)
        expect(aceMaterialCost('PLA', 'PLA+')).toBe(0.05)
        expect(aceMaterialCost('PLA', 'PETG')).toBeNull()
        expect(aceMaterialCost('', 'PETG')).toBe(0.05)
        const rows = [row(0, '#FFFFFF', 'PETG')]
        const slots = [target(0, '#FFFFFF', 'PETG-CF')]
        expect(aceAutoMatch(rows, slots)).toEqual({})
        expect(aceRowQuality(rows[0], { 0: 0 }, slots)).toEqual({
            kind: 'other',
            text: 'Variante di materiale: PETG su PETG-CF',
        })
    })

    it('rejects colours with a different hue', () => {
        expect(aceColorCost('#FF0000', '#FF8000')).toBeNull()
        expect(aceColorCost('#FF0000', '#F01010')).not.toBeNull()
        // greys have no hue: only the distance counts
        expect(aceColorCost('#FFFFFF', '#F2F2F2')).not.toBeNull()
        expect(aceColorCost('#FFFFFF', '#000000')).toBeNull()
        expect(aceAutoMatch([row(0, '#FF0000', 'PLA')], [target(0, '#FF8000', 'PLA')])).toEqual({})
    })

    it('uses identical spools in the manual runout order', () => {
        const rows = [row(0, '#FFFFFF', 'PLA')]
        const plain = [target(0, '#FFFFFF', 'PLA'), target(1, '#FFFFFF', 'PLA'), target(2, '#FFFFFF', 'PLA')]
        expect(aceAutoMatch(rows, plain)).toEqual({ 0: 0 })
        const ranked = plain.map((s) => ({ ...s, runoutRank: [1, 2, 0][s.tool] }))
        expect(aceAutoMatch(rows, ranked)).toEqual({ 0: 2 })
        // an exact preset name still beats the order
        const named = ranked.map((s) => (s.tool === 1 ? { ...s, name: 'Sunlu PLA' } : s))
        expect(aceAutoMatch([row(0, '#FFFFFF', 'PLA', 'Sunlu PLA')], named)).toEqual({ 0: 1 })
    })

    it('prefers the spool of the sliced brand among equal spools', () => {
        // 12-18: SUNLU PETG sliced, the CC3D PBT (profile PETG) in the lower slot was chosen
        const slots = [
            target(1, '#000000', 'PETG', false, { brand: 'CC3D' }),
            target(2, '#000000', 'PETG', false, { brand: 'SUNLU' }),
        ]
        expect(aceAutoMatch([row(0, '#000000', 'PETG', 'SUNLU Matte HS PETG @SV08')], slots)).toEqual({ 0: 2 })
        expect(aceAutoMatch([row(0, '#000000', 'PETG', 'Generic PETG')], slots)).toEqual({ 0: 1 })
    })

    it('gives every filament its own spool first, then shares', () => {
        const rows = [row(0, '#FF0000', 'PLA'), row(1, '#FF0000', 'PLA')]
        expect(aceAutoMatch(rows, [target(2, '#FF0000', 'PLA'), target(3, '#FF0000', 'PLA')])).toEqual({
            0: 2,
            1: 3,
        })
        expect(aceAutoMatch(rows, [target(2, '#FF0000', 'PLA'), target(3, '#0000FF', 'PLA')])).toEqual({
            0: 2,
            1: 2,
        })
    })

    it('falls back to the loaded spool for a single filament', () => {
        const rows = [row(0, '#0000FF', 'PLA')]
        const slots = [target(0, '#FF0000', 'PLA', false, { loaded: true }), target(1, '#00FF00', 'PLA')]
        expect(aceAutoMatch(rows, slots)).toEqual({ 0: 0 })
        // not another material, and not with two filaments
        expect(aceAutoMatch([row(0, '#0000FF', 'PETG')], slots)).toEqual({})
        expect(aceAutoMatch([...rows, row(1, '#0000FF', 'PLA')], slots)).toEqual({})
    })

    it('builds the tool map command with the path relative to the gcodes root', () => {
        expect(aceToolMapCommand({ 0: 2, 1: 1 }, 'sub dir/my "part";.gcode')).toBe(
            'ACE_SET_TOOL_MAP MAP=0:2 FILE="sub dir/my part.gcode"'
        )
        // "as sliced" is sent too, so a map embedded in the file cannot override it
        expect(aceToolMapCommand({ 0: 0, 1: 1 }, '/sub/a.gcode')).toBe('ACE_SET_TOOL_MAP MAP= FILE="sub/a.gcode"')
    })

    it('plans one drying job per unit at the gentlest temperature', () => {
        const slots = [target(0, '#FFFFFF', 'PLA'), target(1, '#000000', 'PETG'), target(5, '#000000', 'ABS')]
        const rows = aceFileRows({ filament_colors: ['#FFFFFF', '#000000', '#000000'] })
        const plan = aceDryPlan(rows, { 0: 0, 1: 1, 2: 5 }, slots)
        expect(plan).toEqual([
            { unit: 0, preset: expect.objectContaining({ id: 'pla' }), tools: [0, 1] },
            { unit: 1, preset: expect.objectContaining({ id: 'abs' }), tools: [5] },
        ])
    })
})

describe('aceColorOutline', () => {
    it('outlines black and white filament, not mid colours', () => {
        expect(aceColorOutline('#000000')).toBe('rgba(255, 255, 255, 0.45)')
        expect(aceColorOutline('#FFFFFF')).toBe('rgba(0, 0, 0, 0.35)')
        expect(aceColorOutline('#FF0000')).toBe('transparent')
    })
})
