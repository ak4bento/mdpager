import { describe, expect, it } from 'vitest'
import { stripAnsi } from '../../src/core/ansi.js'
import { stringWidth } from '../../src/core/measure.js'
import { parse } from '../../src/core/parse.js'
import { render } from '../../src/core/render/index.js'
import { resolveTheme } from '../../src/core/theme.js'
import { createState, reduce, setStatus, type AppState } from '../../src/shell/app.js'
import { buildFrame, MIN_WIDTH } from '../../src/shell/frame.js'
import { HELP_ENTRIES } from '../../src/shell/help.js'
import { decode } from '../../src/shell/keys.js'

const theme = resolveTheme('dark')
const colored = { color: true, hyperlinks: false }
const mono = { color: false, hyperlinks: false }

const makeDoc = (src: string, width = 60) =>
  render(parse(src), { width, theme, path: 'doc.md' })

function run(state: AppState, keys: string): AppState {
  let current = state
  for (const event of decode(keys)) current = reduce(current, event).state
  return current
}

const DOC = '# Judul Dokumen\n\nalpha beta\n\n## Bagian Dua\n\nteks lain di sini\n\n### Sub'
const LONG = Array.from({ length: 80 }, (_, i) => `baris ${i}`).join('\n\n')

describe('buildFrame', () => {
  it('mengembalikan tepat height + 2 baris', () => {
    const state = createState(makeDoc(DOC), 60, 10)
    expect(buildFrame(state, theme, mono)).toHaveLength(12)
  })

  it('mengisi layar penuh walau dokumen lebih pendek', () => {
    const state = createState(makeDoc('satu'), 60, 20)
    expect(buildFrame(state, theme, mono)).toHaveLength(22)
  })

  it('header memuat judul dokumen', () => {
    const state = createState(makeDoc(DOC), 60, 10)
    expect(stripAnsi(buildFrame(state, theme, mono)[0]!)).toContain('Judul Dokumen')
  })

  it('header memuat persentase posisi', () => {
    const state = createState(makeDoc(LONG), 60, 10)
    expect(stripAnsi(buildFrame(state, theme, mono)[0]!)).toMatch(/\d+%/)
    const bottom = run(state, 'G')
    expect(stripAnsi(buildFrame(bottom, theme, mono)[0]!)).toContain('100%')
  })

  it('footer memuat hint tombol pada mode NORMAL', () => {
    const state = createState(makeDoc(DOC), 60, 10)
    const footer = stripAnsi(buildFrame(state, theme, mono).at(-1)!)
    expect(footer).toContain('quit')
    expect(footer).toContain('search')
  })

  it('footer memuat prompt pencarian pada mode SEARCH', () => {
    const state = run(createState(makeDoc(DOC), 60, 10), '/alp')
    expect(stripAnsi(buildFrame(state, theme, mono).at(-1)!)).toContain('/alp')
  })

  it('footer menampilkan pesan status bila ada', () => {
    const state = setStatus(createState(makeDoc(DOC), 60, 10), {
      text: 'sesuatu salah',
      kind: 'error',
    })
    expect(stripAnsi(buildFrame(state, theme, mono).at(-1)!)).toContain('sesuatu salah')
  })

  it('footer menampilkan posisi match saat pencarian aktif', () => {
    const state = run(createState(makeDoc('alpha\n\nalpha'), 60, 10), '/alpha\r')
    expect(stripAnsi(buildFrame(state, theme, mono).at(-1)!)).toContain('1/2')
  })

  it('baris yang memuat match diberi warna highlight', () => {
    const state = run(createState(makeDoc('alpha beta'), 60, 10), '/beta\r')
    const frame = buildFrame(state, theme, colored).join('\n')
    expect(frame).toContain('48;2;224;175;104') // theme.matchCurrent.bg
  })

  it('highlight tidak mengubah teks yang tampil', () => {
    const plain = createState(makeDoc('alpha beta'), 60, 10)
    const searched = run(plain, '/beta\r')
    const before = buildFrame(plain, theme, mono).map(stripAnsi)
    const after = buildFrame(searched, theme, mono).map(stripAnsi)
    expect(after.slice(1, -1)).toEqual(before.slice(1, -1))
  })

  it('link terfokus diberi style berbeda', () => {
    const state = run(createState(makeDoc('[situs](http://a)'), 60, 10), '\t')
    expect(buildFrame(state, theme, colored).join('\n')).toContain('1;')
  })

  it('overlay TOC memuat semua heading', () => {
    const state = run(createState(makeDoc(DOC), 60, 20), 't')
    const frame = buildFrame(state, theme, mono).map(stripAnsi).join('\n')
    for (const heading of ['Judul Dokumen', 'Bagian Dua', 'Sub']) {
      expect(frame).toContain(heading)
    }
    expect(frame).toContain('Contents')
  })

  it('overlay TOC menandai item terpilih', () => {
    const state = run(createState(makeDoc(DOC), 60, 20), 't')
    expect(buildFrame(state, theme, colored).join('\n')).toContain('48;2;61;89;161') // tocSelected.bg
  })

  it('overlay TOC menampilkan indikator scroll bila daftarnya panjang', () => {
    const many = Array.from({ length: 40 }, (_, i) => `## Bagian ${i}`).join('\n\n')
    const state = run(createState(makeDoc(many), 60, 10), 't')
    expect(buildFrame(state, theme, mono).map(stripAnsi).join('\n')).toMatch(/\d+-\d+\/40/)
  })

  it('overlay HELP memuat semua entri bantuan', () => {
    const state = run(createState(makeDoc(DOC), 80, 24), '?')
    const frame = buildFrame(state, theme, mono).map(stripAnsi).join('\n')
    for (const [key] of HELP_ENTRIES) expect(frame, `mencari ${key}`).toContain(key)
  })

  it('tanpa color tidak ada escape sequence sama sekali', () => {
    const state = run(createState(makeDoc(DOC), 60, 10), 't')
    for (const line of buildFrame(state, theme, mono)) {
      expect(line.replace(/\x1b\[K$/, '')).not.toContain('\x1b')
    }
  })

  it('setiap baris tidak melebihi lebar terminal', () => {
    for (const width of [24, 40, 60, 100]) {
      const state = createState(makeDoc(DOC, width), width, 12)
      for (const mode of ['', 't', '?']) {
        for (const line of buildFrame(run(state, mode), theme, mono)) {
          const plain = stripAnsi(line).replace(/\x1b\[K$/, '')
          expect(stringWidth(plain), `lebar ${width} mode "${mode}": ${plain}`).toBeLessThanOrEqual(
            width,
          )
        }
      }
    }
  })

  it('dokumen kosong menghasilkan frame utuh tanpa crash', () => {
    const state = createState(makeDoc(''), 60, 10)
    expect(buildFrame(state, theme, mono)).toHaveLength(12)
  })

  it('terminal sangat sempit menampilkan pesan, bukan tata letak rusak', () => {
    const state = run(createState(makeDoc(DOC, 12), 12, 6), 't')
    const frame = buildFrame(state, theme, mono)
    expect(frame).toHaveLength(8)
    expect(frame.map(stripAnsi).join('\n')).toContain('cols')
    for (const line of frame) {
      expect(stringWidth(stripAnsi(line).replace(/\x1b\[K$/, ''))).toBeLessThanOrEqual(12)
    }
  })

  it('lebar tepat di batas minimum tetap merender dokumen', () => {
    const state = createState(makeDoc(DOC, MIN_WIDTH), MIN_WIDTH, 10)
    expect(stripAnsi(buildFrame(state, theme, mono).at(-1)!)).toContain('quit')
  })

  it('terminal sangat pendek tidak crash', () => {
    const state = run(createState(makeDoc(DOC), 60, 2), '?')
    expect(buildFrame(state, theme, mono)).toHaveLength(4)
  })
})
