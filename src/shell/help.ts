import type { Theme } from '../core/theme.js'
import type { Span } from '../core/types.js'
import type { AppState } from './app.js'
import { drawOverlay } from './overlay.js'

/** Daftar keybinding yang ditampilkan di overlay help dan dipakai README. */
export const HELP_ENTRIES: [string, string][] = [
  ['j / k / ↓ / ↑', 'scroll one line'],
  ['Space / b', 'scroll one page'],
  ['d / u', 'scroll half page'],
  ['g / G', 'jump to start / end'],
  ['/', 'search'],
  ['n / N', 'next / previous match'],
  ['t', 'table of contents'],
  ['Tab / Shift-Tab', 'move between links'],
  ['Enter', 'follow focused link'],
  ['H / L', 'history back / forward'],
  ['r', 'reload file'],
  ['R', 'toggle live reload'],
  ['m', 'render mermaid diagram'],
  ['?', 'this help'],
  ['q', 'quit'],
]

export function overlayHelp(base: Span[][], state: AppState, theme: Theme): Span[][] {
  return drawOverlay(base, {
    title: 'Keys',
    entries: HELP_ENTRIES.map(([key, label]) => ({ indent: 0, left: key, right: label })),
    selected: null,
    theme,
    width: state.width,
    height: state.height,
  })
}
