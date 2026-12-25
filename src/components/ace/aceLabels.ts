// Italian names for the states and modes the ACE driver reports; unknown values pass through unchanged.
const ACE_STATE_LABELS: Record<string, string> = {
    // connection_state
    connected: 'connesso',
    connecting: 'connessione…',
    initializing: 'avvio…',
    reconnecting: 'riconnessione…',
    disconnected: 'disconnesso',
    disabled: 'disattivato',
    error: 'errore',
    // slot status
    ready: 'pronto',
    empty: 'vuoto',
    feeding: 'in alimentazione',
    unwinding: 'svolgimento',
    shifting: 'spostamento',
    preload: 'precarico',
    identifying: 'identificazione',
    unknown: 'sconosciuto',
    // feed assist phase (OpenACE firmware)
    off: 'spento',
    arming: 'armamento',
    armed_wait_buffer: 'armato, attesa buffer',
    commanded_push: 'spinta comandata',
    suspended: 'sospeso',
    stopping: 'in arresto',
    fault: 'guasto',
    // endless spool match mode
    exact: 'materiale e colore',
    material: 'solo materiale',
    next: 'prossimo slot pronto',
}

export function aceStateLabel(value: string | null | undefined): string {
    return value ? (ACE_STATE_LABELS[value] ?? value) : ''
}
