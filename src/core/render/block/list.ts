import type { List, ListItem } from 'mdast'
import { stringWidth } from '../../measure.js'
import type { Line, Span } from '../../types.js'
import { wrapSpans } from '../../wrap.js'
import { blankLine, innerWidth, rawLine, type RenderContext, withIndent } from '../context.js'
import { renderInline } from '../inline.js'

const BULLETS = ['•', '◦', '▪']

function markerFor(node: List, item: ListItem, index: number, depth: number): string {
  if (item.checked === true) return '☑ '
  if (item.checked === false) return '☐ '
  if (node.ordered === true) return `${(node.start ?? 1) + index}. `
  return `${BULLETS[depth % BULLETS.length]!} `
}

/**
 * Merender list beserta anak-anaknya. Baris pertama sebuah item menempel pada
 * penandanya; baris lanjutan dan blok anak di-indent sejauh lebar penanda,
 * sehingga teks item selalu sejajar dan tidak ada baris yang melebihi lebar.
 */
export function renderList(node: List, ctx: RenderContext, depth = 0): Line[] {
  const out: Line[] = []

  for (const [index, item] of node.children.entries()) {
    const marker = markerFor(node, item, index, depth)
    const markerWidth = stringWidth(marker)
    const bodyCtx = withIndent(ctx, markerWidth)
    const markerSpan: Span = { text: marker, style: ctx.theme.bullet }
    const gapSpan: Span = { text: ' '.repeat(markerWidth), style: {} }

    const [head, ...rest] = item.children

    if (head === undefined) {
      out.push(rawLine([markerSpan], ctx, 'text'))
      continue
    }

    if (head.type === 'paragraph') {
      const wrapped = wrapSpans(renderInline(head.children, bodyCtx), innerWidth(bodyCtx))
      for (const [lineIndex, line] of wrapped.entries()) {
        out.push(rawLine([lineIndex === 0 ? markerSpan : gapSpan, ...line], ctx, 'text'))
      }
    } else {
      out.push(rawLine([markerSpan], ctx, 'text'))
      out.push(
        ...(head.type === 'list'
          ? renderList(head, bodyCtx, depth + 1)
          : bodyCtx.renderBlocks([head], bodyCtx)),
      )
    }

    for (const child of rest) {
      out.push(
        ...(child.type === 'list'
          ? renderList(child, bodyCtx, depth + 1)
          : bodyCtx.renderBlocks([child], bodyCtx)),
      )
    }
  }

  out.push(blankLine())
  return out
}
