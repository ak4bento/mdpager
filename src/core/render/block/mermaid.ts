import type { Code } from 'mdast'
import { stringWidth } from '../../measure.js'
import type { Line, Span } from '../../types.js'
import { blankLine, innerWidth, rawLine, type RenderContext } from '../context.js'
import { boxBorder, boxRow } from './code.js'

const HINT = 'tekan m untuk render'

/**
 * Blok mermaid ditampilkan sebagai sumbernya di dalam box, dengan hint tombol.
 * Baris pertama membawa `mermaidSource` supaya shell bisa menggantinya dengan
 * gambar sungguhan saat pengguna memintanya.
 */
export function renderMermaid(node: Code, ctx: RenderContext): Line[] {
  const width = innerWidth(ctx)
  const border = ctx.theme.codeBorder
  const sourceLines = node.value.split('\n')
  if (sourceLines.length > 1 && sourceLines[sourceLines.length - 1] === '') sourceLines.pop()

  const top = rawLine(boxBorder('mermaid', width, 'top', border), ctx, 'mermaid')
  top.image = { src: '', alt: 'mermaid diagram', mermaidSource: node.value }

  const rows = sourceLines.map((text) =>
    rawLine(boxRow([{ text, style: ctx.theme.dim }], width, border), ctx, 'mermaid'),
  )

  return [top, ...rows, rawLine(bottomWithHint(width, border), ctx, 'mermaid'), blankLine()]
}

/** Border bawah yang memuat hint, jatuh ke border biasa bila layarnya sempit. */
function bottomWithHint(width: number, style: Span['style']): Span[] {
  const tag = ` ${HINT} `
  if (width < stringWidth(tag) + 4) return boxBorder(null, width, 'bottom', style)
  const fill = Math.max(0, width - 2 - 1 - stringWidth(tag))
  return [{ text: `╰─${tag}${'─'.repeat(fill)}╯`, style }]
}

export { HINT as MERMAID_HINT }
