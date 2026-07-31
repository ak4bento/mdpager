import type { Paragraph } from 'mdast'
import type { Line } from '../../types.js'
import { blankLine, emit, type RenderContext } from '../context.js'
import { renderInline } from '../inline.js'
import { renderImageBlock } from './image.js'

export function renderParagraph(node: Paragraph, ctx: RenderContext): Line[] {
  const asImage = renderImageBlock(node, ctx)
  if (asImage !== null) return asImage
  return [...emit(renderInline(node.children, ctx), ctx, 'text'), blankLine()]
}
