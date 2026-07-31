import type { Doc, LinkTarget } from '../core/types.js'
import { find, firstMatchFrom, nextMatch, type Match } from '../view/search.js'
import { clampTop, scrollBy, scrollToLine } from '../view/viewport.js'
import type { KeyEvent } from './keys.js'

export type Mode = 'NORMAL' | 'SEARCH' | 'TOC' | 'HELP'

export interface StatusMessage {
  text: string
  kind: 'info' | 'error'
}

/**
 * Aksi dengan efek samping, dideskripsikan tanpa dijalankan. Runner di cli.ts
 * yang mengeksekusinya — pemisahan inilah yang membuat seluruh perilaku
 * keyboard bisa diuji tanpa terminal.
 */
export type Effect =
  | { type: 'quit' }
  | { type: 'openFile'; path: string }
  | { type: 'openUrl'; url: string }
  | { type: 'renderMermaid'; source: string; line: number }
  | { type: 'reload' }
  | { type: 'setWatch'; enabled: boolean }
  | { type: 'historyBack' }
  | { type: 'historyForward' }

export interface AppState {
  mode: Mode
  doc: Doc
  /** Baris teratas yang tampak. */
  top: number
  width: number
  /** Tinggi area konten, sudah dikurangi header dan footer. */
  height: number
  /** Query yang sedang aktif dan sudah dijalankan. */
  query: string
  /** Query yang sedang diketik di mode SEARCH. */
  pendingQuery: string
  matches: Match[]
  matchIndex: number
  tocIndex: number
  /** Indeks link yang sedang difokuskan, -1 bila tidak ada. */
  linkIndex: number
  watching: boolean
  status: StatusMessage | null
}

interface Result {
  state: AppState
  effects: Effect[]
}

export function createState(doc: Doc, width: number, height: number): AppState {
  return {
    mode: 'NORMAL',
    doc,
    top: 0,
    width,
    height,
    query: '',
    pendingQuery: '',
    matches: [],
    matchIndex: -1,
    tocIndex: 0,
    linkIndex: -1,
    watching: false,
    status: null,
  }
}

export function setStatus(state: AppState, status: StatusMessage | null): AppState {
  return { ...state, status }
}

export function resize(state: AppState, width: number, height: number): AppState {
  return { ...state, width, height, top: clampTop(state.top, state.doc.lines.length, height) }
}

/**
 * Mengganti dokumen yang ditampilkan. Pencarian aktif dijalankan ulang karena
 * nomor baris berubah, dan fokus link direset karena daftar link berbeda.
 */
export function setDoc(
  state: AppState,
  doc: Doc,
  opts: { preserveTop?: boolean } = {},
): AppState {
  const matches = state.query === '' ? [] : find(doc.lines, state.query)
  const top = opts.preserveTop === true ? clampTop(state.top, doc.lines.length, state.height) : 0
  return {
    ...state,
    doc,
    top,
    matches,
    matchIndex: matches.length === 0 ? -1 : Math.min(state.matchIndex, matches.length - 1),
    linkIndex: -1,
    tocIndex: 0,
  }
}

const error = (text: string): StatusMessage => ({ text, kind: 'error' })

function halfPage(state: AppState): number {
  return Math.max(1, Math.floor(state.height / 2))
}

/** Menggeser viewport agar baris tertentu pasti terlihat. */
function ensureVisible(state: AppState, line: number): number {
  if (line >= state.top && line < state.top + state.height) return state.top
  return scrollToLine(line, state.doc.lines.length, state.height)
}

function scrolled(state: AppState, delta: number): AppState {
  return { ...state, top: scrollBy(state.top, delta, state.doc.lines.length, state.height) }
}

function jumpToMatch(state: AppState, index: number): AppState {
  const match = state.matches[index]
  if (match === undefined) return state
  return { ...state, matchIndex: index, top: ensureVisible(state, match.line) }
}

/** Heading yang sedang dibaca, dipakai sebagai pilihan awal saat TOC dibuka. */
function headingAtTop(state: AppState): number {
  let index = 0
  for (const [i, heading] of state.doc.headings.entries()) {
    if (heading.line <= state.top) index = i
  }
  return index
}

function focusLink(state: AppState, index: number): AppState {
  const link = state.doc.links[index]
  if (link === undefined) return state
  return { ...state, linkIndex: index, top: ensureVisible(state, link.line) }
}

/** Mengubah heading menjadi anchor bergaya GitHub untuk mencocokkan link `#...`. */
function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-')
}

function followLink(state: AppState, link: LinkTarget): Result {
  const href = link.href

  if (href.startsWith('#')) {
    const target = slugify(href.slice(1))
    const heading = state.doc.headings.find((h) => slugify(h.text) === target)
    if (heading === undefined) {
      return { state: setStatus(state, error(`Anchor not found: ${href}`)), effects: [] }
    }
    return {
      state: { ...state, top: scrollToLine(heading.line, state.doc.lines.length, state.height) },
      effects: [],
    }
  }

  if (/^https?:\/\//i.test(href)) return { state, effects: [{ type: 'openUrl', url: href }] }

  if (/^[a-z][a-z0-9+.-]*:/i.test(href)) {
    return { state: setStatus(state, error(`Unsupported link: ${href}`)), effects: [] }
  }

  return { state, effects: [{ type: 'openFile', path: href }] }
}

/** Blok mermaid pertama pada atau setelah posisi baca saat ini. */
function findMermaid(state: AppState): { source: string; line: number } | null {
  const lines = state.doc.lines
  for (let i = state.top; i < lines.length; i++) {
    const source = lines[i]?.image?.mermaidSource
    if (source !== undefined) return { source, line: i }
  }
  for (let i = 0; i < state.top; i++) {
    const source = lines[i]?.image?.mermaidSource
    if (source !== undefined) return { source, line: i }
  }
  return null
}

function reduceSearch(state: AppState, event: KeyEvent): Result {
  if (event.name === 'escape') {
    return { state: { ...state, mode: 'NORMAL', pendingQuery: '' }, effects: [] }
  }
  if (event.name === 'backspace') {
    return { state: { ...state, pendingQuery: state.pendingQuery.slice(0, -1) }, effects: [] }
  }
  if (event.name === 'enter') {
    const query = state.pendingQuery
    const base: AppState = { ...state, mode: 'NORMAL', pendingQuery: '', query }
    if (query.trim() === '') {
      return { state: { ...base, query: '', matches: [], matchIndex: -1 }, effects: [] }
    }
    const matches = find(state.doc.lines, query)
    if (matches.length === 0) {
      return {
        state: setStatus({ ...base, matches, matchIndex: -1 }, error(`Not found: ${query}`)),
        effects: [],
      }
    }
    const index = firstMatchFrom(matches, state.top)
    return { state: jumpToMatch({ ...base, matches, matchIndex: index }, index), effects: [] }
  }
  if (event.name === 'char' && event.char !== undefined) {
    return { state: { ...state, pendingQuery: state.pendingQuery + event.char }, effects: [] }
  }
  return { state, effects: [] }
}

function reduceToc(state: AppState, event: KeyEvent): Result {
  const last = state.doc.headings.length - 1
  const move = (delta: number): Result => ({
    state: { ...state, tocIndex: Math.min(last, Math.max(0, state.tocIndex + delta)) },
    effects: [],
  })

  switch (event.name) {
    case 'down':
      return move(1)
    case 'up':
      return move(-1)
    case 'char':
      if (event.char === 'j') return move(1)
      if (event.char === 'k') return move(-1)
      return { state: { ...state, mode: 'NORMAL' }, effects: [] }
    case 'enter': {
      const heading = state.doc.headings[state.tocIndex]
      if (heading === undefined) return { state: { ...state, mode: 'NORMAL' }, effects: [] }
      return {
        state: {
          ...state,
          mode: 'NORMAL',
          top: scrollToLine(heading.line, state.doc.lines.length, state.height),
        },
        effects: [],
      }
    }
    default:
      return { state: { ...state, mode: 'NORMAL' }, effects: [] }
  }
}

function reduceNormal(state: AppState, event: KeyEvent): Result {
  const none = (next: AppState): Result => ({ state: next, effects: [] })

  switch (event.name) {
    case 'down':
      return none(scrolled(state, 1))
    case 'up':
      return none(scrolled(state, -1))
    case 'pagedown':
      return none(scrolled(state, state.height))
    case 'pageup':
      return none(scrolled(state, -state.height))
    case 'home':
      return none({ ...state, top: 0 })
    case 'end':
      return none({ ...state, top: clampTop(Number.MAX_SAFE_INTEGER, state.doc.lines.length, state.height) })
    case 'wheeldown':
      return none(scrolled(state, 3))
    case 'wheelup':
      return none(scrolled(state, -3))
    case 'ctrl-d':
      return none(scrolled(state, halfPage(state)))
    case 'ctrl-u':
      return none(scrolled(state, -halfPage(state)))
    case 'ctrl-c':
      return { state, effects: [{ type: 'quit' }] }
    case 'escape':
      return none({ ...state, linkIndex: -1 })

    case 'tab':
    case 'shift-tab': {
      const total = state.doc.links.length
      if (total === 0) return none(setStatus(state, error('No links in this document')))
      const delta = event.name === 'tab' ? 1 : -1
      const next =
        state.linkIndex === -1
          ? delta === 1
            ? 0
            : total - 1
          : (state.linkIndex + delta + total) % total
      return none(focusLink(state, next))
    }

    case 'enter': {
      const link = state.doc.links[state.linkIndex]
      if (link === undefined) return none(state)
      return followLink(state, link)
    }

    case 'char':
      return reduceChar(state, event.char ?? '')

    default:
      return none(state)
  }
}

function reduceChar(state: AppState, char: string): Result {
  const none = (next: AppState): Result => ({ state: next, effects: [] })
  const total = state.doc.lines.length

  switch (char) {
    case 'j':
      return none(scrolled(state, 1))
    case 'k':
      return none(scrolled(state, -1))
    case ' ':
    case 'f':
      return none(scrolled(state, state.height))
    case 'b':
      return none(scrolled(state, -state.height))
    case 'd':
      return none(scrolled(state, halfPage(state)))
    case 'u':
      return none(scrolled(state, -halfPage(state)))
    case 'g':
      return none({ ...state, top: 0 })
    case 'G':
      return none({ ...state, top: clampTop(Number.MAX_SAFE_INTEGER, total, state.height) })
    case 'q':
      return { state, effects: [{ type: 'quit' }] }
    case 'r':
      return { state, effects: [{ type: 'reload' }] }
    case 'R': {
      const enabled = !state.watching
      return { state: { ...state, watching: enabled }, effects: [{ type: 'setWatch', enabled }] }
    }
    case '?':
      return none({ ...state, mode: 'HELP' })
    case '/':
      return none({ ...state, mode: 'SEARCH', pendingQuery: '' })
    case 'n':
    case 'N': {
      if (state.matches.length === 0) {
        return none(setStatus(state, error('No active search')))
      }
      const index = nextMatch(state.matches, state.matchIndex, char === 'n' ? 1 : -1)
      return none(jumpToMatch(state, index))
    }
    case 't':
    case 'o': {
      if (state.doc.headings.length === 0) {
        return none(setStatus(state, error('No headings in this document')))
      }
      return none({ ...state, mode: 'TOC', tocIndex: headingAtTop(state) })
    }
    case 'm': {
      const found = findMermaid(state)
      if (found === null) return none(setStatus(state, error('No mermaid diagram in this document')))
      return { state, effects: [{ type: 'renderMermaid', ...found }] }
    }
    case 'H':
      return { state, effects: [{ type: 'historyBack' }] }
    case 'L':
      return { state, effects: [{ type: 'historyForward' }] }
    default:
      return none(state)
  }
}

/**
 * Satu-satunya tempat event keyboard diterjemahkan menjadi perubahan state.
 * Selalu mengembalikan state baru; state masukan tidak pernah dimutasi.
 */
export function reduce(state: AppState, event: KeyEvent): Result {
  // Status dari aksi sebelumnya dibersihkan lebih dulu supaya pesan error tidak
  // menempel di layar selamanya.
  const cleared = state.status === null ? state : { ...state, status: null }

  switch (cleared.mode) {
    case 'SEARCH':
      return reduceSearch(cleared, event)
    case 'TOC':
      return reduceToc(cleared, event)
    case 'HELP':
      return { state: { ...cleared, mode: 'NORMAL' }, effects: [] }
    default:
      return reduceNormal(cleared, event)
  }
}
