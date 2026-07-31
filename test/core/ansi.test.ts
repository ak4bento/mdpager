import { describe, expect, it } from 'vitest'
import { spansToAnsi, stripAnsi, styleToSgr } from '../../src/core/ansi.js'

const opts = { color: true, hyperlinks: false }

describe('styleToSgr', () => {
  it('mengubah fg hex menjadi truecolor', () => {
    expect(styleToSgr({ fg: '#ff0000' })).toBe('\x1b[38;2;255;0;0m')
  })

  it('mengubah bg hex menjadi truecolor', () => {
    expect(styleToSgr({ bg: '#00ff00' })).toBe('\x1b[48;2;0;255;0m')
  })

  it('mendukung hex tiga digit', () => {
    expect(styleToSgr({ fg: '#f00' })).toBe('\x1b[38;2;255;0;0m')
  })

  it('menggabungkan beberapa atribut dalam satu sequence', () => {
    expect(styleToSgr({ bold: true, italic: true, underline: true })).toBe('\x1b[1;3;4m')
  })

  it('mendukung dim dan strike', () => {
    expect(styleToSgr({ dim: true, strike: true })).toBe('\x1b[2;9m')
  })

  it('style kosong menghasilkan string kosong', () => {
    expect(styleToSgr({})).toBe('')
  })

  it('hex tidak valid diabaikan, bukan menghasilkan NaN', () => {
    expect(styleToSgr({ fg: 'merah' })).toBe('')
  })
})

describe('spansToAnsi', () => {
  it('membungkus teks ber-style dengan reset', () => {
    expect(spansToAnsi([{ text: 'hi', style: { bold: true } }], opts)).toBe('\x1b[1mhi\x1b[0m')
  })

  it('tidak menambahkan escape pada span tanpa style', () => {
    expect(spansToAnsi([{ text: 'hi', style: {} }], opts)).toBe('hi')
  })

  it('menghilangkan seluruh style bila color dimatikan', () => {
    const out = spansToAnsi([{ text: 'hi', style: { bold: true, fg: '#ffffff' } }], {
      color: false,
      hyperlinks: false,
    })
    expect(out).toBe('hi')
  })

  it('membuat OSC 8 hyperlink bila diaktifkan', () => {
    const out = spansToAnsi([{ text: 'x', style: {}, href: 'http://a' }], {
      color: true,
      hyperlinks: true,
    })
    expect(out).toContain('\x1b]8;;http://a')
    expect(out).toContain('\x1b]8;;\x07')
  })

  it('tidak membuat hyperlink bila dimatikan', () => {
    expect(spansToAnsi([{ text: 'x', style: {}, href: 'http://a' }], opts)).toBe('x')
  })

  it('menggabungkan beberapa span berurutan', () => {
    const out = spansToAnsi(
      [
        { text: 'a', style: {} },
        { text: 'b', style: { bold: true } },
      ],
      opts,
    )
    expect(out).toBe('a\x1b[1mb\x1b[0m')
  })

  it('array kosong menghasilkan string kosong', () => {
    expect(spansToAnsi([], opts)).toBe('')
  })
})

describe('stripAnsi', () => {
  it('membuang SGR', () => {
    expect(stripAnsi('\x1b[1mbold\x1b[0m')).toBe('bold')
  })

  it('membuang OSC hyperlink', () => {
    expect(stripAnsi('\x1b]8;;http://a\x07link\x1b]8;;\x07')).toBe('link')
  })

  it('teks tanpa escape tidak berubah', () => {
    expect(stripAnsi('biasa')).toBe('biasa')
  })
})
