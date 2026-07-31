import { graphemeWidth, graphemes } from '../core/measure.js'
import type { Line } from '../core/types.js'

export interface Match {
  line: number
  /** Kolom awal dalam satuan lebar visual, konsisten dengan LinkTarget. */
  startCol: number
  /** Panjang match dalam satuan lebar visual. */
  length: number
}

export function lineText(line: Line): string {
  return line.spans.map((span) => span.text).join('')
}

/**
 * Memetakan indeks string ke kolom visual. Dibutuhkan karena pencarian bekerja
 * pada string sementara highlight bekerja pada kolom terminal.
 */
function columnMap(text: string): { columnAt: number[]; total: number } {
  const columnAt: number[] = []
  let column = 0
  for (const grapheme of graphemes(text)) {
    for (let i = 0; i < grapheme.length; i++) columnAt.push(column)
    column += graphemeWidth(grapheme)
  }
  columnAt.push(column)
  return { columnAt, total: column }
}

/**
 * Mencari `query` secara literal dan case-insensitive pada teks setiap baris.
 * Pencocokan literal, bukan regex, karena itu yang diharapkan pembaca dokumen.
 */
export function find(lines: Line[], query: string): Match[] {
  const needle = query.trim().toLowerCase()
  if (needle === '') return []

  const matches: Match[] = []
  for (const [index, line] of lines.entries()) {
    const text = lineText(line)
    const haystack = text.toLowerCase()
    if (!haystack.includes(needle)) continue

    const { columnAt } = columnMap(text)
    let from = 0
    for (;;) {
      const at = haystack.indexOf(needle, from)
      if (at === -1) break
      const startCol = columnAt[at] ?? 0
      const endCol = columnAt[at + needle.length] ?? startCol
      matches.push({ line: index, startCol, length: Math.max(1, endCol - startCol) })
      from = at + needle.length
    }
  }
  return matches
}

/** Indeks match berikutnya dengan wrap-around. -1 bila tidak ada match. */
export function nextMatch(matches: Match[], current: number, direction: 1 | -1): number {
  if (matches.length === 0) return -1
  if (current < 0) return direction === 1 ? 0 : matches.length - 1
  return (current + direction + matches.length) % matches.length
}

/** Match pertama pada atau setelah baris tertentu, jatuh ke match pertama bila tidak ada. */
export function firstMatchFrom(matches: Match[], line: number): number {
  if (matches.length === 0) return -1
  const found = matches.findIndex((match) => match.line >= line)
  return found === -1 ? 0 : found
}
