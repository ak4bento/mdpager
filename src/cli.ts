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
import { InputError, loadDocument, resolveTarget } from './shell/loader.js'
import { renderPlain } from './shell/plain.js'
import { Screen } from './shell/screen.js'
import {
  back,
  createHistory,
  currentEntry,
  forward,
  pushEntry,
  setTop,
  type HistoryState,
} from './view/history.js'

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

  const widthFor = (): number => options.width ?? screen.width
  let history: HistoryState = createHistory(path)
  let doc = await loadDocument(path, { width: widthFor(), theme })
  let state = createState(doc, screen.width, screen.contentHeight)

  screen.enter()

  const paint = (): void => {
    screen.paint(buildFrame(state, theme, ansi))
  }

  const fail = (error: unknown): void => {
    state = setStatus(state, {
      text: error instanceof Error ? error.message : String(error),
      kind: 'error',
    })
  }

  /** Membuka dokumen lain, mempertahankan riwayat dan posisi baca. */
  const open = async (target: string, nextHistory: HistoryState): Promise<void> => {
    try {
      const loaded = await loadDocument(target, { width: widthFor(), theme })
      history = nextHistory
      doc = loaded
      state = setDoc(state, loaded)
      const entry = currentEntry(history)
      state = { ...state, top: entry.top }
    } catch (error) {
      fail(error)
    }
  }

  const reload = async (): Promise<void> => {
    try {
      const target = currentEntry(history).path
      doc = await loadDocument(target, { width: widthFor(), theme })
      state = setDoc(state, doc, { preserveTop: true })
    } catch (error) {
      fail(error)
    }
  }

  const runEffect = async (effect: Effect): Promise<void> => {
    switch (effect.type) {
      case 'quit':
        screen.leave()
        process.exit(0)
        break

      case 'openFile': {
        const base = dirname(currentEntry(history).path)
        const target = resolve(base, effect.path)
        history = setTop(history, state.top)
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
      case 'renderMermaid':
      case 'setWatch':
        state = setStatus(state, { text: 'Not available yet', kind: 'error' })
        break
    }
  }

  let busy = Promise.resolve()

  screen.onKey((event) => {
    const result = reduce(state, event)
    state = result.state
    // Effect diserialisasi supaya dua penekanan tombol cepat tidak memuat dua
    // dokumen sekaligus dan saling menimpa state.
    busy = busy.then(async () => {
      for (const effect of result.effects) await runEffect(effect)
      paint()
    })
  })

  screen.onResize(() => {
    busy = busy.then(async () => {
      state = resize(state, screen.width, screen.contentHeight)
      // Lebar berubah berarti wrap dan tabel harus dihitung ulang.
      try {
        doc = await loadDocument(currentEntry(history).path, { width: widthFor(), theme })
        state = setDoc(state, doc, { preserveTop: true })
      } catch (error) {
        fail(error)
      }
      paint()
    })
  })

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
