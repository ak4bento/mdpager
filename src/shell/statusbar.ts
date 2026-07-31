import { stringWidth, truncateToWidth } from '../core/measure.js'
import type { Theme } from '../core/theme.js'
import type { Span } from '../core/types.js'
import { percentAt } from '../view/viewport.js'
import type { AppState } from './app.js'

/**
 * Hint tombol di footer, dari yang paling berguna. `q quit` tidak masuk daftar
 * ini karena selalu dicadangkan terpisah — pengguna yang tidak tahu cara keluar
 * akan terjebak, jadi hint itu tidak boleh pernah terpotong.
 */
const HINTS: [string, string][] = [
  ['j/k', 'scroll'],
  ['/', 'search'],
  ['t', 'toc'],
  ['Tab', 'link'],
  ['?', 'help'],
]

const QUIT_HINT: [string, string] = ['q', 'quit']

/** Header: judul dokumen di kiri, persentase posisi baca di kanan. */
export function renderHeader(state: AppState, theme: Theme, width: number): Span[] {
  const percent = percentAt(state.top, state.doc.lines.length, state.height)
  const right = ` ${String(percent).padStart(3)}% `
  const roomForTitle = Math.max(0, width - stringWidth(right) - 4)
  const title = truncateToWidth(state.doc.title, roomForTitle)
  const fill = Math.max(0, width - stringWidth(title) - stringWidth(right) - 4)

  return [
    { text: '─ ', style: theme.headingRule },
    { text: title, style: { ...theme.heading[0], bold: true } },
    { text: ` ${'─'.repeat(fill)}`, style: theme.headingRule },
    { text: right, style: theme.dim },
    { text: '─', style: theme.headingRule },
  ]
}

function padTo(spans: Span[], width: number, style: Span['style']): Span[] {
  const used = spans.reduce((sum, span) => sum + stringWidth(span.text), 0)
  if (used >= width) return spans
  return [...spans, { text: ' '.repeat(width - used), style }]
}

/**
 * Footer menampilkan, berdasarkan prioritas: prompt pencarian, pesan status,
 * lalu hint tombol. Status menang atas hint supaya error tidak tenggelam.
 */
export function renderFooter(state: AppState, theme: Theme, width: number): Span[] {
  const bar = theme.statusBar

  if (state.mode === 'SEARCH') {
    return padTo(
      [
        { text: ' /', style: theme.statusKey },
        { text: truncateToWidth(state.pendingQuery, Math.max(0, width - 4)), style: bar },
        { text: '▏', style: theme.statusKey },
      ],
      width,
      bar,
    )
  }

  if (state.status !== null) {
    const style = state.status.kind === 'error' ? theme.statusError : bar
    return padTo(
      [
        { text: ' ', style: bar },
        { text: truncateToWidth(state.status.text, Math.max(0, width - 2)), style },
      ],
      width,
      bar,
    )
  }

  // Counter match dan hint keluar lebih penting daripada hint lain, jadi
  // ruangnya dicadangkan sebelum hint biasa diisi.
  const info = state.matches.length === 0 ? '' : `${state.matchIndex + 1}/${state.matches.length} `
  const quitWidth = stringWidth(QUIT_HINT[0]) + stringWidth(QUIT_HINT[1]) + 3
  const reserved = stringWidth(info) + quitWidth

  const spans: Span[] = [{ text: ' ', style: bar }]
  const usedWidth = (): number => spans.reduce((sum, span) => sum + stringWidth(span.text), 0)

  for (const [key, label] of HINTS) {
    const candidate = stringWidth(key) + stringWidth(label) + 4
    if (usedWidth() + candidate + reserved > width) break
    spans.push({ text: key, style: theme.statusKey })
    spans.push({ text: ` ${label}  `, style: bar })
  }

  const tail: Span[] = [
    { text: QUIT_HINT[0], style: theme.statusKey },
    { text: ` ${QUIT_HINT[1]} `, style: bar },
  ]
  if (info !== '') tail.push({ text: info, style: theme.dim })

  const tailWidth = tail.reduce((sum, span) => sum + stringWidth(span.text), 0)
  if (usedWidth() + tailWidth <= width) {
    spans.push({ text: ' '.repeat(width - usedWidth() - tailWidth), style: bar })
    spans.push(...tail)
  }

  return padTo(spans, width, bar)
}
