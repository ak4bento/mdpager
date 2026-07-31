import type { Theme } from '../core/theme.js'
import type { Span } from '../core/types.js'
import type { AppState } from './app.js'
import { drawOverlay, type OverlayEntry } from './overlay.js'

export function overlayToc(base: Span[][], state: AppState, theme: Theme): Span[][] {
  const entries: OverlayEntry[] = state.doc.headings.map((heading) => ({
    indent: (heading.depth - 1) * 2,
    left: heading.text,
  }))

  return drawOverlay(base, {
    title: 'Contents',
    entries,
    selected: state.tocIndex,
    theme,
    width: state.width,
    height: state.height,
  })
}
