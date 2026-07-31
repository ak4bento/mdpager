import type { Root } from 'mdast'
import type { Span } from './types.js'

interface ShikiToken {
  content: string
  color?: string
}

interface Highlighter {
  codeToTokens: (
    code: string,
    opts: { lang: string; theme: string },
  ) => { tokens: ShikiToken[][] }
  getLoadedLanguages: () => string[]
  getLoadedThemes: () => string[]
  loadLanguage: (lang: string) => Promise<void>
  loadTheme: (theme: string) => Promise<void>
}

let highlighter: Highlighter | null = null

/**
 * Mengumpulkan bahasa yang benar-benar dipakai dokumen, agar shiki hanya memuat
 * grammar itu. Blok mermaid dilewati karena ditangani renderer sendiri.
 */
export function collectLanguages(tree: Root): string[] {
  const langs = new Set<string>()
  const walk = (nodes: unknown[]): void => {
    for (const node of nodes as { type?: string; lang?: string | null; children?: unknown[] }[]) {
      if (node.type === 'code' && typeof node.lang === 'string' && node.lang !== 'mermaid') {
        langs.add(node.lang)
      }
      if (Array.isArray(node.children)) walk(node.children)
    }
  }
  walk(tree.children as unknown[])
  return [...langs]
}

/**
 * Memuat shiki dan grammar yang diminta. Dipanggil sekali sebelum render agar
 * `highlightSync` bisa tetap sinkron — penting karena render diulang setiap
 * kali terminal di-resize.
 *
 * Kegagalan memuat highlighter atau grammar tidak pernah menggagalkan program;
 * render jatuh ke code block tanpa warna.
 */
export async function preloadHighlighter(langs: string[], theme: string): Promise<void> {
  if (langs.length === 0) return
  try {
    if (highlighter === null) {
      const { createHighlighter } = (await import('shiki')) as {
        createHighlighter: (opts: { themes: string[]; langs: string[] }) => Promise<Highlighter>
      }
      highlighter = await createHighlighter({ themes: [theme], langs: [] })
    }
    if (!highlighter.getLoadedThemes().includes(theme)) {
      await highlighter.loadTheme(theme)
    }
    const loaded = new Set(highlighter.getLoadedLanguages())
    for (const lang of langs) {
      if (loaded.has(lang)) continue
      try {
        await highlighter.loadLanguage(lang)
      } catch {
        // bahasa tak dikenal: biarkan, code block akan dirender tanpa warna
      }
    }
  } catch {
    highlighter = null
  }
}

/**
 * Mengubah code menjadi baris-baris span berwarna. Mengembalikan null bila
 * highlighter belum siap atau bahasanya tidak termuat, sehingga pemanggil bisa
 * jatuh ke render tanpa warna.
 */
export function highlightSync(code: string, lang: string | null, theme: string): Span[][] | null {
  if (highlighter === null || lang === null || lang === '') return null
  if (!highlighter.getLoadedLanguages().includes(lang)) return null
  try {
    const { tokens } = highlighter.codeToTokens(code, { lang, theme })
    return tokens.map((line) =>
      line.map((token) => ({
        text: token.content,
        style: token.color !== undefined ? { fg: token.color } : {},
      })),
    )
  } catch {
    return null
  }
}

/** Hanya untuk test: melupakan highlighter yang sudah dimuat. */
export function resetHighlighter(): void {
  highlighter = null
}
