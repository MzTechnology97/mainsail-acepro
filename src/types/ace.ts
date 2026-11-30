// Status objects exposed by the acepro-any-klipper driver (Anycubic ACE Pro).
// `printer.ace` is the manager, `printer.ace_instance_<n>` one ACE unit.

export type AceEndlessSpoolMode = 'exact' | 'material' | 'next'

export interface AceDryerStatus {
    status?: 'stop' | 'drying' | string // the firmware reports heater faults here, e.g. PTC_err
    target_temp?: number
    duration?: number // minutes
    remain_time?: number // seconds on most firmware, minutes on some ACE1 builds
}

export interface AceSlot {
    index: number
    tool: number
    status: string // ready, empty, feeding, unwinding, preload, identifying, ...
    color?: number[] // [R, G, B]
    material?: string
    temp?: number
    rfid?: boolean | number
    park_state?: string
    custom_name?: string
    sku?: string
    brand?: string
}

export interface AceInstanceState {
    instance?: number
    status?: string
    model?: string
    firmware?: string
    protocol?: string
    usb_port?: string
    connection_state?: string
    temp?: number
    humidity?: number
    dryer_status?: AceDryerStatus
    dryer?: AceDryerStatus // key used before the first device reply
    rfid_sync_enabled?: boolean
    feed_assist_slot?: number
    feed_assist_count?: number // device counter, grows while the unit assists
    max_dryer_temperature?: number
    slots?: Partial<AceSlot>[]
}

/** Usage counters; older drivers publish only tool_changes, purge_mm and cuts. */
export interface AceStats {
    loads?: number
    tool_changes?: number
    runout_swaps?: number
    unloads?: number
    tip_forms?: number
    cuts?: number
    purge_mm?: number
    refeeds?: number
    feed_assist_restores?: number
    disconnects?: number
    tangle_pauses?: number
}

export type AceRunoutStrategy = 'manual_order' | 'slot_order' | 'chain'

/** Two or more ready spools with the same material and colour. */
export interface AceRunoutGroup {
    material: string // upper case
    color: string // #RRGGBB
    slots: number[] // global tools, in the order they will be used
    strategy: AceRunoutStrategy
}

/** What follows the loaded tool on a runout. */
export interface AceRunout {
    loaded_slot: number
    chain: number[]
    sequence: number[] // [loaded_slot, ...chain]
    strategy: AceRunoutStrategy
}

export interface AceManagerState {
    ace_instances?: number
    current_index?: number
    target_index?: number
    endless_spool_enabled?: boolean
    endless_spool_match_mode?: AceEndlessSpoolMode
    ace_pro_enabled?: boolean
    toolhead_sensor?: boolean | null
    rdm_sensor?: boolean | null
    tool_map?: Record<string, number>
    tool_map_file?: string
    tool_map_active?: boolean
    endless_chain?: Record<string, number[]>
    runout_order?: number[] // global tools, [] = automatic (slot order)
    runout_groups?: AceRunoutGroup[]
    runout?: AceRunout | null
    toolchange_in_progress?: boolean
    toolchange_phase?: string
    toolchange_steps?: string[]
    stats?: AceStats
}

export interface AceUnit {
    index: number
    state: AceInstanceState
}

/** A filament profile in the ACE library (Moonraker database, namespace mainsail, key ace.filaments). */
export interface AceFilament {
    id: string
    brand: string
    name: string
    material: string
    color: string // #RRGGBB
    temp: number // nozzle °C sent to ACE_SET_SLOT
    preset: string // slicer filament preset name (FILAMENT_SETTINGS_ID), optional
    rfidSkus: string[] // RFID SKUs (e.g. Bambu Lab "A01-K1") that resolve to this profile
    minTemp?: number // nozzle °C range of the spool
    maxTemp?: number
    pressureAdvance?: number
    maxFlow?: number // mm³/s
    nominalLengthM?: number // filament on a new spool, metres
    source?: 'import' | 'user'
}

export interface AceDryPreset {
    id: string
    label: string
    temp: number
    minutes: number
    materials: string[]
}

export type AceLayout = 'grid' | 'strip' | 'rack' | 'table'

/** gcode tool -> ACE tool */
export type AceToolMapping = Record<number, number>

export interface AceSavedMapping {
    name: string
    map: AceToolMapping
}

/** One filament of the sliced file. */
export interface AceSourceRow {
    tool: number
    color: string
    type: string
    name: string
    weight: number
}

/** One ACE slot as a mapping target. */
export interface AceSlotTarget {
    tool: number
    text: string
    color: string
    type: string // material reported by the unit (PLA, PETG...), not the preset name
    disabled: boolean
    name?: string // slicer preset on the slot (FILAMENT_SETTINGS_ID)
    brand?: string
    /** Position in its runout group when the user set the order. */
    runoutRank?: number | null
    loaded?: boolean
}
