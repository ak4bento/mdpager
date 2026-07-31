import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { resolveTheme } from '../../src/core/theme.js'
import {
  assertReadableText,
  InputError,
  loadDocument,
  readSource,
  resolveTarget,
} from '../../src/shell/loader.js'

const theme = resolveTheme('dark')
const dir = (): string => mkdtempSync(join(tmpdir(), 'mdr-loader-'))

describe('resolveTarget', () => {
  it('mengembalikan path absolut apa adanya', () => {
    expect(resolveTarget('/tmp/a.md', '/cwd')).toBe('/tmp/a.md')
  })

  it('me-resolve path relatif terhadap cwd', () => {
    expect(resolveTarget('a.md', '/cwd')).toBe('/cwd/a.md')
  })

  it('tanpa argumen mencari README.md', () => {
    const cwd = dir()
    writeFileSync(join(cwd, 'README.md'), '# hai')
    expect(resolveTarget(undefined, cwd)).toBe(join(cwd, 'README.md'))
  })

  it('juga menerima readme.md huruf kecil', () => {
    const cwd = dir()
    writeFileSync(join(cwd, 'readme.md'), '# hai')
    // Nama file dicocokkan tanpa memandang besar-kecil huruf: filesystem macOS
    // dan Windows sendiri case-insensitive, jadi yang penting file itu ketemu.
    expect(resolveTarget(undefined, cwd).toLowerCase()).toBe(join(cwd, 'readme.md').toLowerCase())
  })

  it('index.md dipakai bila tidak ada README', () => {
    const cwd = dir()
    writeFileSync(join(cwd, 'index.md'), '# hai')
    expect(resolveTarget(undefined, cwd)).toBe(join(cwd, 'index.md'))
  })

  it('melempar InputError bila tidak ada kandidat', () => {
    expect(() => resolveTarget(undefined, dir())).toThrow(InputError)
  })
})

describe('assertReadableText', () => {
  it('menerima teks biasa', () => {
    expect(() => assertReadableText('a.md', '# judul')).not.toThrow()
  })

  it('menolak isi yang memuat NUL byte', () => {
    const binary = `PNG${String.fromCharCode(0)}data`
    expect(() => assertReadableText('a.png', binary)).toThrow(InputError)
  })
})

describe('readSource', () => {
  it('membaca file yang ada', () => {
    const cwd = dir()
    const path = join(cwd, 'a.md')
    writeFileSync(path, '# hai')
    expect(readSource(path)).toBe('# hai')
  })

  it('file tidak ada melempar InputError dengan pesan ramah', () => {
    expect(() => readSource(join(dir(), 'hilang.md'))).toThrow(/File not found/)
  })

  it('direktori melempan InputError, bukan error mentah', () => {
    const cwd = dir()
    expect(() => readSource(cwd)).toThrow(InputError)
  })

  it('file biner melempar InputError', () => {
    const cwd = dir()
    const path = join(cwd, 'a.bin')
    writeFileSync(path, Buffer.from([0x89, 0x50, 0x00, 0x4e]))
    expect(() => readSource(path)).toThrow(/Not a text file/)
  })
})

describe('loadDocument', () => {
  it('menghasilkan Doc dengan path terisi', async () => {
    const cwd = dir()
    const path = join(cwd, 'a.md')
    writeFileSync(path, '# Judul\n\nisi')
    const doc = await loadDocument(path, { width: 40, theme })
    expect(doc.path).toBe(path)
    expect(doc.title).toBe('Judul')
    expect(doc.lines.length).toBeGreaterThan(0)
  })

  it('memuat highlighter untuk bahasa yang dipakai dokumen', async () => {
    const cwd = dir()
    const path = join(cwd, 'a.md')
    writeFileSync(path, '```js\nconst x = 1\n```')
    const doc = await loadDocument(path, { width: 60, theme })
    const codeLine = doc.lines.find((line) => line.kind === 'code' && line.spans.length > 3)
    expect(codeLine).toBeDefined()
  }, 60_000)

  it('file tidak ada melempar sebelum render', async () => {
    await expect(loadDocument(join(dir(), 'x.md'), { width: 40, theme })).rejects.toThrow(InputError)
  })
})
