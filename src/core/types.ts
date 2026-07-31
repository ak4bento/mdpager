/** Atribut visual satu potongan teks. Warna disimpan sebagai hex, diubah ke ANSI saat serialisasi. */
export interface Style {
  fg?: string
  bg?: string
  bold?: boolean
  italic?: boolean
  underline?: boolean
  dim?: boolean
  strike?: boolean
}

/** Potongan teks dengan satu style seragam. `href` diisi bila potongan ini bagian dari link. */
export interface Span {
  text: string
  style: Style
  href?: string
}

export type LineKind =
  | 'text'
  | 'heading'
  | 'code'
  | 'table'
  | 'quote'
  | 'rule'
  | 'image'
  | 'mermaid'
  | 'blank'

/** Gambar atau diagram yang menempel pada satu baris. */
export interface ImageRef {
  src: string
  alt: string
  /** Isi blok mermaid, bila baris ini berasal dari code block mermaid. */
  mermaidSource?: string
}

export interface Line {
  spans: Span[]
  kind: LineKind
  image?: ImageRef
  /** Terisi hanya pada baris pertama sebuah heading, dipakai saat membangun daftar isi. */
  headingDepth?: number
  /**
   * Teks heading tanpa penanda `#`. Disimpan terpisah dari span karena heading
   * bisa terpecah beberapa baris, sementara daftar isi butuh teks utuhnya.
   */
  headingText?: string
}

export interface Heading {
  depth: number
  text: string
  line: number
}

export interface LinkTarget {
  href: string
  line: number
  startCol: number
  endCol: number
}

export interface Doc {
  lines: Line[]
  headings: Heading[]
  links: LinkTarget[]
  path: string
  title: string
}
