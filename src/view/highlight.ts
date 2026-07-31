import { graphemeWidth, graphemes } from '../core/measure.js'
import type { Theme } from '../core/theme.js'
import type { Line, LinkTarget, Span, Style } from '../core/types.js'
import type { Match } from './search.js'

/**
 * Memecah deretan span pada kolom visual tertentu. Grapheme lebar 2 tidak
 * pernah dibelah: bila kolom jatuh di tengahnya, grapheme itu masuk ke bagian
 * kiri seluruhnya.
 */
export function splitSpansAt(spans: Span[], col: number): [Span[], Span[]] {
  if (col <= 0) return [[], spans]

  const left: Span[] = []
  const right: Span[] = []
  let used = 0

  for (const span of spans) {
    if (used >= col) {
      right.push(span)
      continue
    }
    let head = ''
    let tail = ''
    for (const grapheme of graphemes(span.text)) {
      if (used < col) {
        head += grapheme
        used += graphemeWidth(grapheme)
      } else {
        tail += grapheme
      }
    }
    if (head !== '') left.push({ ...span, text: head })
    if (tail !== '') right.push({ ...span, text: tail })
  }

  return [left, right]
}

/** Mengambil potongan span antara dua kolom visual. */
function sliceSpans(spans: Span[], startCol: number, endCol: number): [Span[], Span[], Span[]] {
  const [before, rest] = splitSpansAt(spans, startCol)
  const [middle, after] = splitSpansAt(rest, endCol - startCol)
  return [before, middle, after]
}

function overlay(spans: Span[], style: Style): Span[] {
  return spans.map((span) => ({ ...span, style: { ...span.style, ...style } }))
}

/**
 * Menerapkan style highlight pada setiap match di satu baris. Teks baris tidak
 * pernah berubah — hanya style-nya.
 *
 * `matches` harus sudah berisi match untuk baris ini saja; pemanggil yang
 * memfilter, supaya fungsi ini tidak perlu tahu nomor barisnya sendiri.
 */
export function applyMatches(
  line: Line,
  matches: Match[],
  current: Match | null,
  theme: Theme,
): Line {
  if (matches.length === 0) return line

  // Diproses dari kanan ke kiri supaya kolom match yang belum diproses tidak
  // bergeser akibat pemecahan span di sebelah kirinya.
  const sorted = [...matches].sort((a, b) => b.startCol - a.startCol)
  let spans = line.spans

  for (const match of sorted) {
    const isCurrent =
      current !== null && current.line === match.line && current.startCol === match.startCol
    const style = isCurrent ? theme.matchCurrent : theme.match
    const [before, middle, after] = sliceSpans(spans, match.startCol, match.startCol + match.length)
    spans = [...before, ...overlay(middle, style), ...after]
  }

  return { ...line, spans }
}

/** Menandai link yang sedang difokuskan dengan style berbeda. */
export function applyFocusedLink(line: Line, link: LinkTarget | null, theme: Theme): Line {
  if (link === null) return line
  const [before, middle, after] = sliceSpans(line.spans, link.startCol, link.endCol)
  return { ...line, spans: [...before, ...overlay(middle, theme.linkFocused), ...after] }
}
