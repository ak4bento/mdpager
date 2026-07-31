import { describe, expect, it } from 'vitest'
import { resolveTheme } from '../../src/core/theme.js'
import type { Line, Span } from '../../src/core/types.js'
import { spansText } from '../../src/core/wrap.js'
import { applyFocusedLink, applyMatches, splitSpansAt } from '../../src/view/highlight.js'
import { lineText } from '../../src/view/search.js'

const theme = resolveTheme('dark')
const span = (text: string, style = {}): Span => ({ text, style })
const line = (...spans: Span[]): Line => ({ spans, kind: 'text' })

describe('splitSpansAt', () => {
  it('kolom 0 memberi bagian kiri kosong', () => {
    const [left, right] = splitSpansAt([span('abc')], 0)
    expect(spansText(left)).toBe('')
    expect(spansText(right)).toBe('abc')
  })

  it('kolom melebihi total memberi bagian kanan kosong', () => {
    const [left, right] = splitSpansAt([span('abc')], 99)
    expect(spansText(left)).toBe('abc')
    expect(spansText(right)).toBe('')
  })

  it('batas tepat antar span tidak memecah span', () => {
    const [left, right] = splitSpansAt([span('ab'), span('cd')], 2)
    expect(left).toHaveLength(1)
    expect(spansText(left)).toBe('ab')
    expect(spansText(right)).toBe('cd')
  })

  it('memecah di tengah span dan mempertahankan style', () => {
    const [left, right] = splitSpansAt([span('abcd', { bold: true })], 2)
    expect(spansText(left)).toBe('ab')
    expect(spansText(right)).toBe('cd')
    expect(left[0]!.style.bold).toBe(true)
    expect(right[0]!.style.bold).toBe(true)
  })

  it('mempertahankan href saat memecah', () => {
    const [left, right] = splitSpansAt([{ text: 'abcd', style: {}, href: 'u' }], 2)
    expect(left[0]!.href).toBe('u')
    expect(right[0]!.href).toBe('u')
  })

  it('memecah pada kolom visual, bukan indeks string', () => {
    const [left, right] = splitSpansAt([span('漢字ab')], 4)
    expect(spansText(left)).toBe('漢字')
    expect(spansText(right)).toBe('ab')
  })

  it('tidak memecah grapheme lebar 2 menjadi separuh', () => {
    const [left, right] = splitSpansAt([span('漢字')], 3)
    expect(spansText(left) + spansText(right)).toBe('漢字')
  })
})

describe('applyMatches', () => {
  const source = line(span('satu dua tiga'))

  it('tidak mengubah teks baris', () => {
    const out = applyMatches(source, [{ line: 0, startCol: 5, length: 3 }], null, theme)
    expect(lineText(out)).toBe(lineText(source))
  })

  it('memberi style match pada rentang yang cocok', () => {
    const out = applyMatches(source, [{ line: 0, startCol: 5, length: 3 }], null, theme)
    const hit = out.spans.find((s) => s.text === 'dua')!
    expect(hit.style.bg).toBe(theme.match.bg)
  })

  it('memberi style berbeda pada match yang sedang aktif', () => {
    const current = { line: 0, startCol: 5, length: 3 }
    const out = applyMatches(source, [current], current, theme)
    const hit = out.spans.find((s) => s.text === 'dua')!
    expect(hit.style.bg).toBe(theme.matchCurrent.bg)
  })

  it('menangani dua match pada satu baris', () => {
    const out = applyMatches(
      line(span('aa bb aa')),
      [
        { line: 0, startCol: 0, length: 2 },
        { line: 0, startCol: 6, length: 2 },
      ],
      null,
      theme,
    )
    expect(out.spans.filter((s) => s.style.bg === theme.match.bg)).toHaveLength(2)
    expect(lineText(out)).toBe('aa bb aa')
  })

  it('daftar match kosong mengembalikan baris apa adanya', () => {
    expect(applyMatches(source, [], null, theme)).toEqual(source)
  })

  it('mempertahankan style asal di luar rentang match', () => {
    const styled = line(span('satu ', { bold: true }), span('dua'))
    const out = applyMatches(styled, [{ line: 0, startCol: 5, length: 3 }], null, theme)
    expect(out.spans.find((s) => s.text === 'satu ')!.style.bold).toBe(true)
  })
})

describe('applyFocusedLink', () => {
  it('memberi style fokus hanya pada rentang link', () => {
    const source = line(span('lihat '), { text: 'situs', style: {}, href: 'u' }, span(' ini'))
    const out = applyFocusedLink(source, { href: 'u', line: 0, startCol: 6, endCol: 11 }, theme)
    expect(out.spans.find((s) => s.text === 'situs')!.style.bold).toBe(true)
    expect(out.spans.find((s) => s.text === 'lihat ')!.style.bold).toBeUndefined()
    expect(lineText(out)).toBe(lineText(source))
  })

  it('link null mengembalikan baris apa adanya', () => {
    const source = line(span('teks'))
    expect(applyFocusedLink(source, null, theme)).toEqual(source)
  })
})
