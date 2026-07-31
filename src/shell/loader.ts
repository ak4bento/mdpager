import { existsSync, readFileSync } from 'node:fs'
import { isAbsolute, join, resolve } from 'node:path'
import { collectLanguages, preloadHighlighter } from '../core/highlight-code.js'
import { parse } from '../core/parse.js'
import { render } from '../core/render/index.js'
import type { Theme } from '../core/theme.js'
import type { Doc } from '../core/types.js'

/** Kesalahan yang pesannya sudah siap ditampilkan ke pengguna. */
export class InputError extends Error {
  readonly exitCode = 1
}

const CANDIDATES = ['README.md', 'readme.md', 'README.markdown', 'index.md']

/** NUL byte, penanda paling murah bahwa sebuah file bukan teks. */
const NUL = String.fromCharCode(0)

/**
 * Menentukan file yang akan dibuka. Tanpa argumen, mencari README di direktori
 * kerja — perilaku yang paling sering diinginkan saat berada di dalam repo.
 */
export function resolveTarget(input: string | undefined, cwd: string): string {
  if (input !== undefined) return isAbsolute(input) ? input : resolve(cwd, input)
  for (const candidate of CANDIDATES) {
    const path = join(cwd, candidate)
    if (existsSync(path)) return path
  }
  throw new InputError('No file given and no README.md found in the current directory')
}

/** Menolak file biner sebelum mencoba merendernya sebagai teks. */
export function assertReadableText(path: string, source: string): void {
  if (source.includes(NUL)) {
    throw new InputError(`Not a text file: ${path}`)
  }
}

export function readSource(path: string): string {
  let source: string
  try {
    source = readFileSync(path, 'utf8')
  } catch (error) {
    const code = (error as { code?: string }).code
    if (code === 'ENOENT') throw new InputError(`File not found: ${path}`)
    if (code === 'EACCES') throw new InputError(`Permission denied: ${path}`)
    if (code === 'EISDIR') throw new InputError(`Not a file: ${path}`)
    throw new InputError(`Cannot read ${path}: ${(error as Error).message}`)
  }
  assertReadableText(path, source)
  return source
}

/**
 * Membaca dan merender satu dokumen. Satu-satunya tempat urutan
 * baca → parse → preload highlighter → render didefinisikan, sehingga reload
 * dan resize memakai jalur yang persis sama.
 */
export async function loadDocument(
  path: string,
  opts: { width: number; theme: Theme },
): Promise<Doc> {
  const source = readSource(path)
  const tree = parse(source)
  await preloadHighlighter(collectLanguages(tree), opts.theme.shikiTheme)
  return render(tree, { width: opts.width, theme: opts.theme, path })
}

/** Merender ulang sumber yang sudah dibaca, dipakai saat terminal di-resize. */
export function rerender(source: string, path: string, opts: { width: number; theme: Theme }): Doc {
  return render(parse(source), { width: opts.width, theme: opts.theme, path })
}
