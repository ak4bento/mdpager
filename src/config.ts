import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { DEFAULT_THEME, THEMES } from './core/theme.js'

export const USAGE_EXIT = 2

/** Kesalahan pemakaian CLI: salah flag, nilai tidak valid, argumen berlebih. */
export class UsageError extends Error {
  readonly exitCode = USAGE_EXIT
}

export type ImagesMode = 'auto' | 'off'
export type MermaidMode = 'off' | 'remote'

export interface ParsedArgs {
  file?: string
  plain?: boolean
  width?: number
  theme?: string
  images?: ImagesMode
  mermaid?: MermaidMode
  watch?: boolean
  color?: boolean
  help?: boolean
  version?: boolean
}

export interface FileConfig {
  theme?: string
  width?: number
  images?: ImagesMode
  mermaid?: MermaidMode
  watch?: boolean
}

export interface Options {
  file?: string
  plain: boolean
  width?: number
  theme: string
  images: ImagesMode
  mermaid: MermaidMode
  watch: boolean
  color: boolean
  hyperlinks: boolean
}

export const HELP_TEXT = `mdr — read markdown in the terminal

Usage
  mdr [file]              open a markdown file (defaults to README.md in cwd)

Options
  --plain                 write to stdout without the TUI (automatic when piped)
  --width <n>             force render width
  --theme <name>          color theme: ${Object.keys(THEMES).join(', ')}, or auto
  --images <auto|off>     render images inline where the terminal supports it
  --mermaid <off|remote>  render mermaid diagrams via mermaid.ink (sends the
                          diagram source to that third-party service)
  --watch                 reload automatically when the file changes
  --no-color              disable colors (NO_COLOR is honored too)
  -h, --help              show this help
  -v, --version           show version

Keys
  j/k scroll   Space/b page   g/G start/end   / search   n/N matches
  t contents   Tab links      Enter follow    H/L history
  r reload     R live reload  m mermaid       ? help      q quit

Config
  ~/.config/mdr/config.json may set: theme, width, images, mermaid, watch
`

function enumValue<T extends string>(flag: string, raw: string, allowed: readonly T[]): T {
  if ((allowed as readonly string[]).includes(raw)) return raw as T
  throw new UsageError(`Invalid value for ${flag}: ${raw} (expected ${allowed.join(' or ')})`)
}

/** Parser argumen manual: mendukung `--flag`, `--flag value`, dan `--flag=value`. */
export function parseArgs(argv: string[]): ParsedArgs {
  const args: ParsedArgs = {}
  let index = 0

  const nextValue = (flag: string, inline?: string): string => {
    if (inline !== undefined) return inline
    const value = argv[++index]
    if (value === undefined) throw new UsageError(`Missing value for ${flag}`)
    return value
  }

  for (; index < argv.length; index++) {
    const token = argv[index]!

    if (!token.startsWith('-')) {
      if (args.file !== undefined) throw new UsageError('Only one file can be opened at a time')
      args.file = token
      continue
    }

    const eq = token.indexOf('=')
    const flag = eq === -1 ? token : token.slice(0, eq)
    const inline = eq === -1 ? undefined : token.slice(eq + 1)

    switch (flag) {
      case '-h':
      case '--help':
        args.help = true
        break
      case '-v':
      case '--version':
        args.version = true
        break
      case '--plain':
        args.plain = true
        break
      case '--watch':
        args.watch = true
        break
      case '--no-color':
        args.color = false
        break
      case '--width': {
        const raw = nextValue(flag, inline)
        const value = Number(raw)
        if (!Number.isInteger(value) || value < 10) {
          throw new UsageError(`Invalid value for --width: ${raw} (expected an integer >= 10)`)
        }
        args.width = value
        break
      }
      case '--theme':
        args.theme = nextValue(flag, inline)
        break
      case '--images':
        args.images = enumValue(flag, nextValue(flag, inline), ['auto', 'off'] as const)
        break
      case '--mermaid':
        args.mermaid = enumValue(flag, nextValue(flag, inline), ['off', 'remote'] as const)
        break
      default:
        throw new UsageError(`Unknown option: ${flag}`)
    }
  }

  return args
}

/**
 * Membaca file konfigurasi. Config yang rusak tidak boleh menggagalkan program,
 * jadi kegagalan apa pun berarti "tanpa config".
 */
export function loadConfigFile(home: string): FileConfig {
  const path = join(home, '.config', 'mdr', 'config.json')
  let raw: string
  try {
    raw = readFileSync(path, 'utf8')
  } catch {
    return {}
  }

  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>
    const config: FileConfig = {}
    if (typeof parsed.theme === 'string') config.theme = parsed.theme
    if (typeof parsed.width === 'number' && Number.isInteger(parsed.width) && parsed.width >= 10) {
      config.width = parsed.width
    }
    if (parsed.images === 'auto' || parsed.images === 'off') config.images = parsed.images
    if (parsed.mermaid === 'off' || parsed.mermaid === 'remote') config.mermaid = parsed.mermaid
    if (typeof parsed.watch === 'boolean') config.watch = parsed.watch
    return config
  } catch {
    process.stderr.write(`mdr: ignoring invalid config at ${path}\n`)
    return {}
  }
}

/**
 * Tema `auto` menebak dari `COLORFGBG` yang di-set beberapa terminal: field
 * terakhirnya adalah warna latar, dan nilai terang berarti tema light.
 */
function autoTheme(env: NodeJS.ProcessEnv): string {
  const parts = (env.COLORFGBG ?? '').split(';')
  const background = Number(parts[parts.length - 1])
  if (Number.isInteger(background) && (background === 7 || background === 15)) return 'light'
  return DEFAULT_THEME
}

/** Flag CLI menang atas file config, yang menang atas default. */
export function resolveOptions(
  args: ParsedArgs,
  file: FileConfig,
  env: NodeJS.ProcessEnv,
  isTty: boolean,
): Options {
  const requestedTheme = args.theme ?? file.theme ?? 'auto'
  const theme =
    requestedTheme === 'auto' || !Object.hasOwn(THEMES, requestedTheme)
      ? autoTheme(env)
      : requestedTheme

  // Warna dimatikan bila diminta eksplisit, bila NO_COLOR di-set, atau bila
  // output bukan terminal — output yang di-pipe biasanya dibaca mesin.
  const noColorEnv = env.NO_COLOR !== undefined && env.NO_COLOR !== ''
  const color = args.color !== false && !noColorEnv && isTty

  const options: Options = {
    plain: args.plain === true || !isTty,
    theme,
    images: args.images ?? file.images ?? 'auto',
    mermaid: args.mermaid ?? file.mermaid ?? 'off',
    watch: args.watch ?? file.watch ?? false,
    color,
    hyperlinks: color,
  }
  if (args.file !== undefined) options.file = args.file
  const width = args.width ?? file.width
  if (width !== undefined) options.width = width
  return options
}
