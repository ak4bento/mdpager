import type { Image, Paragraph } from 'mdast'
import { truncateToWidth } from '../../measure.js'
import type { Line } from '../../types.js'
import { blankLine, innerWidth, rawLine, type RenderContext } from '../context.js'

/** Paragraf yang isinya hanya satu gambar diperlakukan sebagai blok, bukan teks inline. */
function soleImage(node: Paragraph): Image | null {
  const meaningful = node.children.filter(
    (child) => !(child.type === 'text' && child.value.trim() === ''),
  )
  if (meaningful.length !== 1) return null
  const only = meaningful[0]!
  return only.type === 'image' ? only : null
}

/**
 * Menghasilkan blok placeholder untuk sebuah gambar. Baris pertama membawa
 * `ImageRef` sehingga shell bisa menimpanya dengan gambar sungguhan.
 *
 * Tinggi blok ditentukan `ctx.imageRows`: shell memesan ruang lebih banyak bila
 * terminalnya bisa menggambar, sehingga tata letak dokumen tetap sama sebelum
 * dan sesudah gambar dimuat — scroll tidak pernah melompat.
 *
 * Mengembalikan null bila paragraf bukan gambar tunggal, agar pemanggil
 * merender paragraf itu secara normal.
 */
export function renderImageBlock(node: Paragraph, ctx: RenderContext): Line[] | null {
  const image = soleImage(node)
  if (image === null) return null

  const alt = image.alt ?? ''
  const label = alt === '' ? '(tanpa alt)' : alt
  const width = innerWidth(ctx)
  const rows = Math.max(2, ctx.imageRows)

  const first = rawLine(
    [{ text: truncateToWidth(`🖼  ${label}`, width), style: ctx.theme.dim }],
    ctx,
    'image',
  )
  first.image = { src: image.url, alt }

  const lines: Line[] = [
    first,
    rawLine([{ text: truncateToWidth(`   ${image.url}`, width), style: ctx.theme.dim }], ctx, 'image'),
  ]
  // Sisa baris dipesan agar gambar sungguhan punya ruang tanpa menggeser layout.
  while (lines.length < rows) lines.push(rawLine([], ctx, 'image'))

  lines.push(blankLine())
  return lines
}
