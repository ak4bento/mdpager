import type { Root, RootContent } from 'mdast'
import { stringWidth } from '../measure.js'
import type { Theme } from '../theme.js'
import type { Doc, Heading, Line, LinkTarget } from '../types.js'
import { blankLine, type RenderContext } from './context.js'
import { renderCode } from './block/code.js'
import { collectFootnotes, renderFootnotes } from './block/footnotes.js'
import { renderHeading } from './block/heading.js'
import { renderList } from './block/list.js'
import { renderParagraph } from './block/paragraph.js'
import { renderQuote } from './block/quote.js'
import { renderRule } from './block/rule.js'
import { renderTable } from './block/table.js'
import { emit } from './context.js'
import { renderInline } from './inline.js'

export interface RenderOptions {
  width: number
  theme: Theme
  path?: string
  /** Tinggi baris yang dipesan untuk blok gambar. Default 2 (placeholder teks saja). */
  imageRows?: number
}

function basename(path: string): string {
  const parts = path.split('/')
  return parts[parts.length - 1] ?? path
}

/** Membuang baris kosong berurutan serta baris kosong di awal dan akhir dokumen. */
function normalize(lines: Line[]): Line[] {
  const out: Line[] = []
  for (const line of lines) {
    const isBlank = line.kind === 'blank'
    if (isBlank && (out.length === 0 || out[out.length - 1]!.kind === 'blank')) continue
    out.push(line)
  }
  while (out.length > 0 && out[out.length - 1]!.kind === 'blank') out.pop()
  return out
}

/** Membangun daftar isi dari baris yang ditandai sebagai awal heading. */
function collectHeadings(lines: Line[]): Heading[] {
  const headings: Heading[] = []
  for (const [index, line] of lines.entries()) {
    if (line.headingDepth !== undefined) {
      headings.push({ depth: line.headingDepth, text: line.headingText ?? '', line: index })
    }
  }
  return headings
}

/**
 * Memindai baris hasil render untuk membangun daftar link beserta posisi
 * kolomnya. Span berurutan dengan href sama digabung menjadi satu target agar
 * `[**tebal** biasa](url)` dihitung sebagai satu link, bukan dua.
 */
function collectLinks(lines: Line[]): LinkTarget[] {
  const links: LinkTarget[] = []
  for (const [index, line] of lines.entries()) {
    let col = 0
    let open: LinkTarget | null = null
    for (const span of line.spans) {
      const width = stringWidth(span.text)
      if (span.href !== undefined) {
        if (open !== null && open.href === span.href && open.endCol === col) {
          open.endCol = col + width
        } else {
          open = { href: span.href, line: index, startCol: col, endCol: col + width }
          links.push(open)
        }
      } else {
        open = null
      }
      col += width
    }
  }
  return links
}

function dispatch(node: RootContent, ctx: RenderContext): Line[] {
  switch (node.type) {
    case 'heading':
      return renderHeading(node, ctx)
    case 'paragraph':
      return renderParagraph(node, ctx)
    case 'list':
      return renderList(node, ctx)
    case 'blockquote':
      return renderQuote(node, ctx)
    case 'code':
      return renderCode(node, ctx)
    case 'table':
      return renderTable(node, ctx)
    case 'thematicBreak':
      return renderRule(ctx)
    case 'footnoteDefinition':
      return [] // dirender terpisah di akhir dokumen
    case 'definition':
    case 'html':
      return []
    default: {
      const withChildren = node as { children?: unknown }
      if (Array.isArray(withChildren.children)) {
        return [...emit(renderInline(withChildren.children as never, ctx), ctx, 'text'), blankLine()]
      }
      return []
    }
  }
}

/** Mengubah mdast menjadi Doc yang siap ditampilkan pada lebar tertentu. */
export function render(tree: Root, opts: RenderOptions): Doc {
  const path = opts.path ?? ''
  const { definitions, numbers } = collectFootnotes(tree)

  const ctx: RenderContext = {
    width: opts.width,
    theme: opts.theme,
    indent: 0,
    imageRows: opts.imageRows ?? 2,
    footnoteNumber: (identifier) => numbers.get(identifier) ?? 0,
    renderBlocks: (nodes, childCtx) => nodes.flatMap((node) => dispatch(node, childCtx)),
  }

  const body = ctx.renderBlocks(tree.children, ctx)
  const lines = normalize([...body, ...renderFootnotes(definitions, ctx)])
  const headings = collectHeadings(lines)

  return {
    lines,
    headings,
    links: collectLinks(lines),
    path,
    title: headings[0]?.text ?? basename(path),
  }
}
