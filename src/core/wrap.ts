import { graphemeWidth, graphemes } from './measure.js'
import type { Span, Style } from './types.js'

interface Atom {
  text: string
  style: Style
  href?: string
  kind: 'word' | 'space' | 'break'
  width: number
}

function sameStyle(a: Span, b: Span): boolean {
  return a.href === b.href && JSON.stringify(a.style) === JSON.stringify(b.style)
}

export function spansText(spans: Span[]): string {
  return spans.map((span) => span.text).join('')
}

export function spansWidth(spans: Span[]): number {
  let width = 0
  for (const span of spans) {
    for (const grapheme of graphemes(span.text)) width += graphemeWidth(grapheme)
  }
  return width
}

function textWidth(text: string): number {
  let width = 0
  for (const grapheme of graphemes(text)) width += graphemeWidth(grapheme)
  return width
}

function atomize(spans: Span[]): Atom[] {
  const atoms: Atom[] = []
  for (const span of spans) {
    for (const piece of span.text.split(/(\n|[ \t]+)/)) {
      if (piece === '') continue
      const kind: Atom['kind'] =
        piece === '\n' ? 'break' : /^[ \t]+$/.test(piece) ? 'space' : 'word'
      atoms.push({
        text: piece,
        style: span.style,
        href: span.href,
        kind,
        width: textWidth(piece),
      })
    }
  }
  return atoms
}

/** Memecah satu kata yang lebih lebar dari `width` menjadi beberapa potongan. */
function hardSplit(atom: Atom, width: number): Atom[] {
  const out: Atom[] = []
  let buffer = ''
  let used = 0
  for (const grapheme of graphemes(atom.text)) {
    const w = graphemeWidth(grapheme)
    if (used + w > width && buffer !== '') {
      out.push({ ...atom, text: buffer, width: used })
      buffer = ''
      used = 0
    }
    buffer += grapheme
    used += w
  }
  if (buffer !== '') out.push({ ...atom, text: buffer, width: used })
  return out
}

function coalesce(atoms: Atom[]): Span[] {
  const spans: Span[] = []
  for (const atom of atoms) {
    const span: Span =
      atom.href === undefined
        ? { text: atom.text, style: atom.style }
        : { text: atom.text, style: atom.style, href: atom.href }
    const last = spans[spans.length - 1]
    if (last && sameStyle(last, span)) last.text += span.text
    else spans.push(span)
  }
  return spans
}

/**
 * Memecah sederet span menjadi beberapa baris pada batas kata, mempertahankan
 * style dan href saat span terpotong. Selalu mengembalikan minimal satu baris.
 */
export function wrapSpans(spans: Span[], width: number): Span[][] {
  const limit = Math.max(1, Math.floor(width))
  const lines: Atom[][] = []
  let current: Atom[] = []
  let used = 0

  const flush = (): void => {
    while (current.length > 0 && current[current.length - 1]!.kind === 'space') current.pop()
    lines.push(current)
    current = []
    used = 0
  }

  for (const atom of atomize(spans)) {
    if (atom.kind === 'break') {
      flush()
      continue
    }
    if (atom.kind === 'space') {
      if (used === 0) continue
      if (used + atom.width > limit) flush()
      else {
        current.push(atom)
        used += atom.width
      }
      continue
    }
    if (atom.width > limit) {
      for (const piece of hardSplit(atom, limit)) {
        if (used + piece.width > limit) flush()
        current.push(piece)
        used += piece.width
      }
      continue
    }
    if (used + atom.width > limit) flush()
    current.push(atom)
    used += atom.width
  }
  flush()

  return lines.map(coalesce).map((line) => (line.length === 0 ? [{ text: '', style: {} }] : line))
}
