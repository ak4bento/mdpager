import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  loadConfigFile,
  parseArgs,
  resolveOptions,
  UsageError,
  type FileConfig,
} from '../src/config.js'

const tty = true

describe('parseArgs', () => {
  it('mengenali file positional', () => {
    expect(parseArgs(['a.md']).file).toBe('a.md')
  })

  it('mengenali flag boolean', () => {
    const args = parseArgs(['--plain', '--watch', '--no-color'])
    expect(args.plain).toBe(true)
    expect(args.watch).toBe(true)
    expect(args.color).toBe(false)
  })

  it('mengenali help dan version, termasuk bentuk pendek', () => {
    expect(parseArgs(['--help']).help).toBe(true)
    expect(parseArgs(['-h']).help).toBe(true)
    expect(parseArgs(['--version']).version).toBe(true)
    expect(parseArgs(['-v']).version).toBe(true)
  })

  it('mengenali width sebagai angka', () => {
    expect(parseArgs(['--width', '80']).width).toBe(80)
  })

  it('mendukung bentuk flag=value', () => {
    expect(parseArgs(['--width=100']).width).toBe(100)
    expect(parseArgs(['--theme=light']).theme).toBe('light')
  })

  it('menolak width tanpa nilai', () => {
    expect(() => parseArgs(['--width'])).toThrow(UsageError)
  })

  it('menolak width bukan angka atau terlalu kecil', () => {
    expect(() => parseArgs(['--width', 'abc'])).toThrow(UsageError)
    expect(() => parseArgs(['--width', '5'])).toThrow(UsageError)
  })

  it('mengenali enum images dan mermaid', () => {
    expect(parseArgs(['--images', 'off']).images).toBe('off')
    expect(parseArgs(['--mermaid', 'remote']).mermaid).toBe('remote')
  })

  it('menolak nilai enum tak dikenal', () => {
    expect(() => parseArgs(['--images', 'kadang'])).toThrow(UsageError)
    expect(() => parseArgs(['--mermaid', 'lokal'])).toThrow(UsageError)
  })

  it('menolak flag tak dikenal', () => {
    expect(() => parseArgs(['--nope'])).toThrow(UsageError)
  })

  it('menolak dua file positional', () => {
    expect(() => parseArgs(['a.md', 'b.md'])).toThrow(UsageError)
  })

  it('argumen kosong menghasilkan objek kosong', () => {
    expect(parseArgs([])).toEqual({})
  })

  it('flag dan file bisa dicampur dalam urutan apa pun', () => {
    const args = parseArgs(['--width', '70', 'a.md', '--plain'])
    expect(args).toMatchObject({ width: 70, file: 'a.md', plain: true })
  })
})

describe('resolveOptions', () => {
  const empty: FileConfig = {}

  it('default: tema dark, mermaid off, images auto', () => {
    const options = resolveOptions({}, empty, {}, tty)
    expect(options).toMatchObject({ theme: 'dark', mermaid: 'off', images: 'auto', watch: false })
  })

  it('flag CLI menang atas file config', () => {
    const options = resolveOptions({ theme: 'light' }, { theme: 'dark' }, {}, tty)
    expect(options.theme).toBe('light')
  })

  it('file config menang atas default', () => {
    expect(resolveOptions({}, { mermaid: 'remote' }, {}, tty).mermaid).toBe('remote')
  })

  it('NO_COLOR mematikan warna tanpa perlu flag', () => {
    expect(resolveOptions({}, empty, { NO_COLOR: '1' }, tty).color).toBe(false)
  })

  it('NO_COLOR kosong tidak dianggap aktif', () => {
    expect(resolveOptions({}, empty, { NO_COLOR: '' }, tty).color).toBe(true)
  })

  it('output bukan TTY memaksa plain dan tanpa warna', () => {
    const options = resolveOptions({}, empty, {}, false)
    expect(options.plain).toBe(true)
    expect(options.color).toBe(false)
  })

  it('tema auto memilih light bila COLORFGBG menunjukkan latar terang', () => {
    expect(resolveOptions({}, empty, { COLORFGBG: '0;15' }, tty).theme).toBe('light')
    expect(resolveOptions({}, empty, { COLORFGBG: '15;0' }, tty).theme).toBe('dark')
  })

  it('tema tak dikenal jatuh ke deteksi otomatis', () => {
    expect(resolveOptions({ theme: 'neon' }, empty, {}, tty).theme).toBe('dark')
  })

  it('hyperlinks aktif hanya bila warna aktif', () => {
    expect(resolveOptions({}, empty, {}, tty).hyperlinks).toBe(true)
    expect(resolveOptions({ color: false }, empty, {}, tty).hyperlinks).toBe(false)
  })
})

describe('loadConfigFile', () => {
  function withConfig(content: string | null): string {
    const home = mkdtempSync(join(tmpdir(), 'mdr-test-'))
    if (content !== null) {
      mkdirSync(join(home, '.config', 'mdr'), { recursive: true })
      writeFileSync(join(home, '.config', 'mdr', 'config.json'), content)
    }
    return home
  }

  it('file tidak ada mengembalikan objek kosong', () => {
    expect(loadConfigFile(withConfig(null))).toEqual({})
  })

  it('membaca field yang valid', () => {
    const home = withConfig('{"theme":"light","width":100,"mermaid":"remote","watch":true}')
    expect(loadConfigFile(home)).toEqual({
      theme: 'light',
      width: 100,
      mermaid: 'remote',
      watch: true,
    })
  })

  it('JSON rusak mengembalikan objek kosong tanpa melempar', () => {
    expect(loadConfigFile(withConfig('{ bukan json'))).toEqual({})
  })

  it('field tak dikenal diabaikan', () => {
    expect(loadConfigFile(withConfig('{"warna":"merah"}'))).toEqual({})
  })

  it('nilai dengan tipe salah diabaikan', () => {
    expect(loadConfigFile(withConfig('{"width":"lebar","watch":"ya"}'))).toEqual({})
  })

  it('width terlalu kecil diabaikan', () => {
    expect(loadConfigFile(withConfig('{"width":2}'))).toEqual({})
  })
})
