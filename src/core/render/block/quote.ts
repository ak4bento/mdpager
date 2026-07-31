import type { Blockquote } from 'mdast'
import type { Line, Span } from '../../types.js'
import { blankLine, type RenderContext, withIndent } from '../context.js'

const BAR = '│ '

/**
 * Merender blockquote dengan bar vertikal di kiri. Anak dirender pada konteks
 * yang lebih sempit, lalu padding kiri yang mereka hasilkan ditukar dengan bar.
 * Blockquote bersarang otomatis menumpuk bar tanpa penanganan khusus.
 */
export function renderQuote(node: Blockquote, ctx: RenderContext): Line[] {
  const inner = withIndent(ctx, BAR.length)
  const body = ctx.renderBlocks(node.children, inner)

  while (body.length > 0 && body[body.length - 1]!.kind === 'blank') body.pop()

  const outerPad: Span[] = ctx.indent > 0 ? [{ text: ' '.repeat(ctx.indent), style: {} }] : []
  const bar: Span = { text: BAR, style: ctx.theme.quoteBar }

  const out: Line[] = body.map((line) => {
    // Buang padding kiri sebesar inner.indent yang ditambahkan anak, lalu bangun
    // ulang barisnya sebagai: indent luar + bar + isi.
    let remaining = inner.indent
    const content: Span[] = []
    for (const span of line.spans) {
      if (remaining > 0 && span.text.trim() === '') {
        if (span.text.length <= remaining) {
          remaining -= span.text.length
          continue
        }
        content.push({ ...span, text: span.text.slice(remaining) })
        remaining = 0
        continue
      }
      content.push(span)
    }
    const meaningful = content.filter((span) => span.text !== '')
    // Baris kosong di dalam kutipan hanya menampilkan bar tanpa spasi menggantung.
    const barSpan = meaningful.length === 0 ? { ...bar, text: bar.text.trimEnd() } : bar
    return { ...line, kind: 'quote' as const, spans: [...outerPad, barSpan, ...meaningful] }
  })

  out.push(blankLine())
  return out
}
