import { describe, expect, it } from 'vitest'
import { parse } from '../../src/core/parse.js'

describe('parse', () => {
  it('mengenali heading dan depth-nya', () => {
    const node = parse('## Judul').children[0] as { type: string; depth: number }
    expect(node.type).toBe('heading')
    expect(node.depth).toBe(2)
  })

  it('mengenali tabel GFM beserta alignment', () => {
    const table = parse('| a | b |\n|:--|--:|\n| 1 | 2 |').children[0] as {
      type: string
      align: (string | null)[]
    }
    expect(table.type).toBe('table')
    expect(table.align).toEqual(['left', 'right'])
  })

  it('mengenali task list', () => {
    const list = parse('- [x] done\n- [ ] todo').children[0] as {
      children: { checked: boolean | null }[]
    }
    expect(list.children[0]!.checked).toBe(true)
    expect(list.children[1]!.checked).toBe(false)
  })

  it('mengenali strikethrough', () => {
    const para = parse('~~gone~~').children[0] as { children: { type: string }[] }
    expect(para.children[0]!.type).toBe('delete')
  })

  it('mengenali footnote', () => {
    const types = parse('teks[^1]\n\n[^1]: catatan').children.map((child) => child.type)
    expect(types).toContain('footnoteDefinition')
  })

  it('mengenali autolink literal', () => {
    const para = parse('lihat https://example.com ya').children[0] as {
      children: { type: string }[]
    }
    expect(para.children.some((child) => child.type === 'link')).toBe(true)
  })

  it('mengenali code block beserta bahasanya', () => {
    const code = parse('```ts\nconst x = 1\n```').children[0] as {
      type: string
      lang: string | null
      value: string
    }
    expect(code.type).toBe('code')
    expect(code.lang).toBe('ts')
    expect(code.value).toBe('const x = 1')
  })

  it('menerima dokumen kosong', () => {
    expect(parse('').children).toEqual([])
  })

  it('tidak melempar pada frontmatter YAML', () => {
    expect(() => parse('---\ntitle: x\n---\n\nisi')).not.toThrow()
  })

  it('tidak melempar pada markdown rusak', () => {
    expect(() => parse('| tabel | tanpa\n|--- \n\n**bold tak ditutup')).not.toThrow()
  })
})
