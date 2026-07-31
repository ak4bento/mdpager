import type { PhrasingContent } from 'mdast'
import type { Theme } from '../theme.js'
import type { Span, Style } from '../types.js'

export interface InlineContext {
  theme: Theme
  /** Nomor urut footnote untuk identifier tertentu, dipakai sebagai penanda inline. */
  footnoteNumber: (identifier: string) => number
}

/** Menempelkan href ke seluruh span hasil render anak sebuah link. */
function withHref(spans: Span[], href: string): Span[] {
  return spans.map((span) => ({ ...span, href }))
}

function renderNode(node: PhrasingContent, ctx: InlineContext, base: Style): Span[] {
  switch (node.type) {
    case 'text':
      // Soft line break di sumber markdown bukan pemisah baris — teks harus
      // di-reflow sesuai lebar terminal, bukan mengikuti lipatan file aslinya.
      return [{ text: node.value.replace(/[ \t]*\n[ \t]*/g, ' '), style: base }]

    case 'strong':
      return renderChildren(node.children, ctx, { ...base, bold: true })

    case 'emphasis':
      return renderChildren(node.children, ctx, { ...base, italic: true })

    case 'delete':
      return renderChildren(node.children, ctx, { ...base, strike: true })

    case 'inlineCode':
      return [{ text: node.value, style: { ...base, ...ctx.theme.code } }]

    case 'link':
      return withHref(renderChildren(node.children, ctx, { ...base, ...ctx.theme.link }), node.url)

    case 'linkReference':
      return renderChildren(node.children, ctx, { ...base, ...ctx.theme.link })

    case 'image':
      return [
        { text: `🖼 ${node.alt !== null && node.alt !== '' ? node.alt : node.url}`, style: ctx.theme.dim },
      ]

    case 'imageReference':
      return [{ text: `🖼 ${node.alt ?? node.identifier}`, style: ctx.theme.dim }]

    case 'footnoteReference':
      return [
        { text: `[${ctx.footnoteNumber(node.identifier)}]`, style: { ...base, ...ctx.theme.link } },
      ]

    case 'break':
      return [{ text: '\n', style: base }]

    case 'html':
      return []

    default: {
      const withChildren = node as { children?: PhrasingContent[] }
      if (Array.isArray(withChildren.children)) {
        return renderChildren(withChildren.children, ctx, base)
      }
      return []
    }
  }
}

function renderChildren(nodes: PhrasingContent[], ctx: InlineContext, base: Style): Span[] {
  const out: Span[] = []
  for (const node of nodes) out.push(...renderNode(node, ctx, base))
  return out
}

/**
 * Mengubah phrasing content mdast menjadi deretan span ber-style.
 * Tidak melakukan wrapping — itu tugas wrap.ts.
 */
export function renderInline(
  nodes: PhrasingContent[],
  ctx: InlineContext,
  base: Style = {},
): Span[] {
  const style = Object.keys(base).length === 0 ? ctx.theme.text : base
  return renderChildren(nodes, ctx, style).filter((span) => span.text !== '')
}
