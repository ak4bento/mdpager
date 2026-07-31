import type { Line } from '../../types.js'
import { blankLine, innerWidth, rawLine, type RenderContext } from '../context.js'

export function renderRule(ctx: RenderContext): Line[] {
  return [
    rawLine([{ text: '─'.repeat(innerWidth(ctx)), style: ctx.theme.rule }], ctx, 'rule'),
    blankLine(),
  ]
}
