/**
 * Pengukuran lebar visual teks di terminal.
 *
 * Memakai Intl.Segmenter untuk memecah teks jadi grapheme cluster, sehingga
 * emoji ZWJ dan combining mark ditangani benar tanpa tabel Unicode manual.
 */

const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' })

/** SGR (`ESC [ ... m`) dan OSC (`ESC ] ... BEL|ST`). */
export const ANSI_PATTERN = /\x1b\[[0-9;:?]*[A-Za-z]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g

/** Rentang code point yang menempati dua kolom terminal, terurut menaik. */
const WIDE_RANGES: ReadonlyArray<readonly [number, number]> = [
  [0x1100, 0x115f],
  [0x2e80, 0x303e],
  [0x3041, 0x33ff],
  [0x3400, 0x4dbf],
  [0x4e00, 0x9fff],
  [0xa000, 0xa4cf],
  [0xa960, 0xa97f],
  [0xac00, 0xd7a3],
  [0xf900, 0xfaff],
  [0xfe10, 0xfe19],
  [0xfe30, 0xfe6f],
  [0xff00, 0xff60],
  [0xffe0, 0xffe6],
  [0x1f004, 0x1f004],
  [0x1f0cf, 0x1f0cf],
  [0x1f18e, 0x1f18e],
  [0x1f191, 0x1f19a],
  [0x1f200, 0x1f320],
  [0x1f330, 0x1f335],
  [0x1f337, 0x1f37c],
  [0x1f380, 0x1f393],
  [0x1f3a0, 0x1f3ca],
  [0x1f3cf, 0x1f3d3],
  [0x1f3e0, 0x1f3f0],
  [0x1f3f4, 0x1f3f4],
  [0x1f3f8, 0x1f43e],
  [0x1f440, 0x1f440],
  [0x1f442, 0x1f4fc],
  [0x1f4ff, 0x1f53d],
  [0x1f54b, 0x1f54e],
  [0x1f550, 0x1f567],
  [0x1f57a, 0x1f57a],
  [0x1f595, 0x1f596],
  [0x1f5a4, 0x1f5a4],
  [0x1f5fb, 0x1f64f],
  [0x1f680, 0x1f6c5],
  [0x1f6cc, 0x1f6cc],
  [0x1f6d0, 0x1f6d2],
  [0x1f6eb, 0x1f6ec],
  [0x1f6f4, 0x1f6fc],
  [0x1f7e0, 0x1f7eb],
  [0x1f90c, 0x1f9ff],
  [0x1fa70, 0x1faff],
  [0x20000, 0x2fffd],
  [0x30000, 0x3fffd],
]

function inRanges(cp: number, ranges: ReadonlyArray<readonly [number, number]>): boolean {
  let lo = 0
  let hi = ranges.length - 1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    const range = ranges[mid]!
    if (cp < range[0]) hi = mid - 1
    else if (cp > range[1]) lo = mid + 1
    else return true
  }
  return false
}

function isZeroWidth(cp: number): boolean {
  if (cp === 0x200b || cp === 0x200d || cp === 0xfeff) return true
  if (cp >= 0xfe00 && cp <= 0xfe0f) return true
  if (cp >= 0x0300 && cp <= 0x036f) return true
  if (cp >= 0x1ab0 && cp <= 0x1aff) return true
  if (cp >= 0x20d0 && cp <= 0x20ff) return true
  return false
}

function isControl(cp: number): boolean {
  return cp < 0x20 || (cp >= 0x7f && cp <= 0x9f)
}

export function graphemes(text: string): string[] {
  const out: string[] = []
  for (const { segment } of segmenter.segment(text)) out.push(segment)
  return out
}

export function graphemeWidth(grapheme: string): number {
  const first = grapheme.codePointAt(0)
  if (first === undefined) return 0
  if (isControl(first)) return 0
  for (const char of grapheme) {
    const cp = char.codePointAt(0)!
    if (inRanges(cp, WIDE_RANGES)) return 2
  }
  if (isZeroWidth(first)) return 0
  return 1
}

export function stringWidth(text: string): number {
  const plain = text.replace(ANSI_PATTERN, '')
  let width = 0
  for (const grapheme of graphemes(plain)) width += graphemeWidth(grapheme)
  return width
}

export function truncateToWidth(text: string, width: number): string {
  if (width <= 0) return ''
  let out = ''
  let used = 0
  for (const grapheme of graphemes(text)) {
    const w = graphemeWidth(grapheme)
    if (used + w > width) break
    out += grapheme
    used += w
  }
  return out
}
