import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { collectLanguages, preloadHighlighter } from '../src/core/highlight-code.js'
import { stringWidth } from '../src/core/measure.js'
import { parse } from '../src/core/parse.js'
import { render } from '../src/core/render/index.js'
import { resolveTheme } from '../src/core/theme.js'
import { spansText } from '../src/core/wrap.js'

const source = readFileSync('test/fixtures/kitchen-sink.md', 'utf8')
const theme = resolveTheme('dark')

function plainRender(width: number): string[] {
  return render(parse(source), { width, theme, path: 'kitchen-sink.md' }).lines.map((line) =>
    spansText(line.spans),
  )
}

describe('snapshot renderer', () => {
  beforeAll(async () => {
    // Highlight dimuat lebih dulu supaya snapshot deterministik: tanpa ini,
    // hasilnya bergantung pada apakah grammar sudah ter-cache atau belum.
    await preloadHighlighter(collectLanguages(parse(source)), theme.shikiTheme)
  }, 60_000)

  it('lebar 80', () => {
    expect(plainRender(80).join('\n')).toMatchSnapshot()
  })

  it('lebar 40', () => {
    expect(plainRender(40).join('\n')).toMatchSnapshot()
  })

  it('tidak ada baris yang melebihi lebar, pada lebar berapa pun', () => {
    for (const width of [20, 40, 60, 80, 120]) {
      for (const line of plainRender(width)) {
        expect(stringWidth(line), `lebar ${width}: "${line}"`).toBeLessThanOrEqual(width)
      }
    }
  })

  it('memuat semua elemen penting', () => {
    const out = plainRender(80).join('\n')
    for (const needle of [
      'Kitchen Sink',
      '☑',
      '☐',
      '│',
      '┌',
      'greet',
      'mermaid',
      'Diagram arsitektur',
      '[1]',
    ]) {
      expect(out, `mencari ${needle}`).toContain(needle)
    }
  })
})
