import { describe, expect, it } from 'vitest'
import type { Line } from '../../src/core/types.js'
import { clampTop, percentAt, scrollBy, scrollToLine, slice } from '../../src/view/viewport.js'

const lines = (count: number): Line[] =>
  Array.from({ length: count }, (_, i) => ({
    spans: [{ text: `baris ${i}`, style: {} }],
    kind: 'text' as const,
  }))

describe('clampTop', () => {
  it('menahan nilai negatif di 0', () => {
    expect(clampTop(-5, 100, 10)).toBe(0)
  })

  it('tidak melewati baris terakhir yang masih mengisi layar', () => {
    expect(clampTop(999, 100, 10)).toBe(90)
  })

  it('dokumen lebih pendek dari layar selalu di 0', () => {
    expect(clampTop(5, 3, 10)).toBe(0)
  })

  it('dokumen kosong selalu di 0', () => {
    expect(clampTop(3, 0, 10)).toBe(0)
  })

  it('membiarkan nilai yang sudah valid', () => {
    expect(clampTop(42, 100, 10)).toBe(42)
  })

  it('tinggi nol tidak menghasilkan nilai negatif', () => {
    expect(clampTop(5, 10, 0)).toBeGreaterThanOrEqual(0)
  })
})

describe('slice', () => {
  it('mengembalikan tepat sebanyak height', () => {
    expect(slice(lines(100), 10, 5)).toHaveLength(5)
  })

  it('mengembalikan lebih sedikit di akhir dokumen', () => {
    expect(slice(lines(12), 10, 5)).toHaveLength(2)
  })

  it('mengembalikan baris yang benar', () => {
    const out = slice(lines(100), 3, 2)
    expect(out.map((l) => l.spans[0]!.text)).toEqual(['baris 3', 'baris 4'])
  })

  it('top di luar batas mengembalikan array kosong', () => {
    expect(slice(lines(5), 99, 10)).toEqual([])
  })

  it('dokumen kosong mengembalikan array kosong', () => {
    expect(slice([], 0, 10)).toEqual([])
  })
})

describe('scrollBy', () => {
  it('maju sesuai delta', () => {
    expect(scrollBy(10, 5, 100, 10)).toBe(15)
  })

  it('mundur sesuai delta', () => {
    expect(scrollBy(10, -5, 100, 10)).toBe(5)
  })

  it('ter-clamp di awal', () => {
    expect(scrollBy(2, -10, 100, 10)).toBe(0)
  })

  it('ter-clamp di akhir', () => {
    expect(scrollBy(85, 50, 100, 10)).toBe(90)
  })
})

describe('scrollToLine', () => {
  it('menempatkan baris target di sepertiga atas layar', () => {
    expect(scrollToLine(50, 100, 30)).toBe(40)
  })

  it('ter-clamp di awal dokumen', () => {
    expect(scrollToLine(1, 100, 30)).toBe(0)
  })

  it('ter-clamp di akhir dokumen', () => {
    expect(scrollToLine(99, 100, 30)).toBe(70)
  })

  it('dokumen lebih pendek dari layar tetap di 0', () => {
    expect(scrollToLine(3, 5, 30)).toBe(0)
  })
})

describe('percentAt', () => {
  it('0 persen di awal', () => {
    expect(percentAt(0, 100, 10)).toBe(0)
  })

  it('100 persen di akhir', () => {
    expect(percentAt(90, 100, 10)).toBe(100)
  })

  it('100 persen bila dokumen lebih pendek dari layar', () => {
    expect(percentAt(0, 5, 10)).toBe(100)
  })

  it('nilai di antara dibulatkan', () => {
    expect(percentAt(45, 100, 10)).toBe(50)
  })

  it('dokumen kosong 100 persen', () => {
    expect(percentAt(0, 0, 10)).toBe(100)
  })
})
