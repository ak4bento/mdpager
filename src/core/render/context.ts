import type { RootContent } from 'mdast'
import type { Theme } from '../theme.js'
import type { Line, LineKind, Span } from '../types.js'
import { wrapSpans } from '../wrap.js'

export interface RenderContext {
  /** Lebar total yang tersedia di layar. */
  width: number
  theme: Theme
  /** Jumlah kolom padding kiri yang sudah dipakai oleh blok induk. */
  indent: number
  /**
   * Tinggi baris yang dipesan untuk satu blok gambar. Shell menaikkannya bila
   * terminalnya bisa menggambar, supaya tata letak tidak bergeser saat gambar
   * sungguhan digambar di atas placeholder.
   */
  imageRows: number
  footnoteNumber: (identifier: string) => number
  renderBlocks: (nodes: RootContent[], ctx: RenderContext) => Line[]
}

/** Ruang horizontal yang benar-benar bisa dipakai isi blok. */
export function innerWidth(ctx: RenderContext): number {
  return Math.max(1, ctx.width - ctx.indent)
}

export function withIndent(ctx: RenderContext, delta: number): RenderContext {
  return { ...ctx, indent: ctx.indent + delta }
}

export function blankLine(): Line {
  return { spans: [{ text: '', style: {} }], kind: 'blank' }
}

function pad(indent: number): Span[] {
  return indent > 0 ? [{ text: ' '.repeat(indent), style: {} }] : []
}

/** Membungkus span menjadi beberapa Line, lengkap dengan padding kiri sesuai indent. */
export function emit(spans: Span[], ctx: RenderContext, kind: LineKind): Line[] {
  return wrapSpans(spans, innerWidth(ctx)).map((line) => ({
    spans: [...pad(ctx.indent), ...line],
    kind,
  }))
}

/** Menyusun satu Line utuh dari span yang sudah pasti tidak perlu di-wrap. */
export function rawLine(spans: Span[], ctx: RenderContext, kind: LineKind): Line {
  return { spans: [...pad(ctx.indent), ...spans], kind }
}
