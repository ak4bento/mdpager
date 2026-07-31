import type { Code } from 'mdast'
import { highlightSync } from '../../highlight-code.js'
import { stringWidth, truncateToWidth } from '../../measure.js'
import type { Line, Span } from '../../types.js'
import { blankLine, innerWidth, rawLine, type RenderContext } from '../context.js'
import { renderMermaid } from './mermaid.js'

/** Membangun border atas dengan label bahasa, dan border bawah dengan hint opsional. */
export function boxBorder(
  label: string | null,
  width: number,
  position: 'top' | 'bottom',
  style: Span['style'],
): Span[] {
  const [left, right] = position === 'top' ? ['╭', '╮'] : ['╰', '╯']
  const text =
    label === null || label === ''
      ? `${left}${'─'.repeat(Math.max(0, width - 2))}${right}`
      : (() => {
          const tag = ` ${truncateToWidth(label, Math.max(0, width - 6))} `
          const fill = Math.max(0, width - 2 - 1 - stringWidth(tag))
          return `${left}─${tag}${'─'.repeat(fill)}${right}`
        })()
  return [{ text, style }]
}

/** Satu baris isi box: `│ ` + isi yang dipotong bila kelebaran + padding + ` │`. */
export function boxRow(content: Span[], width: number, style: Span['style']): Span[] {
  const inner = Math.max(0, width - 4)
  const out: Span[] = [{ text: '│ ', style }]
  let used = 0
  let truncated = false

  for (const span of content) {
    if (used >= inner) {
      truncated = true
      break
    }
    const spanWidth = stringWidth(span.text)
    if (used + spanWidth <= inner) {
      out.push(span)
      used += spanWidth
      continue
    }
    const text = truncateToWidth(span.text, inner - used - 1)
    out.push({ ...span, text })
    used += stringWidth(text)
    truncated = true
    break
  }

  if (truncated) {
    out.push({ text: '…', style })
    used += 1
  }
  out.push({ text: `${' '.repeat(Math.max(0, inner - used))} │`, style })
  return out
}

/**
 * Merender code block sebagai box. Baris code yang lebih lebar dari layar
 * dipotong dengan penanda `…` alih-alih di-wrap, karena wrapping merusak
 * keterbacaan kode.
 */
export function renderCode(node: Code, ctx: RenderContext): Line[] {
  if (node.lang === 'mermaid') return renderMermaid(node, ctx)

  const width = innerWidth(ctx)
  const border = ctx.theme.codeBorder
  const highlighted = highlightSync(node.value, node.lang ?? null, ctx.theme.shikiTheme)
  const sourceLines = node.value.split('\n')
  // Baris terakhir kosong muncul saat sumber diakhiri newline; jangan digambar.
  if (sourceLines.length > 1 && sourceLines[sourceLines.length - 1] === '') sourceLines.pop()

  const rows: Span[][] =
    highlighted !== null && highlighted.length >= sourceLines.length
      ? highlighted.slice(0, sourceLines.length)
      : sourceLines.map((text) => [{ text, style: ctx.theme.text }])

  return [
    rawLine(boxBorder(node.lang ?? null, width, 'top', border), ctx, 'code'),
    ...rows.map((row) => rawLine(boxRow(row, width, border), ctx, 'code')),
    rawLine(boxBorder(null, width, 'bottom', border), ctx, 'code'),
    blankLine(),
  ]
}
