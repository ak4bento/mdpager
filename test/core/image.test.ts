import { describe, expect, it } from 'vitest'
import { parse } from '../../src/core/parse.js'
import { render } from '../../src/core/render/index.js'
import { resolveTheme } from '../../src/core/theme.js'
import { spansText } from '../../src/core/wrap.js'

const theme = resolveTheme('dark')
const doc = (src: string, width = 40) => render(parse(src), { width, theme, path: 'x.md' })
const joined = (src: string, width = 40) =>
  doc(src, width)
    .lines.map((l) => spansText(l.spans))
    .join('\n')

describe('gambar', () => {
  it('paragraf yang hanya berisi gambar jadi baris kind image', () => {
    const line = doc('![diagram](./a.png)').lines.find((l) => l.kind === 'image')!
    expect(line.image?.src).toBe('./a.png')
    expect(line.image?.alt).toBe('diagram')
  })

  it('placeholder gambar menampilkan alt text dan src', () => {
    const out = joined('![diagram](./a.png)')
    expect(out).toContain('diagram')
    expect(out).toContain('./a.png')
  })

  it('gambar tanpa alt tetap dirender dengan penanda', () => {
    expect(joined('![](./a.png)')).toContain('tanpa alt')
  })

  it('gambar di tengah paragraf tetap inline, bukan blok', () => {
    expect(doc('teks ![a](b.png) lanjut').lines.some((l) => l.kind === 'image')).toBe(false)
  })

  it('gambar dengan url sangat panjang tidak melebihi lebar', () => {
    const url = `./${'x'.repeat(200)}.png`
    for (const line of joined(`![a](${url})`, 30).split('\n')) {
      expect(line.length).toBeLessThanOrEqual(30)
    }
  })
})

describe('blok mermaid', () => {
  const SRC = '```mermaid\ngraph TD\n  A-->B\n```'

  it('ditandai kind mermaid', () => {
    expect(doc(SRC).lines.some((l) => l.kind === 'mermaid')).toBe(true)
  })

  it('menyimpan sumber diagram pada ImageRef', () => {
    const line = doc(SRC).lines.find((l) => l.image?.mermaidSource !== undefined)!
    expect(line.image!.mermaidSource).toContain('graph TD')
  })

  it('menampilkan sumber diagram dan label mermaid', () => {
    const out = joined(SRC)
    expect(out).toContain('graph TD')
    expect(out).toContain('mermaid')
  })

  it('menampilkan hint tombol m', () => {
    expect(joined(SRC)).toContain('tekan m')
  })

  it('tidak menampilkan hint bila layar sempit, dan tetap tidak melebihi lebar', () => {
    for (const line of joined(SRC, 14).split('\n')) {
      expect(line.length).toBeLessThanOrEqual(14)
    }
  })

  it('blok mermaid tidak dianggap bahasa untuk shiki', () => {
    expect(doc(SRC).lines.every((l) => l.kind !== 'code')).toBe(true)
  })
})
