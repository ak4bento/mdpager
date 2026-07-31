import { describe, expect, it } from 'vitest'
import { decode } from '../../src/shell/keys.js'

const names = (chunk: string): string[] => decode(chunk).map((event) => event.name)

describe('decode', () => {
  it('karakter biasa', () => {
    expect(decode('j')).toEqual([{ name: 'char', char: 'j' }])
  })

  it('beberapa karakter dalam satu chunk', () => {
    expect(names('abc')).toEqual(['char', 'char', 'char'])
  })

  it('spasi jadi char', () => {
    expect(decode(' ')).toEqual([{ name: 'char', char: ' ' }])
  })

  it('arrow key', () => {
    expect(names('\x1b[A')).toEqual(['up'])
    expect(names('\x1b[B')).toEqual(['down'])
    expect(names('\x1b[C')).toEqual(['right'])
    expect(names('\x1b[D')).toEqual(['left'])
  })

  it('page up dan page down', () => {
    expect(names('\x1b[5~')).toEqual(['pageup'])
    expect(names('\x1b[6~')).toEqual(['pagedown'])
  })

  it('home dan end dalam dua varian', () => {
    expect(names('\x1b[H')).toEqual(['home'])
    expect(names('\x1b[F')).toEqual(['end'])
    expect(names('\x1b[1~')).toEqual(['home'])
    expect(names('\x1b[4~')).toEqual(['end'])
  })

  it('enter, tab, shift-tab, backspace, escape', () => {
    expect(names('\r')).toEqual(['enter'])
    expect(names('\n')).toEqual(['enter'])
    expect(names('\t')).toEqual(['tab'])
    expect(names('\x1b[Z')).toEqual(['shift-tab'])
    expect(names('\x7f')).toEqual(['backspace'])
    expect(names('\x08')).toEqual(['backspace'])
    expect(names('\x1b')).toEqual(['escape'])
  })

  it('ctrl combination', () => {
    expect(decode('\x03')).toEqual([{ name: 'ctrl-c', ctrl: true }])
    expect(decode('\x04')).toEqual([{ name: 'ctrl-d', ctrl: true }])
    expect(decode('\x15')).toEqual([{ name: 'ctrl-u', ctrl: true }])
  })

  it('mouse wheel SGR', () => {
    expect(names('\x1b[<64;10;5M')).toEqual(['wheelup'])
    expect(names('\x1b[<65;10;5M')).toEqual(['wheeldown'])
  })

  it('mengabaikan event mouse selain wheel', () => {
    expect(names('\x1b[<0;10;5M')).toEqual([])
    expect(names('\x1b[<0;10;5m')).toEqual([])
  })

  it('escape sequence tak dikenal diabaikan, bukan dianggap karakter', () => {
    expect(names('\x1b[999X')).toEqual([])
  })

  it('chunk campuran arrow dan karakter', () => {
    expect(names('\x1b[Aj')).toEqual(['up', 'char'])
  })

  it('beberapa arrow berurutan', () => {
    expect(names('\x1b[B\x1b[B\x1b[A')).toEqual(['down', 'down', 'up'])
  })

  it('karakter multi-byte utuh', () => {
    expect(decode('漢')).toEqual([{ name: 'char', char: '漢' }])
  })

  it('emoji tetap satu event', () => {
    expect(decode('🎉')).toEqual([{ name: 'char', char: '🎉' }])
  })

  it('chunk kosong', () => {
    expect(decode('')).toEqual([])
  })

  it('escape di akhir chunk tetap jadi escape', () => {
    expect(names('j\x1b')).toEqual(['char', 'escape'])
  })
})
