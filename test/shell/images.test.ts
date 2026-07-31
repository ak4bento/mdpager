import { describe, expect, it } from 'vitest'
import { detectProtocol, encodeImage } from '../../src/shell/images.js'

describe('detectProtocol', () => {
  it('mengenali iTerm2', () => {
    expect(detectProtocol({ TERM_PROGRAM: 'iTerm.app' })).toBe('iterm')
  })

  it('mengenali WezTerm', () => {
    expect(detectProtocol({ TERM_PROGRAM: 'WezTerm' })).toBe('iterm')
    expect(detectProtocol({ WEZTERM_PANE: '0' })).toBe('iterm')
  })

  it('mengenali Kitty', () => {
    expect(detectProtocol({ TERM: 'xterm-kitty' })).toBe('kitty')
    expect(detectProtocol({ KITTY_WINDOW_ID: '1' })).toBe('kitty')
  })

  it('mengenali Ghostty', () => {
    expect(detectProtocol({ TERM_PROGRAM: 'ghostty' })).toBe('kitty')
  })

  it('Terminal.app bawaan macOS tidak mendukung grafis', () => {
    expect(detectProtocol({ TERM_PROGRAM: 'Apple_Terminal' })).toBe('none')
  })

  it('environment kosong berarti tanpa grafis', () => {
    expect(detectProtocol({})).toBe('none')
  })

  it('TERM biasa berarti tanpa grafis', () => {
    expect(detectProtocol({ TERM: 'xterm-256color' })).toBe('none')
  })
})

describe('encodeImage', () => {
  const data = Buffer.from('gambar-palsu')

  it('protokol none mengembalikan null', () => {
    expect(encodeImage(data, 'none', { maxRows: 10 })).toBeNull()
  })

  it('iTerm2 memakai OSC 1337 dengan inline=1', () => {
    const out = encodeImage(data, 'iterm', { maxRows: 10 })!
    expect(out.startsWith('\x1b]1337;File=')).toBe(true)
    expect(out).toContain('inline=1')
    expect(out).toContain('height=10')
    expect(out).toContain(data.toString('base64'))
    expect(out.endsWith('\x07')).toBe(true)
  })

  it('Kitty memakai APC _G', () => {
    const out = encodeImage(data, 'kitty', { maxRows: 10 })!
    expect(out.startsWith('\x1b_G')).toBe(true)
    expect(out).toContain('a=T,f=100,r=10')
    expect(out.endsWith('\x1b\\')).toBe(true)
  })

  it('Kitty memecah data besar menjadi beberapa chunk', () => {
    const big = Buffer.alloc(10_000, 1)
    const out = encodeImage(big, 'kitty', { maxRows: 10 })!
    const chunks = out.split('\x1b_G').length - 1
    expect(chunks).toBeGreaterThan(1)
    // Semua chunk kecuali yang terakhir ditandai m=1.
    expect(out.match(/m=1/g)!.length).toBe(chunks - 1)
    expect(out).toContain('m=0')
  })

  it('maxRows minimal 1 walau diminta nol', () => {
    expect(encodeImage(data, 'iterm', { maxRows: 0 })!).toContain('height=1')
  })
})
