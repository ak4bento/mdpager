export interface HistoryEntry {
  path: string
  top: number
}

export interface HistoryState {
  entries: HistoryEntry[]
  index: number
}

export function createHistory(path: string): HistoryState {
  return { entries: [{ path, top: 0 }], index: 0 }
}

export function currentEntry(state: HistoryState): HistoryEntry {
  return state.entries[state.index]!
}

export function canBack(state: HistoryState): boolean {
  return state.index > 0
}

export function canForward(state: HistoryState): boolean {
  return state.index < state.entries.length - 1
}

/**
 * Menambah entri baru dan membuang forward stack, seperti navigasi browser.
 * Membuka path yang sama dengan entri aktif tidak menambah duplikat.
 */
export function pushEntry(state: HistoryState, path: string): HistoryState {
  if (currentEntry(state).path === path) return state
  const entries = [...state.entries.slice(0, state.index + 1), { path, top: 0 }]
  return { entries, index: entries.length - 1 }
}

/** Menyimpan posisi scroll pada entri aktif supaya bisa dipulihkan saat kembali. */
export function setTop(state: HistoryState, top: number): HistoryState {
  const entries = state.entries.map((entry, index) =>
    index === state.index ? { ...entry, top } : entry,
  )
  return { ...state, entries }
}

export function back(state: HistoryState): HistoryState | null {
  if (!canBack(state)) return null
  return { ...state, index: state.index - 1 }
}

export function forward(state: HistoryState): HistoryState | null {
  if (!canForward(state)) return null
  return { ...state, index: state.index + 1 }
}
