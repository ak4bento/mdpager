import type { Paragraph } from 'mdast'
import { describe, expect, it } from 'vitest'
import { parse } from '../../src/core/parse.js'
import { renderInline } from '../../src/core/render/inline.js'
import { resolveTheme } from '../../src/core/theme.js'
import { spansText } from '../../src/core/wrap.js'

const theme = resolveTheme('dark')
const ctx = { theme, footnoteNumber: () => 1 }

function inlineOf(src: string) {
  const para = parse(src).children[0] as Paragraph
  return renderInline(para.children, ctx)
}

describe('renderInline', () => {
  it('teks biasa jadi satu span tanpa bold', () => {
    const spans = inlineOf('hello')
    expect(spansText(spans)).toBe('hello')
    expect(spans[0]!.style.bold).toBeUndefined()
  })

  it('strong jadi bold', () => {
    expect(inlineOf('**x**').some((s) => s.style.bold && s.text === 'x')).toBe(true)
  })

  it('emphasis jadi italic', () => {
    expect(inlineOf('*x*').some((s) => s.style.italic)).toBe(true)
  })

  it('bold di dalam italic mewarisi keduanya', () => {
    const inner = inlineOf('*a **b** c*').find((s) => s.text === 'b')!
    expect(inner.style.italic).toBe(true)
    expect(inner.style.bold).toBe(true)
  })

  it('delete jadi strike', () => {
    expect(inlineOf('~~x~~').some((s) => s.style.strike)).toBe(true)
  })

  it('inline code memakai style code', () => {
    const span = inlineOf('`code`').find((s) => s.text.includes('code'))!
    expect(span.style.fg).toBe(theme.code.fg)
  })

  it('link membawa href dan style link', () => {
    const span = inlineOf('[teks](http://a)').find((s) => s.text === 'teks')!
    expect(span.href).toBe('http://a')
    expect(span.style.underline).toBe(true)
  })

  it('inline code di dalam link tetap membawa href', () => {
    expect(inlineOf('[`c`](http://a)').filter((s) => s.href === 'http://a').length).toBeGreaterThan(
      0,
    )
  })

  it('bold di dalam link tetap membawa href', () => {
    const spans = inlineOf('[**b**](http://a)')
    const span = spans.find((s) => s.text === 'b')!
    expect(span.href).toBe('http://a')
    expect(span.style.bold).toBe(true)
  })

  it('gambar inline jadi penanda teks memuat alt', () => {
    expect(spansText(inlineOf('![alt](img.png)'))).toContain('alt')
  })

  it('gambar tanpa alt memakai url sebagai penanda', () => {
    expect(spansText(inlineOf('![](img.png)'))).toContain('img.png')
  })

  it('footnote reference jadi penanda bernomor', () => {
    expect(spansText(inlineOf('teks[^1]'))).toContain('1')
  })

  it('hard break jadi newline', () => {
    expect(spansText(inlineOf('a  \nb'))).toContain('\n')
  })

  it('soft line break jadi spasi, bukan newline', () => {
    const out = spansText(inlineOf('satu\ndua'))
    expect(out).toBe('satu dua')
    expect(out).not.toContain('\n')
  })

  it('inline html dibuang', () => {
    expect(spansText(inlineOf('a <br> b'))).not.toContain('<br>')
  })

  it('span kosong tidak ikut keluar', () => {
    for (const span of inlineOf('teks **x**')) expect(span.text).not.toBe('')
  })

  it('autolink literal membawa href', () => {
    const spans = inlineOf('lihat https://example.com')
    expect(spans.some((s) => s.href === 'https://example.com')).toBe(true)
  })
})
