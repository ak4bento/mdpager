import { describe, expect, it } from 'vitest'
import { collectLanguages, preloadHighlighter } from '../../src/core/highlight-code.js'
import { stringWidth } from '../../src/core/measure.js'
import { parse } from '../../src/core/parse.js'
import { render } from '../../src/core/render/index.js'
import { resolveTheme } from '../../src/core/theme.js'
import { spansText } from '../../src/core/wrap.js'

const theme = resolveTheme('dark')
const doc = (src: string, width = 40) => render(parse(src), { width, theme, path: 'x.md' })
const text = (src: string, width = 40) => doc(src, width).lines.map((l) => spansText(l.spans))

describe('collectLanguages', () => {
  it('mengumpulkan bahasa unik dari semua code block', () => {
    const tree = parse('```js\na\n```\n\n```ts\nb\n```\n\n```js\nc\n```')
    expect(collectLanguages(tree).sort()).toEqual(['js', 'ts'])
  })

  it('mengabaikan code block tanpa bahasa dan blok mermaid', () => {
    expect(collectLanguages(parse('```\nplain\n```\n\n```mermaid\ngraph TD\n```'))).toEqual([])
  })

  it('menemukan code block di dalam list', () => {
    expect(collectLanguages(parse('- item\n\n  ```py\n  x\n  ```'))).toEqual(['py'])
  })

  it('dokumen tanpa code block menghasilkan array kosong', () => {
    expect(collectLanguages(parse('cuma teks'))).toEqual([])
  })
})

describe('render code block', () => {
  it('membungkus code dalam border box', () => {
    const lines = text('```\nhello\n```')
    expect(lines.some((l) => l.includes('╭'))).toBe(true)
    expect(lines.some((l) => l.includes('╰'))).toBe(true)
    expect(lines.some((l) => l.includes('hello'))).toBe(true)
  })

  it('menampilkan nama bahasa pada border atas', () => {
    expect(text('```js\nx\n```').join('\n')).toContain('js')
  })

  it('menandai baris code dengan kind code', () => {
    expect(doc('```\nx\n```').lines.some((l) => l.kind === 'code')).toBe(true)
  })

  it('memotong baris code yang terlalu lebar, tidak me-wrap', () => {
    const long = 'x'.repeat(100)
    const lines = text(`\`\`\`\n${long}\n\`\`\``, 20)
    const codeLines = lines.filter((l) => l.includes('x'))
    expect(codeLines).toHaveLength(1)
    expect(stringWidth(codeLines[0]!)).toBeLessThanOrEqual(20)
    expect(codeLines[0]).toContain('…')
  })

  it('mempertahankan indentasi di dalam code', () => {
    expect(text('```\n    indented\n```').join('\n')).toContain('    indented')
  })

  it('semua baris box lebarnya sama', () => {
    const lines = text('```js\na\nbb\nccc\n```', 30).filter((l) => /[╭│╰]/.test(l))
    expect(new Set(lines.map(stringWidth)).size).toBe(1)
  })

  it('tidak melebihi lebar terminal', () => {
    for (const line of text('```javascript\nconst answer = 42\n```', 24)) {
      expect(stringWidth(line)).toBeLessThanOrEqual(24)
    }
  })

  it('bahasa tak dikenal tetap dirender tanpa crash', () => {
    expect(() => text('```notalang\nx\n```')).not.toThrow()
  })

  it('code block kosong tidak crash', () => {
    expect(() => text('```\n```')).not.toThrow()
  })

  it('code block di dalam list ikut ter-indent', () => {
    const lines = text('- item\n\n  ```\n  x\n  ```', 40)
    const border = lines.find((l) => l.includes('╭'))!
    expect(border.search(/\S/)).toBeGreaterThan(0)
  })
})

describe('highlight dengan shiki', () => {
  it('memberi warna berbeda pada token setelah preload', async () => {
    await preloadHighlighter(['js'], theme.shikiTheme)
    const d = doc('```js\nconst x = 1\n```')
    const codeLine = d.lines.find(
      (l) => l.kind === 'code' && spansText(l.spans).includes('const'),
    )!
    const colors = new Set(codeLine.spans.map((s) => s.style.fg).filter(Boolean))
    expect(colors.size).toBeGreaterThan(1)
  }, 60_000)

  it('preload dengan daftar bahasa kosong tidak error', async () => {
    await expect(preloadHighlighter([], theme.shikiTheme)).resolves.toBeUndefined()
  })

  it('preload bahasa tak dikenal tidak melempar', async () => {
    await expect(preloadHighlighter(['notalang'], theme.shikiTheme)).resolves.toBeUndefined()
  }, 60_000)
})
