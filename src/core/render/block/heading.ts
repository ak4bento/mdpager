import type { Heading } from 'mdast'
import { stringWidth } from '../../measure.js'
import type { Line } from '../../types.js'
import { spansText } from '../../wrap.js'
import { blankLine, emit, innerWidth, rawLine, type RenderContext } from '../context.js'
import { renderInline } from '../inline.js'

/**
 * Heading depth 1-2 diberi garis bawah supaya terbaca sebagai pemisah besar.
 * Depth 3+ hanya diberi prefix `#` yang di-dim agar hierarki tetap terlihat
 * tanpa memakan ruang vertikal.
 */
export function renderHeading(node: Heading, ctx: RenderContext): Line[] {
  const depth = Math.min(Math.max(node.depth, 1), 6)
  const style = ctx.theme.heading[depth - 1]!
  const content = renderInline(node.children, ctx, style)
  const plain = spansText(content)
  const out: Line[] = [blankLine()]

  const prefix = depth <= 2 ? [] : [{ text: `${'#'.repeat(depth)} `, style: ctx.theme.dim }]
  const lines = emit([...prefix, ...content], ctx, 'heading')

  const first = lines[0]
  if (first) {
    first.headingDepth = depth
    first.headingText = plain
  }
  out.push(...lines)

  if (depth <= 2) {
    const longest = Math.max(
      ...lines.map((line) => stringWidth(spansText(line.spans)) - ctx.indent),
    )
    const width = Math.max(1, Math.min(innerWidth(ctx), longest))
    // Garis tebal untuk h1, tipis untuk h2, supaya hierarki tetap terbaca
    // walau terminalnya tanpa warna.
    const glyph = depth === 1 ? '━' : '─'
    out.push(rawLine([{ text: glyph.repeat(width), style: ctx.theme.headingRule }], ctx, 'heading'))
  }

  out.push(blankLine())
  return out
}
