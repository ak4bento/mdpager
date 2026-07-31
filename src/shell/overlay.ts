import { stringWidth, truncateToWidth } from '../core/measure.js'
import type { Theme } from '../core/theme.js'
import type { Span } from '../core/types.js'

export interface OverlayEntry {
  /** Kolom indentasi di dalam overlay, dipakai TOC untuk menunjukkan hierarki. */
  indent: number
  left: string
  right?: string
}

/**
 * Menggambar panel melayang di tengah area konten. Dipakai bersama oleh TOC dan
 * help supaya keduanya punya bentuk, ukuran, dan perilaku scroll yang sama.
 */
export function drawOverlay(
  base: Span[][],
  opts: {
    title: string
    entries: OverlayEntry[]
    selected: number | null
    theme: Theme
    width: number
    height: number
  },
): Span[][] {
  const { theme, entries, selected, width, height } = opts
  if (height < 3 || width < 12) return base

  const naturalWidth =
    Math.max(
      stringWidth(opts.title) + 4,
      ...entries.map((entry) => entry.indent + stringWidth(entry.left) + stringWidth(entry.right ?? '') + 6),
    ) + 2
  const boxWidth = Math.min(width - 2, Math.max(20, Math.min(naturalWidth, Math.floor(width * 0.8))))
  const boxHeight = Math.min(height, entries.length + 2)
  const inner = boxWidth - 4

  // Panel discroll agar item terpilih selalu terlihat, tanpa mengubah tinggi panel.
  const visible = boxHeight - 2
  const start =
    selected === null ? 0 : Math.max(0, Math.min(entries.length - visible, selected - Math.floor(visible / 2)))

  const border = theme.codeBorder
  const rows: Span[][] = []

  const tag = ` ${truncateToWidth(opts.title, Math.max(0, boxWidth - 6))} `
  rows.push([
    { text: `╭─${tag}${'─'.repeat(Math.max(0, boxWidth - 3 - stringWidth(tag)))}╮`, style: border },
  ])

  for (let i = 0; i < visible; i++) {
    const entry = entries[start + i]
    const isSelected = selected !== null && start + i === selected
    const style = isSelected ? theme.tocSelected : theme.text

    if (entry === undefined) {
      rows.push([{ text: `│ ${' '.repeat(inner)} │`, style: border }])
      continue
    }

    const pad = ' '.repeat(Math.min(entry.indent, inner))
    // Kolom kanan dipotong lebih dulu supaya kolom kiri — nama tombol atau
    // judul heading — tidak pernah hilang seluruhnya saat layarnya sempit.
    const right = truncateToWidth(entry.right ?? '', Math.max(0, inner - pad.length - 3))
    const leftRoom = Math.max(0, inner - pad.length - stringWidth(right) - (right === '' ? 0 : 2))
    const left = truncateToWidth(entry.left, leftRoom)
    const gap = Math.max(0, inner - pad.length - stringWidth(left) - stringWidth(right))
    const content = truncateToWidth(`${pad}${left}${' '.repeat(gap)}${right}`, inner)
    const slack = ' '.repeat(Math.max(0, inner - stringWidth(content)))

    rows.push([
      { text: '│ ', style: border },
      { text: content + slack, style },
      { text: ' │', style: border },
    ])
  }

  const more = entries.length > visible ? ` ${start + 1}-${start + visible}/${entries.length} ` : ''
  rows.push([
    {
      text:
        more === ''
          ? `╰${'─'.repeat(boxWidth - 2)}╯`
          : `╰─${more}${'─'.repeat(Math.max(0, boxWidth - 3 - stringWidth(more)))}╯`,
      style: border,
    },
  ])

  // Panel ditempel di tengah area konten, menimpa baris dokumen di bawahnya.
  const offsetY = Math.max(0, Math.floor((height - rows.length) / 2))
  const offsetX = Math.max(0, Math.floor((width - boxWidth) / 2))
  const out = base.map((line) => [...line])
  for (const [i, row] of rows.entries()) {
    const y = offsetY + i
    if (y >= out.length) break
    out[y] = offsetX > 0 ? [{ text: ' '.repeat(offsetX), style: {} }, ...row] : row
  }
  return out
}
