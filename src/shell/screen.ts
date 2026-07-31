import { RESET } from '../core/ansi.js'
import { decode, MOUSE_OFF, MOUSE_ON, type KeyEvent } from './keys.js'

const ENTER_ALT = '\x1b[?1049h'
const LEAVE_ALT = '\x1b[?1049l'
const HIDE_CURSOR = '\x1b[?25l'
const SHOW_CURSOR = '\x1b[?25h'
const HOME = '\x1b[H'
const CLEAR = '\x1b[2J'

/** Tinggi header dan footer yang dipakai frame, di luar area konten. */
export const CHROME_HEIGHT = 2

/**
 * Pengelola terminal: alternate screen, raw input, resize, dan repaint.
 *
 * Restore dipasang pada exit dan pada setiap sinyal yang mungkin mengakhiri
 * proses, sehingga terminal tidak pernah tertinggal dalam keadaan cacat —
 * termasuk saat crash.
 */
export class Screen {
  private active = false
  private restoreHooked = false

  /**
   * Sebagian PTY (misalnya yang dibuat `script`) melaporkan ukuran 0, jadi nilai
   * nol harus ikut jatuh ke default — bukan hanya undefined. `COLUMNS`/`LINES`
   * dihormati sebagai jalan keluar untuk lingkungan tanpa ukuran terminal.
   */
  private dimension(reported: number | undefined, env: string, fallback: number): number {
    if (reported !== undefined && reported > 0) return reported
    const fromEnv = Number(process.env[env])
    if (Number.isInteger(fromEnv) && fromEnv > 0) return fromEnv
    return fallback
  }

  get width(): number {
    return this.dimension(process.stdout.columns, 'COLUMNS', 80)
  }

  get height(): number {
    return this.dimension(process.stdout.rows, 'LINES', 24)
  }

  /** Tinggi area konten yang tersedia untuk dokumen. */
  get contentHeight(): number {
    return Math.max(1, this.height - CHROME_HEIGHT)
  }

  enter(): void {
    if (this.active) return
    this.active = true
    this.hookRestore()
    process.stdout.write(ENTER_ALT + CLEAR + HIDE_CURSOR + MOUSE_ON)
    if (process.stdin.isTTY) process.stdin.setRawMode(true)
    process.stdin.resume()
  }

  leave(): void {
    if (!this.active) return
    this.active = false
    if (process.stdin.isTTY) process.stdin.setRawMode(false)
    process.stdin.pause()
    process.stdout.write(MOUSE_OFF + SHOW_CURSOR + RESET + LEAVE_ALT)
  }

  paint(frame: string[]): void {
    process.stdout.write(HOME + frame.join('\r\n'))
  }

  /** Menulis sequence mentah, dipakai untuk protokol gambar. */
  writeRaw(data: string): void {
    process.stdout.write(data)
  }

  moveCursor(row: number, col: number): void {
    process.stdout.write(`\x1b[${row + 1};${col + 1}H`)
  }

  onKey(handler: (event: KeyEvent) => void): void {
    process.stdin.setEncoding('utf8')
    process.stdin.on('data', (chunk: string) => {
      for (const event of decode(chunk)) handler(event)
    })
  }

  onResize(handler: () => void): void {
    process.stdout.on('resize', handler)
  }

  private hookRestore(): void {
    if (this.restoreHooked) return
    this.restoreHooked = true

    const restore = (): void => {
      this.leave()
    }
    process.on('exit', restore)
    for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
      process.on(signal, () => {
        restore()
        process.exit(signal === 'SIGINT' ? 130 : 143)
      })
    }
    process.on('uncaughtException', (error: unknown) => {
      restore()
      process.stderr.write(`mdr: ${error instanceof Error ? error.message : String(error)}\n`)
      process.exit(1)
    })
  }
}
