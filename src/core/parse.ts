import type { Root } from 'mdast'
import remarkGfm from 'remark-gfm'
import remarkParse from 'remark-parse'
import { unified } from 'unified'

const processor = unified().use(remarkParse).use(remarkGfm)

/** Mengubah sumber markdown menjadi mdast. Satu-satunya tempat markdown diparse. */
export function parse(source: string): Root {
  return processor.parse(source)
}
