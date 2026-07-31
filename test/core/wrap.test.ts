import { describe, expect, it } from 'vitest'
import type { Span } from '../../src/core/types.js'
import { spansText, spansWidth, wrapSpans } from '../../src/core/wrap.js'

const plain = (text: string): Span => ({ text, style: {} })
const bold = (text: string): Span => ({ text, style: { bold: true } })

const textOf = (lines: Span[][]): string[] => lines.map(spansText)

describe('wrapSpans', () => {
  it('mengembalikan satu baris bila teks lebih pendek dari lebar', () => {
    expect(textOf(wrapSpans([plain('hello world')], 20))).toEqual(['hello world'])
  })

  it('memecah pada batas kata', () => {
    expect(textOf(wrapSpans([plain('the quick brown fox')], 10))).toEqual([
      'the quick',
      'brown fox',
    ])
  })

  it('membuang spasi di ujung baris', () => {
    for (const line of wrapSpans([plain('aaa bbb ccc')], 7)) {
      expect(spansText(line)).not.toMatch(/\s$/)
    }
  })

  it('memotong keras kata yang lebih panjang dari lebar', () => {
    expect(textOf(wrapSpans([plain('abcdefghij')], 4))).toEqual(['abcd', 'efgh', 'ij'])
  })

  it('mempertahankan style saat span terpotong antar baris', () => {
    const lines = wrapSpans([plain('aaa '), bold('bbb ccc')], 7)
    expect(textOf(lines)).toEqual(['aaa bbb', 'ccc'])
    expect(lines[1]![0]!.style.bold).toBe(true)
  })

  it('mempertahankan href saat span terpotong', () => {
    const lines = wrapSpans([{ text: 'link text here', style: {}, href: 'http://x' }], 6)
    expect(lines.length).toBeGreaterThan(1)
    for (const line of lines) {
      for (const span of line) expect(span.href).toBe('http://x')
    }
  })

  it('menghitung lebar CJK sebagai dua kolom', () => {
    expect(textOf(wrapSpans([plain('漢字漢字')], 4))).toEqual(['漢字', '漢字'])
  })

  it('menghormati newline eksplisit di dalam span', () => {
    expect(textOf(wrapSpans([plain('a\nb')], 20))).toEqual(['a', 'b'])
  })

  it('mengembalikan satu baris kosong untuk input kosong', () => {
    expect(textOf(wrapSpans([], 10))).toEqual([''])
    expect(textOf(wrapSpans([plain('')], 10))).toEqual([''])
  })

  it('menggabungkan span berdampingan yang style-nya sama', () => {
    const lines = wrapSpans([plain('aa'), plain(' bb')], 20)
    expect(lines[0]).toHaveLength(1)
    expect(spansText(lines[0]!)).toBe('aa bb')
  })

  it('lebar minimal 1 kolom tetap menghasilkan output', () => {
    expect(textOf(wrapSpans([plain('ab')], 1))).toEqual(['a', 'b'])
  })

  it('lebar nol diperlakukan sebagai satu kolom, bukan loop tak berujung', () => {
    expect(textOf(wrapSpans([plain('ab')], 0))).toEqual(['a', 'b'])
  })

  it('tidak menghasilkan baris yang lebih lebar dari batas', () => {
    const lines = wrapSpans([plain('satu dua tiga empat lima enam tujuh delapan')], 11)
    for (const line of lines) expect(spansWidth(line)).toBeLessThanOrEqual(11)
  })
})

describe('spansWidth', () => {
  it('menjumlahkan lebar visual semua span', () => {
    expect(spansWidth([plain('ab'), plain('漢')])).toBe(4)
  })

  it('array kosong lebarnya 0', () => {
    expect(spansWidth([])).toBe(0)
  })
})

describe('spansText', () => {
  it('menggabungkan teks tanpa pemisah', () => {
    expect(spansText([plain('ab'), bold('cd')])).toBe('abcd')
  })
})
