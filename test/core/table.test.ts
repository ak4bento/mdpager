import { describe, expect, it } from 'vitest'
import { stringWidth } from '../../src/core/measure.js'
import { parse } from '../../src/core/parse.js'
import { computeColumnWidths } from '../../src/core/render/block/table.js'
import { render } from '../../src/core/render/index.js'
import { resolveTheme } from '../../src/core/theme.js'
import { spansText } from '../../src/core/wrap.js'

const theme = resolveTheme('dark')
const text = (src: string, width = 40) =>
  render(parse(src), { width, theme, path: 'x.md' }).lines.map((l) => spansText(l.spans))

const TABLE = '| Nama | Umur |\n|------|------|\n| Ani  | 30   |\n| Budi | 7    |'

describe('computeColumnWidths', () => {
  it('memakai lebar sel terlebar per kolom', () => {
    expect(
      computeColumnWidths(
        [
          ['ab', 'c'],
          ['a', 'defg'],
        ],
        80,
      ),
    ).toEqual([2, 4])
  })

  it('menskalakan proporsional bila total melebihi ruang', () => {
    const widths = computeColumnWidths([['a'.repeat(50), 'b'.repeat(50)]], 20)
    expect(widths.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(20)
    for (const w of widths) expect(w).toBeGreaterThanOrEqual(1)
  })

  it('menghitung lebar visual CJK', () => {
    expect(computeColumnWidths([['漢字']], 80)).toEqual([4])
  })

  it('menerima tabel tanpa baris', () => {
    expect(computeColumnWidths([], 80)).toEqual([])
  })

  it('menerima baris dengan jumlah sel berbeda', () => {
    expect(computeColumnWidths([['a'], ['b', 'cc']], 80)).toEqual([1, 2])
  })
})

describe('render table', () => {
  it('menggambar border box-drawing', () => {
    const joined = text(TABLE).join('\n')
    expect(joined).toContain('┌')
    expect(joined).toContain('┼')
    expect(joined).toContain('┘')
  })

  it('menampilkan semua isi sel', () => {
    const joined = text(TABLE).join('\n')
    for (const value of ['Nama', 'Umur', 'Ani', '30', 'Budi', '7']) {
      expect(joined).toContain(value)
    }
  })

  it('semua baris tabel punya lebar visual sama', () => {
    const rows = text(TABLE).filter((l) => /[│┌┼└]/.test(l))
    expect(new Set(rows.map(stringWidth)).size).toBe(1)
  })

  it('menandai baris dengan kind table', () => {
    const d = render(parse(TABLE), { width: 40, theme, path: 'x.md' })
    expect(d.lines.filter((l) => l.kind === 'table').length).toBeGreaterThan(3)
  })

  it('menghormati alignment kanan', () => {
    const line = text('| a |\n|--:|\n| 1 |', 20).find((l) => l.includes('1'))!
    expect(line).toMatch(/1\s*│\s*$/)
  })

  it('menghormati alignment tengah', () => {
    const line = text('| head |\n|:----:|\n| x |', 20).find((l) => l.includes('x'))!
    expect(line).toMatch(/│\s+x\s+│/)
  })

  it('alignment kiri sebagai default', () => {
    const line = text('| head |\n|------|\n| x |', 20).find((l) => l.includes('x'))!
    expect(line).toMatch(/│ x/)
  })

  it('tidak melebihi lebar terminal walau sel sangat panjang', () => {
    const long = 'y'.repeat(200)
    for (const line of text(`| a |\n|---|\n| ${long} |`, 30)) {
      expect(stringWidth(line)).toBeLessThanOrEqual(30)
    }
  })

  it('sel yang dipotong diberi penanda', () => {
    const long = 'y'.repeat(200)
    expect(text(`| a |\n|---|\n| ${long} |`, 30).join('\n')).toContain('…')
  })

  it('menerima sel kosong', () => {
    expect(() => text('| a | b |\n|---|---|\n|   | 2 |')).not.toThrow()
  })

  it('menerima jumlah sel yang tidak konsisten antar baris', () => {
    expect(() => text('| a | b |\n|---|---|\n| 1 |')).not.toThrow()
  })

  it('header dirender bold', () => {
    const d = render(parse(TABLE), { width: 40, theme, path: 'x.md' })
    const headerLine = d.lines.find((l) => spansText(l.spans).includes('Nama'))!
    expect(headerLine.spans.some((s) => s.style.bold === true)).toBe(true)
  })

  it('mempertahankan style inline di dalam sel', () => {
    const d = render(parse('| a |\n|---|\n| `kode` |'), { width: 40, theme, path: 'x.md' })
    const row = d.lines.find((l) => spansText(l.spans).includes('kode'))!
    expect(row.spans.some((s) => s.style.fg === theme.code.fg)).toBe(true)
  })

  it('tabel di dalam blockquote tetap sejajar', () => {
    const lines = text(`> ${TABLE.split('\n').join('\n> ')}`, 44).filter((l) => l.includes('│'))
    expect(new Set(lines.map(stringWidth)).size).toBe(1)
  })
})
