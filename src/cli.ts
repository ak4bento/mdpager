import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
import { dirname, resolve } from 'node:path'
import {
  HELP_TEXT,
  loadConfigFile,
  parseArgs,
  resolveOptions,
  UsageError,
  type Options,
} from './config.js'
import { resolveTheme, type Theme } from './core/theme.js'
import type { Line } from './core/types.js'
import {
  createState,
  reduce,
  resize,
  setDoc,
  setStatus,
  type AppState,
  type Effect,
} from './shell/app.js'
import { buildFrame } from './shell/frame.js'
import { detectProtocol, encodeImage, type GraphicsProtocol } from './shell/images.js'
import { InputError, loadDocument, resolveTarget } from './shell/loader.js'
import { fetchMermaidPng } from './shell/mermaid.js'
import { openExternal } from './shell/open.js'
import { renderPlain } from './shell/plain.js'
import { Screen } from './shell/screen.js'
import { watchFile } from './shell/watcher.js'
import {
  back,
  createHistory,
  currentEntry,
  forward,
  pushEntry,
  setTop,
  type HistoryState,
} from './view/history.js'

/** Tinggi baris yang dipesan untuk gambar bila terminalnya bisa menggambar. */
const GRAPHICS_IMAGE_ROWS = 12
const MERMAID_TIMEOUT_MS = 5000

function version(): string {
  const require = createRequire(import.meta.url)
  const pkg = require('../package.json') as { version?: string }
  return pkg.version ?? '0.0.0'
}

/** Mode plain: render sekali ke stdout lalu selesai. */
async function runPlain(path: string, options: Options, theme: Theme): Promise<void> {
  const width = options.width ?? process.stdout.columns ?? 80
  const doc = await loadDocument(path, { width, theme })
  process.stdout.write(`${renderPlain(doc, { color: options.color, hyperlinks: false })}\n`)
}

/** Mode TUI: layar penuh, interaktif. */
async function runTui(path: string, options: Options, theme: Theme): Promise<void> {
  const screen = new Screen()
  const ansi = { color: options.color, hyperlinks: options.hyperlinks }

  const protocol: GraphicsProtocol =
    options.images === 'off' ? 'none' : detectProtocol(process.env)
  const imageRows = protocol === 'none' ? 2 : GRAPHICS_IMAGE_ROWS

  const widthFor = (): number => options.width ?? screen.width
  const loadOpts = (): { width: number; theme: Theme; imageRows: number } => ({
    width: widthFor(),
    theme,
    imageRows,
  })

  let history: HistoryState = createHistory(path)
  let doc = await loadDocument(path, loadOpts())
  let state = createState(doc, screen.width, screen.contentHeight)
  let stopWatching: (() => void) | null = null

  /** Gambar yang sudah dibaca dari disk, dikunci berdasarkan path absolutnya. */
  const localImages = new Map<string, Buffer | null>()
  /** Diagram mermaid yang sudah berhasil diambil, dikunci berdasarkan sumbernya. */
  const diagrams = new Map<string, Buffer>()

  screen.enter()

  const fail = (error: unknown): void => {
    state = setStatus(state, {
      text: error instanceof Error ? error.message : String(error),
      kind: 'error',
    })
  }

  /** Buffer gambar untuk satu baris, atau null bila tidak ada yang bisa digambar. */
  const bufferFor = (line: Line): Buffer | null => {
    const ref = line.image
    if (ref === undefined) return null

    if (ref.mermaidSource !== undefined) return diagrams.get(ref.mermaidSource) ?? null
    if (ref.src === '' || /^[a-z][a-z0-9+.-]*:/i.test(ref.src)) return null

    const absolute = resolve(dirname(currentEntry(history).path), ref.src)
    if (!localImages.has(absolute)) {
      try {
        localImages.set(absolute, readFileSync(absolute))
      } catch {
        // Gambar tidak terbaca: placeholder teks tetap tampil.
        localImages.set(absolute, null)
      }
    }
    return localImages.get(absolute) ?? null
  }

  /**
   * Menggambar gambar di atas placeholder-nya, setelah teks selesai dilukis.
   * Hanya baris yang sedang tampak yang diproses.
   */
  const paintImages = (): void => {
    if (protocol === 'none' || state.mode === 'TOC' || state.mode === 'HELP') return

    const visible = state.doc.lines.slice(state.top, state.top + state.height)
    for (const [offset, line] of visible.entries()) {
      if (line.image === undefined) continue
      const buffer = bufferFor(line)
      if (buffer === null) continue

      const rows = Math.min(imageRows - 1, state.height - offset)
      if (rows < 1) continue
      const encoded = encodeImage(buffer, protocol, { maxRows: rows })
      if (encoded === null) continue

      // Baris 0 layar adalah header, jadi konten mulai di baris 1.
      screen.moveCursor(offset + 1, 0)
      screen.writeRaw(encoded)
    }
  }

  const paint = (): void => {
    screen.paint(buildFrame(state, theme, ansi))
    paintImages()
  }

  /** Membuka dokumen lain, mempertahankan riwayat dan posisi baca. */
  const open = async (target: string, nextHistory: HistoryState): Promise<void> => {
    try {
      const loaded = await loadDocument(target, loadOpts())
      history = nextHistory
      doc = loaded
      state = setDoc(state, loaded)
      state = { ...state, top: currentEntry(history).top }
      localImages.clear()
      if (stopWatching !== null) {
        stopWatching()
        stopWatching = watchFile(target, onFileChanged)
      }
    } catch (error) {
      fail(error)
    }
  }

  const reload = async (): Promise<void> => {
    try {
      doc = await loadDocument(currentEntry(history).path, loadOpts())
      state = setDoc(state, doc, { preserveTop: true })
      localImages.clear()
    } catch (error) {
      fail(error)
    }
  }

  const runEffect = async (effect: Effect): Promise<void> => {
    switch (effect.type) {
      case 'quit':
        if (stopWatching !== null) stopWatching()
        screen.leave()
        process.exit(0)
        break

      case 'openFile': {
        history = setTop(history, state.top)
        const target = resolve(dirname(currentEntry(history).path), effect.path)
        await open(target, pushEntry(history, target))
        break
      }

      case 'historyBack': {
        const previous = back(setTop(history, state.top))
        if (previous === null) {
          state = setStatus(state, { text: 'No previous document', kind: 'error' })
          break
        }
        await open(currentEntry(previous).path, previous)
        break
      }

      case 'historyForward': {
        const next = forward(setTop(history, state.top))
        if (next === null) {
          state = setStatus(state, { text: 'No next document', kind: 'error' })
          break
        }
        await open(currentEntry(next).path, next)
        break
      }

      case 'reload':
        await reload()
        break

      case 'openUrl':
        try {
          await openExternal(effect.url)
          state = setStatus(state, { text: `Opened ${effect.url}`, kind: 'info' })
        } catch (error) {
          fail(error)
        }
        break

      case 'setWatch':
        if (effect.enabled) {
          stopWatching = watchFile(currentEntry(history).path, onFileChanged)
          state = setStatus(state, { text: 'Live reload on', kind: 'info' })
        } else {
          if (stopWatching !== null) stopWatching()
          stopWatching = null
          state = setStatus(state, { text: 'Live reload off', kind: 'info' })
        }
        break

      case 'renderMermaid': {
        if (options.mermaid !== 'remote') {
          state = setStatus(state, {
            text: 'Mermaid rendering is off. Run with --mermaid=remote to enable it (sends the diagram to mermaid.ink).',
            kind: 'error',
          })
          break
        }
        if (protocol === 'none') {
          state = setStatus(state, {
            text: 'This terminal cannot display images (needs iTerm2, Kitty, WezTerm, or Ghostty)',
            kind: 'error',
          })
          break
        }
        state = setStatus(state, { text: 'Rendering diagram…', kind: 'info' })
        paint()
        try {
          diagrams.set(effect.source, await fetchMermaidPng(effect.source, MERMAID_TIMEOUT_MS))
          state = setStatus(state, null)
        } catch (error) {
          fail(error)
        }
        break
      }
    }
  }

  // Effect diserialisasi supaya dua penekanan tombol cepat tidak memuat dua
  // dokumen sekaligus dan saling menimpa state.
  let busy = Promise.resolve()
  const enqueue = (work: () => Promise<void>): void => {
    busy = busy.then(work).catch((error: unknown) => {
      fail(error)
      paint()
    })
  }

  function onFileChanged(): void {
    enqueue(async () => {
      await reload()
      paint()
    })
  }

  screen.onKey((event) => {
    const result = reduce(state, event)
    state = result.state
    enqueue(async () => {
      for (const effect of result.effects) await runEffect(effect)
      paint()
    })
  })

  screen.onResize(() => {
    enqueue(async () => {
      state = resize(state, screen.width, screen.contentHeight)
      // Lebar berubah berarti wrap dan tabel harus dihitung ulang.
      try {
        doc = await loadDocument(currentEntry(history).path, loadOpts())
        state = setDoc(state, doc, { preserveTop: true })
      } catch (error) {
        fail(error)
      }
      paint()
    })
  })

  if (options.watch) {
    stopWatching = watchFile(path, onFileChanged)
    state = { ...state, watching: true }
  }

  paint()
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2))

  if (args.help === true) {
    process.stdout.write(HELP_TEXT)
    return
  }
  if (args.version === true) {
    process.stdout.write(`${version()}\n`)
    return
  }

  const options = resolveOptions(
    args,
    loadConfigFile(homedir()),
    process.env,
    process.stdout.isTTY === true,
  )
  const theme = resolveTheme(options.theme)
  const path = resolveTarget(options.file, process.cwd())

  if (options.plain) await runPlain(path, options, theme)
  else await runTui(path, options, theme)
}

/**
 * Konsumen pipa yang berhenti lebih awal — `mdr besar.md | head -5` — menutup
 * stdout sebelum kita selesai menulis, dan Node memunculkannya sebagai EPIPE.
 * Perilaku Unix yang benar adalah keluar diam-diam, seperti `git log | head`,
 * bukan menumpahkan stack trace ke layar pengguna.
 */
process.stdout.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EPIPE') process.exit(0)
  throw error
})

try {
  await main()
} catch (error) {
  if (error instanceof UsageError) {
    process.stderr.write(`mdr: ${error.message}\n\nRun mdr --help for usage.\n`)
    process.exit(error.exitCode)
  }
  if (error instanceof InputError) {
    process.stderr.write(`mdr: ${error.message}\n`)
    process.exit(error.exitCode)
  }
  process.stderr.write(`mdr: ${error instanceof Error ? error.message : String(error)}\n`)
  process.exit(1)
}
