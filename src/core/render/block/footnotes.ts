import type { FootnoteDefinition, Root } from 'mdast'
import type { Line } from '../../types.js'
import { blankLine, innerWidth, rawLine, type RenderContext, withIndent } from '../context.js'

/**
 * Memberi nomor urut pada setiap definisi footnote sesuai urutan kemunculannya
 * di dokumen, dan memisahkannya dari alur blok utama.
 */
export function collectFootnotes(tree: Root): {
  definitions: FootnoteDefinition[]
  numbers: Map<string, number>
} {
  const definitions: FootnoteDefinition[] = []
  const numbers = new Map<string, number>()
  for (const node of tree.children) {
    if (node.type === 'footnoteDefinition') {
      definitions.push(node)
      numbers.set(node.identifier, definitions.length)
    }
  }
  return { definitions, numbers }
}

export function renderFootnotes(definitions: FootnoteDefinition[], ctx: RenderContext): Line[] {
  if (definitions.length === 0) return []

  const out: Line[] = [
    blankLine(),
    rawLine([{ text: '─'.repeat(Math.min(20, innerWidth(ctx))), style: ctx.theme.rule }], ctx, 'rule'),
    blankLine(),
  ]

  for (const [index, definition] of definitions.entries()) {
    const label = `[${index + 1}] `
    const body = ctx.renderBlocks(definition.children, withIndent(ctx, label.length))
    while (body.length > 0 && body[body.length - 1]!.kind === 'blank') body.pop()

    for (const [lineIndex, line] of body.entries()) {
      if (lineIndex > 0) {
        out.push(line)
        continue
      }
      // Nomor footnote menimpa padding kiri baris pertama agar sejajar rapi.
      const [first, ...rest] = line.spans
      const trimmed =
        first !== undefined && first.text.trim() === ''
          ? [{ ...first, text: first.text.slice(label.length) }, ...rest]
          : line.spans
      out.push({
        ...line,
        spans: [{ text: label, style: ctx.theme.dim }, ...trimmed.filter((s) => s.text !== '')],
      })
    }
  }

  return out
}
