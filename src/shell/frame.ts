import { type AnsiOptions, CLEAR_LINE, spansToAnsi } from '../core/ansi.js'
import { truncateToWidth } from '../core/measure.js'
import type { Theme } from '../core/theme.js'
import type { Span } from '../core/types.js'
import { applyFocusedLink, applyMatches } from '../view/highlight.js'
import { slice } from '../view/viewport.js'
import type { AppState } from './app.js'
import { overlayHelp } from './help.js'
import { renderFooter, renderHeader } from './statusbar.js'
import { overlayToc } from './toc.js'

/** Di bawah lebar ini tidak ada tata letak yang masih bisa dibaca. */
export const MIN_WIDTH = 20

/** Layar pengganti saat terminal terlalu sempit untuk menampilkan apa pun. */
function tooNarrowFrame(state: AppState, theme: Theme, opts: AnsiOptions): string[] {
  // Pesan harus tetap utuh pada lebar sesempit mungkin, jadi sengaja pendek.
  const message = `min ${MIN_WIDTH} cols`
  const rows: Span[][] = Array.from({ length: state.height + 2 }, () => [])
  const middle = Math.floor((state.height + 2) / 2)
  rows[middle] = [{ text: truncateToWidth(message, Math.max(0, state.width)), style: theme.statusError }]
  return rows.map((line) => spansToAnsi(line, opts) + CLEAR_LINE)
}

/**
 * Menyusun seluruh isi layar sebagai fungsi murni dari state. Tepat
 * `state.height + 2` baris: satu header, isi, satu footer.
 *
 * Dipisah dari screen.ts justru supaya komposisi tampilan — highlight, overlay,
 * status bar — bisa diuji tanpa terminal.
 */
export function buildFrame(state: AppState, theme: Theme, opts: AnsiOptions): string[] {
  if (state.width < MIN_WIDTH) return tooNarrowFrame(state, theme, opts)

  const focused = state.linkIndex === -1 ? null : (state.doc.links[state.linkIndex] ?? null)
  const current = state.matchIndex === -1 ? null : (state.matches[state.matchIndex] ?? null)

  let content: Span[][] = slice(state.doc.lines, state.top, state.height).map((line, offset) => {
    const lineNumber = state.top + offset
    const onLine = state.matches.filter((match) => match.line === lineNumber)
    let out = onLine.length === 0 ? line : applyMatches(line, onLine, current, theme)
    if (focused !== null && focused.line === lineNumber) {
      out = applyFocusedLink(out, focused, theme)
    }
    return out.spans
  })

  while (content.length < state.height) content.push([])

  if (state.mode === 'TOC') content = overlayToc(content, state, theme)
  else if (state.mode === 'HELP') content = overlayHelp(content, state, theme)

  return [
    spansToAnsi(renderHeader(state, theme, state.width), opts) + CLEAR_LINE,
    ...content.map((line) => spansToAnsi(line, opts) + CLEAR_LINE),
    spansToAnsi(renderFooter(state, theme, state.width), opts) + CLEAR_LINE,
  ]
}
