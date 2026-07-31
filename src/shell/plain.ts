import { type AnsiOptions, spansToAnsi } from '../core/ansi.js'
import type { Doc } from '../core/types.js'

/** Merender dokumen sebagai teks biasa untuk stdout, tanpa TUI. */
export function renderPlain(doc: Doc, opts: AnsiOptions): string {
  return doc.lines.map((line) => spansToAnsi(line.spans, opts)).join('\n')
}
