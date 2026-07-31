import type { AlignType, Table } from 'mdast'
import { stringWidth, truncateToWidth } from '../../measure.js'
import type { Line, Span } from '../../types.js'
import { spansText } from '../../wrap.js'
import { blankLine, innerWidth, rawLine, type RenderContext } from '../context.js'
import { renderInline } from '../inline.js'

/** Overhead border per kolom: `│ ` di kiri tiap kolom plus ` │` penutup. */
function borderOverhead(columns: number): number {
  return columns * 3 + 1
}

/**
 * Lebar tiap kolom dihitung dari sel terlebar, lalu diskalakan proporsional
 * bila totalnya tidak muat. Setiap kolom dijamin minimal 1 kolom lebar.
 */
export function computeColumnWidths(cells: string[][], available: number): number[] {
  const columns = Math.max(0, ...cells.map((row) => row.length))
  if (columns === 0) return []

  const natural: number[] = []
  for (let col = 0; col < columns; col++) {
    let widest = 1
    for (const row of cells) {
      const cell = row[col]
      if (cell !== undefined) widest = Math.max(widest, stringWidth(cell))
    }
    natural.push(widest)
  }

  const usable = Math.max(columns, available - borderOverhead(columns))
  const total = natural.reduce((a, b) => a + b, 0)
  if (total <= usable) return natural

  const ratio = usable / total
  const scaled = natural.map((width) => Math.max(1, Math.floor(width * ratio)))

  // Sisa pembulatan dibagikan ke kolom terlebar lebih dulu agar kolom penting
  // tidak kehilangan ruang karena pembulatan ke bawah.
  let remainder = usable - scaled.reduce((a, b) => a + b, 0)
  const order = natural
    .map((width, index) => ({ width, index }))
    .sort((a, b) => b.width - a.width)
  for (let i = 0; remainder > 0 && i < order.length; i = (i + 1) % order.length) {
    const { index } = order[i]!
    if (scaled[index]! < natural[index]!) {
      scaled[index]! += 1
      remainder -= 1
    } else if (order.every((entry) => scaled[entry.index]! >= natural[entry.index]!)) {
      break
    }
  }
  return scaled
}

/** Memotong isi sel bila kelebaran lalu memadkannya sesuai alignment. */
function padCell(content: Span[], width: number, align: AlignType, style: Span['style']): Span[] {
  const plain = spansText(content)
  let spans = content
  let used = stringWidth(plain)

  if (used > width) {
    const kept: Span[] = []
    let filled = 0
    for (const span of spans) {
      const spanWidth = stringWidth(span.text)
      if (filled + spanWidth <= width - 1) {
        kept.push(span)
        filled += spanWidth
        continue
      }
      const text = truncateToWidth(span.text, width - 1 - filled)
      if (text !== '') kept.push({ ...span, text })
      filled += stringWidth(text)
      break
    }
    kept.push({ text: '…', style })
    spans = kept
    used = filled + 1
  }

  const slack = Math.max(0, width - used)
  if (align === 'right') return [{ text: ' '.repeat(slack), style }, ...spans]
  if (align === 'center') {
    const left = Math.floor(slack / 2)
    return [
      { text: ' '.repeat(left), style },
      ...spans,
      { text: ' '.repeat(slack - left), style },
    ]
  }
  return [...spans, { text: ' '.repeat(slack), style }]
}

function borderRow(widths: number[], kind: 'top' | 'middle' | 'bottom'): string {
  const [left, join, right] =
    kind === 'top' ? ['┌', '┬', '┐'] : kind === 'middle' ? ['├', '┼', '┤'] : ['└', '┴', '┘']
  return left + widths.map((width) => '─'.repeat(width + 2)).join(join) + right
}

export function renderTable(node: Table, ctx: RenderContext): Line[] {
  const rows = node.children.map((row) =>
    row.children.map((cell) => renderInline(cell.children, ctx)),
  )
  if (rows.length === 0) return []

  const plain = rows.map((row) => row.map(spansText))
  const widths = computeColumnWidths(plain, innerWidth(ctx))
  if (widths.length === 0) return []

  const border = ctx.theme.tableBorder
  const bar: Span = { text: '│', style: border }

  const dataRow = (cells: Span[][], header: boolean): Span[] => {
    const out: Span[] = []
    for (const [index, width] of widths.entries()) {
      const content = cells[index] ?? []
      const styled = header
        ? content.map((span) => ({ ...span, style: { ...span.style, ...ctx.theme.tableHeader } }))
        : content
      out.push(bar, { text: ' ', style: border })
      out.push(...padCell(styled, width, node.align?.[index] ?? null, border))
      out.push({ text: ' ', style: border })
    }
    out.push(bar)
    return out
  }

  const [header, ...body] = rows
  const lines: Line[] = [
    rawLine([{ text: borderRow(widths, 'top'), style: border }], ctx, 'table'),
    rawLine(dataRow(header ?? [], true), ctx, 'table'),
    rawLine([{ text: borderRow(widths, 'middle'), style: border }], ctx, 'table'),
    ...body.map((row) => rawLine(dataRow(row, false), ctx, 'table')),
    rawLine([{ text: borderRow(widths, 'bottom'), style: border }], ctx, 'table'),
    blankLine(),
  ]
  return lines
}
