import { describe, expect, it } from 'vitest'
import { graphemeWidth, graphemes, stringWidth, truncateToWidth } from '../../src/core/measure.js'

describe('graphemes', () => {
  it('memecah teks ASCII per karakter', () => {
    expect(graphemes('abc')).toEqual(['a', 'b', 'c'])
  })

  it('menjaga emoji ZWJ tetap satu unit', () => {
    expect(graphemes('👨‍👩‍👧')).toHaveLength(1)
  })

  it('menjaga combining mark menempel pada basenya', () => {
    expect(graphemes('é')).toEqual(['é'])
  })
})

describe('graphemeWidth', () => {
  it('ASCII lebarnya 1', () => {
    expect(graphemeWidth('a')).toBe(1)
  })

  it('CJK lebarnya 2', () => {
    expect(graphemeWidth('漢')).toBe(2)
    expect(graphemeWidth('한')).toBe(2)
  })

  it('emoji lebarnya 2', () => {
    expect(graphemeWidth('🎉')).toBe(2)
    expect(graphemeWidth('👨‍👩‍👧')).toBe(2)
  })

  it('combining mark tidak menambah lebar', () => {
    expect(graphemeWidth('é')).toBe(1)
  })

  it('control character lebarnya 0', () => {
    expect(graphemeWidth('\x00')).toBe(0)
  })
})

describe('stringWidth', () => {
  it('menjumlahkan lebar per grapheme', () => {
    expect(stringWidth('abc')).toBe(3)
    expect(stringWidth('漢字')).toBe(4)
    expect(stringWidth('a漢b')).toBe(4)
  })

  it('mengabaikan ANSI escape sequence', () => {
    expect(stringWidth('\x1b[31mred\x1b[0m')).toBe(3)
  })

  it('string kosong lebarnya 0', () => {
    expect(stringWidth('')).toBe(0)
  })
})

describe('truncateToWidth', () => {
  it('memotong pada batas lebar', () => {
    expect(truncateToWidth('abcdef', 3)).toBe('abc')
  })

  it('tidak memotong grapheme lebar 2 menjadi separuh', () => {
    expect(truncateToWidth('漢字', 3)).toBe('漢')
  })

  it('mengembalikan string utuh bila sudah cukup pendek', () => {
    expect(truncateToWidth('ab', 5)).toBe('ab')
  })

  it('lebar nol menghasilkan string kosong', () => {
    expect(truncateToWidth('abc', 0)).toBe('')
  })
})
