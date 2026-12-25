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
    custom_name?: string // OrcaSlicer preset name of the assigned profile
    sku?: string
    brand?: string
    name?: string
    filament_id?: string // library profile on the slot
    source?: 'library' | 'rfid' | 'manual' | string
    orca_filament_id?: string
    extruder_temp?: { min?: number; max?: number }
    hotbed_temp?: { min?: number; max?: number }
    total?: number
    current?: number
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
    // OpenACE firmware (custom ACE1 firmware), only when the unit runs it
    feed_assist?: AceFeedAssistStatus
    input_presence?: (number | null)[] // per slot: 1 filament at the input, 0 none, null unknown
    last_input_loss?: AceInputLoss | null
    firmware_features?: Record<string, number>
    rfid_job?: AceRfidJob // OpenACE RFID scan jobs (fa_rfid_scan_jobs); {} when no job was read
    diagnostics?: AceDiagnostics
    runtime_saved?: Record<string, number> // runtime settings saved from Mainsail, written at every connect
}

/** Last read of the firmware's RFID scan jobs. */
export interface AceRfidJob {
    scan_id?: number
    pending_mask?: number // bit n: slot n waits for its scan
    active_slot_plus1?: number // slot being read + 1, 0 none
}

/** fa_arm_status: what the ACE itself says about feed assist. */
export interface AceFeedAssistStatus {
    requested_slot: number | null
    active_slot: number | null
    armed: boolean
    phase: string // off, arming, armed_wait_buffer, commanded_push, suspended, stopping, fault
    last_stop_reason: string
}

/** fa_input_loss: the last time the ACE input had no filament for 2 s while assisting. */
export interface AceInputLoss {
    slot: number
    tick: number // ms since the ACE started
}

export interface AceAssistEvent {
    seq: number
    tick: number
    event: string
    slot: number | null
    count: number
    hall?: { decision: string | number; gpio_mask: number } // hall_decision_changed only
    inputs?: { before: number[]; after: number[] } // input_presence_changed_sampled only
}

/** OpenACE halltrace1: last sample of the buffer sensors while feed assist is armed. */
export interface AceHallTrace {
    slot: number
    tick: number
    filtered_mask: number // bits 0-3 slot Hall1, bit 4 shared Hall2
    gpio_mask: number // electrical level, same bits
    decision: number // 0 not evaluated, 1 no demand, 2 demand
    samples: number
    changes: number
}

/** The driver's latest read of the firmware diagnostics. */
export interface AceDiagnostics {
    time?: number // unix seconds
    reason?: string
    partial?: boolean
    sequence?: number
    capacity?: number
    events?: AceAssistEvent[]
    critical_events?: AceAssistEvent[] // OpenACE critical1: stops/faults ring, its own sequence
    link?: {
        crc_valid: number
        crc_invalid: number
        reset_flags: string[]
    } | null
    watchdog?: {
        timeout_ms: number
        tracked_slot: number | null
        latched: boolean
        heartbeat_age_ms: number
    } | null
    input_presence?: (number | null)[] | null
    last_input_loss?: AceInputLoss | null
    snapshot?: {
        uptime_ms: number
        op: number
        motor_error: number
        hall1?: number[]
        hall2?: number
        selector?: number[] // [actual, target]; [0, 0] = free (Z0)
        presence?: number[]
        time?: number // unix seconds of the read (driver live view)
        hall_trace?: AceHallTrace | null
        assist_stop_complete?: boolean
    }
    runtime_config?: {
        available: boolean
        preload_mm: number
        insertion_filter_ms: number
        assist_segment_mm: number
        assist_speed: number
        host_stop_rewind_mm?: number // OpenACE unwind1a, 0..13 (stock 13)
        auto_preload_mode?: number // OpenACE preloadmode1a: 0 off, 1 stock, 2 coordinated, 3 insertion only (2a)
        input_loss_rewind_mm?: number // OpenACE preloadmode2a: rewind after a spool end, 0..13 (default 0)
        insertion_eligible_mask?: number | null // preloadmode2a mode 3: slots whose next insertion preloads
        loaded_slot_mask?: number | null
        preload_hold?: string // why the ACE holds its automatic preload ('none': it does not)
        preload_queue_raw?: number[] | null
        blocked_by?: string[] // why the ACE refuses changes right now (empty: it accepts them)
    }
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
    assist_drops?: number
    input_losses?: number
}

// remaining_order: automatic, emptiest spool first (slot_order from older drivers)
export type AceRunoutStrategy = 'manual_order' | 'remaining_order' | 'slot_order' | 'chain'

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

export interface AceSpoolRemaining {
    total_m: number
    remaining_m: number
    remaining_g: number // from the material's generic density
    percent: number
    length_source: 'tag' | 'profile' | 'weight' | 'material' | 'manual'
    source: 'klipper' | 'ace'
    calibrated?: '' | 'rotation' | 'manual' // how the remaining is known; '' = counted from a full spool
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
    external_spool?: Partial<AceSlot> & { tool: number } // K2-OpenHost: the slot after the last ACE slot
    spool_remaining?: Record<string, AceSpoolRemaining> // by global tool, Klipper's estimate
    print_info?: AcePrintPlan // ACE_PRINT_INFO: the slot each tool of a file would get
    print_mapping?: AcePrintPlan // ACE_AUTO_TOOL_MAP at the last print start
    endless_chain?: Record<string, number[]>
    runout_order?: number[] // global tools, [] = automatic (slot order)
    runout_groups?: AceRunoutGroup[]
    runout?: AceRunout | null
    sync_tools?: number[] // tools with extruder sync on (ACE_SET_SYNC), kept while a slot is empty
    sync_supported?: boolean // an ACE runs firmware with extruder sync (OpenACE fa_sync_feed)
    logic?: Record<string, boolean> // driver behaviours switched with ACE_SET_LOGIC, kept across restarts
    toolchange_in_progress?: boolean
    toolchange_phase?: string
    toolchange_steps?: string[]
    stats?: AceStats
    /** Filament library of the driver: system catalog plus the user's profiles, by ID. */
    filaments?: Record<string, AceFilament>
    filament_library?: AceFilamentLibrary
    /** OrcaSlicer filament presets usable on this printer. */
    orca_presets?: AceOrcaPreset[]
    orca_presets_source?: string
}

export interface AceUnit {
    index: number
    state: AceInstanceState
}

/** A filament profile of the driver's library (printer.ace.filaments). System profiles are read only. */
export interface AceFilament {
    id: string
    material: string
    color: string // '#RRGGBB' or ''
    brand: string
    name: string
    target_temp: number | null
    min_temp: number | null
    max_temp: number | null
    bed_temp: number | null
    pressure_advance: number | null
    max_flow: number | null // mm³/s
    nominal_length_m: number | null
    rfid_codes: string[] // tag SKUs, or a series prefix ("A00" matches "A00-xx")
    aliases: string[]
    spoolman_id: number | null
    source: 'system' | 'user' | 'import' | 'rfid'
    orca_filament_id?: string
    orca_filament_id_default?: string
    orca_filament_id_custom?: boolean
    orca_preset?: string // name of the OrcaSlicer preset with that ID
}

export interface AceFilamentLibrary {
    path: string
    custom_count: number
    system_count: number
    error: string // set when the library file is damaged: writes are refused
}

/** An OrcaSlicer filament preset (printer.ace.orca_presets), or one of the user's own. */
export interface AceOrcaPreset {
    id: string
    name: string
    type: string
    vendor: string
    user?: boolean // kept in Mainsail's settings (gui.ace.customOrcaPresets)
}

/** A profile of the old Mainsail-side library (gui.ace.filaments), kept only to import it once. */
export interface AceLegacyFilament {
    id: string
    brand: string
    name: string
    material: string
    color: string // #RRGGBB
    temp: number
    preset?: string
    rfidSkus?: string[]
    minTemp?: number
    maxTemp?: number
    pressureAdvance?: number
    maxFlow?: number
    nominalLengthM?: number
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

export interface AcePrintPlanTool {
    tool: number
    material: string
    name: string
    color: string
    slot: number // global tool of the ACE slot (slot 4 = 3)
    slot_material: string
    slot_color: string
    source: 'auto' | 'chosen' | 'replaced' | 'as_sliced' | 'blocked'
    reason: string | null
    color_differs: boolean
}

export interface AcePrintPlan {
    filename?: string
    tools?: AcePrintPlanTool[]
    ok?: boolean
    error?: string
    has_slicer_data?: boolean
}
