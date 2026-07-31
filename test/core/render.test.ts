import { describe, expect, it } from 'vitest'
import { parse } from '../../src/core/parse.js'
import { render } from '../../src/core/render/index.js'
import { resolveTheme } from '../../src/core/theme.js'
import type { Doc } from '../../src/core/types.js'
import { spansText } from '../../src/core/wrap.js'
import { stringWidth } from '../../src/core/measure.js'

const theme = resolveTheme('dark')
const doc = (src: string, width = 40): Doc => render(parse(src), { width, theme, path: 'test.md' })
const text = (d: Doc): string[] => d.lines.map((line) => spansText(line.spans))

describe('render', () => {
  it('paragraf di-wrap sesuai lebar', () => {
    const d = doc('satu dua tiga empat lima enam tujuh delapan sembilan', 20)
    for (const line of text(d)) expect(stringWidth(line)).toBeLessThanOrEqual(20)
    expect(text(d).join(' ')).toContain('sembilan')
  })

  it('mendaftarkan heading beserta nomor barisnya', () => {
    const d = doc('# Satu\n\nisi\n\n## Dua')
    expect(d.headings.map((h) => h.text)).toEqual(['Satu', 'Dua'])
    expect(d.headings.map((h) => h.depth)).toEqual([1, 2])
    expect(text(d)[d.headings[0]!.line]).toContain('Satu')
    expect(text(d)[d.headings[1]!.line]).toContain('Dua')
  })

  it('judul dokumen diambil dari heading pertama', () => {
    expect(doc('# Judul Utama\n\nisi').title).toBe('Judul Utama')
  })

  it('judul jatuh ke nama file bila tak ada heading', () => {
    expect(doc('cuma teks').title).toBe('test.md')
  })

  it('mendaftarkan link beserta posisi kolomnya', () => {
    const d = doc('lihat [situs](http://a) ini')
    expect(d.links).toHaveLength(1)
    const link = d.links[0]!
    expect(link.href).toBe('http://a')
    const lineText = spansText(d.lines[link.line]!.spans)
    expect([...lineText].slice(link.startCol, link.endCol).join('')).toBe('situs')
  })

  it('menggabungkan span link berurutan menjadi satu target', () => {
    const d = doc('[**tebal** biasa](http://a)')
    expect(d.links).toHaveLength(1)
  })

  it('list bullet memakai penanda dan indentasi', () => {
    expect(text(doc('- satu\n- dua')).some((l) => l.includes('•') && l.includes('satu'))).toBe(true)
  })

  it('list bernomor memakai angka aslinya', () => {
    expect(text(doc('3. tiga\n4. empat')).some((l) => l.includes('3.') && l.includes('tiga'))).toBe(
      true,
    )
  })

  it('list bersarang di-indent lebih dalam', () => {
    const lines = text(doc('- luar\n  - dalam')).filter((l) => l.trim() !== '')
    const outer = lines.find((l) => l.includes('luar'))!
    const inner = lines.find((l) => l.includes('dalam'))!
    expect(inner.search(/\S/)).toBeGreaterThan(outer.search(/\S/))
  })

  it('task list dirender dengan checkbox', () => {
    const joined = text(doc('- [x] selesai\n- [ ] belum')).join('\n')
    expect(joined).toContain('☑')
    expect(joined).toContain('☐')
  })

  it('item list panjang di-wrap dengan indentasi sejajar teks', () => {
    const lines = text(doc('- ' + 'kata '.repeat(20), 30)).filter((l) => l.trim() !== '')
    expect(lines.length).toBeGreaterThan(1)
    const bulletCol = lines[0]!.indexOf('•')
    expect(lines[1]!.search(/\S/)).toBeGreaterThan(bulletCol)
  })

  it('blockquote diberi bar di kiri', () => {
    expect(text(doc('> kutipan')).some((l) => l.includes('│') && l.includes('kutipan'))).toBe(true)
  })

  it('blockquote bersarang punya dua bar', () => {
    expect(text(doc('> > dalam')).some((l) => (l.match(/│/g) ?? []).length >= 2)).toBe(true)
  })

  it('thematic break jadi garis', () => {
    const rule = doc('a\n\n---\n\nb', 20).lines.find((l) => l.kind === 'rule')!
    expect(stringWidth(spansText(rule.spans))).toBeGreaterThan(10)
  })

  it('footnote dikumpulkan di akhir dokumen', () => {
    const lines = text(doc('teks[^1]\n\n[^1]: catatan penting'))
    const idx = lines.findIndex((l) => l.includes('catatan penting'))
    expect(idx).toBeGreaterThan(0)
    expect(idx).toBe(lines.length - 1)
  })

  it('dokumen kosong menghasilkan lines kosong tanpa crash', () => {
    expect(doc('').lines).toEqual([])
  })

  it('tidak menghasilkan dua baris kosong berurutan', () => {
    const lines = text(doc('# a\n\nsatu\n\ndua\n\n## b\n\ntiga'))
    for (let i = 1; i < lines.length; i++) {
      expect(lines[i] === '' && lines[i - 1] === '').toBe(false)
    }
  })

  it('tidak diawali atau diakhiri baris kosong', () => {
    const lines = text(doc('\n\n# a\n\nisi\n\n\n'))
    expect(lines[0]!.trim()).not.toBe('')
    expect(lines[lines.length - 1]!.trim()).not.toBe('')
  })

  it('lebar sangat kecil tetap menghasilkan output', () => {
    expect(() => doc('- satu dua tiga', 5)).not.toThrow()
  })

  it('tidak ada baris yang melebihi lebar yang diminta', () => {
    const src = '# Judul\n\n- item panjang sekali yang harus di-wrap\n\n> kutipan panjang juga ya\n'
    for (const line of text(doc(src, 24))) expect(stringWidth(line)).toBeLessThanOrEqual(24)
  })
})
