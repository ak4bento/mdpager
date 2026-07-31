import { ANSI_PATTERN } from './measure.js'
import type { Span, Style } from './types.js'

export const RESET = '\x1b[0m'
export const CLEAR_LINE = '\x1b[K'

export interface AnsiOptions {
  color: boolean
  hyperlinks: boolean
}

function hexToRgb(hex: string): [number, number, number] | null {
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim())
  if (!match) return null
  let digits = match[1]!
  if (digits.length === 3) digits = digits.replace(/./g, (c) => c + c)
  return [
    Number.parseInt(digits.slice(0, 2), 16),
    Number.parseInt(digits.slice(2, 4), 16),
    Number.parseInt(digits.slice(4, 6), 16),
  ]
}

/** Mengubah satu Style menjadi satu sequence SGR. String kosong bila tidak ada atribut. */
export function styleToSgr(style: Style): string {
  const codes: string[] = []
  if (style.bold) codes.push('1')
  if (style.dim) codes.push('2')
  if (style.italic) codes.push('3')
  if (style.underline) codes.push('4')
  if (style.strike) codes.push('9')
  if (style.fg !== undefined) {
    const rgb = hexToRgb(style.fg)
    if (rgb) codes.push(`38;2;${rgb[0]};${rgb[1]};${rgb[2]}`)
  }
  if (style.bg !== undefined) {
    const rgb = hexToRgb(style.bg)
    if (rgb) codes.push(`48;2;${rgb[0]};${rgb[1]};${rgb[2]}`)
  }
  return codes.length === 0 ? '' : `\x1b[${codes.join(';')}m`
}

export function spansToAnsi(spans: Span[], opts: AnsiOptions): string {
  let out = ''
  for (const span of spans) {
    let text = span.text
    if (opts.color) {
      const sgr = styleToSgr(span.style)
      if (sgr !== '') text = sgr + text + RESET
    }
    if (opts.hyperlinks && span.href !== undefined) {
      text = `\x1b]8;;${span.href}\x07${text}\x1b]8;;\x07`
    }
    out += text
  }
  return out
}

export function stripAnsi(text: string): string {
  return text.replace(ANSI_PATTERN, '')
}
