export type GraphicsProtocol = 'iterm' | 'kitty' | 'none'

/** Batas ukuran chunk base64 pada protokol Kitty. */
const KITTY_CHUNK = 4096

/**
 * Menebak protokol grafis dari environment. Deteksi berbasis environment memang
 * kasar, tapi query escape sequence butuh membaca balasan terminal — kompleksitas
 * yang tidak sebanding untuk fitur pelengkap seperti ini.
 */
export function detectProtocol(env: Record<string, string | undefined>): GraphicsProtocol {
  const program = (env.TERM_PROGRAM ?? '').toLowerCase()
  const term = (env.TERM ?? '').toLowerCase()

  if (term.includes('kitty') || env.KITTY_WINDOW_ID !== undefined) return 'kitty'
  if (program === 'ghostty' || env.GHOSTTY_RESOURCES_DIR !== undefined) return 'kitty'
  if (program === 'iterm.app' || program === 'wezterm') return 'iterm'
  if (env.WEZTERM_PANE !== undefined || env.WEZTERM_EXECUTABLE !== undefined) return 'iterm'
  return 'none'
}

/**
 * Membungkus data gambar menjadi escape sequence sesuai protokol terminal.
 * Mengembalikan null bila terminalnya tidak mendukung grafis, sehingga pemanggil
 * tetap memakai placeholder teks.
 */
export function encodeImage(
  data: Buffer,
  protocol: GraphicsProtocol,
  opts: { maxRows: number },
): string | null {
  const base64 = data.toString('base64')
  const rows = Math.max(1, Math.floor(opts.maxRows))

  if (protocol === 'iterm') {
    return `\x1b]1337;File=inline=1;height=${rows};preserveAspectRatio=1:${base64}\x07`
  }

  if (protocol === 'kitty') {
    const chunks: string[] = []
    for (let i = 0; i < base64.length; i += KITTY_CHUNK) {
      chunks.push(base64.slice(i, i + KITTY_CHUNK))
    }
    if (chunks.length === 0) return null

    return chunks
      .map((chunk, index) => {
        const more = index === chunks.length - 1 ? 0 : 1
        const header =
          index === 0 ? `a=T,f=100,r=${rows},m=${more}` : `m=${more}`
        return `\x1b_G${header};${chunk}\x1b\\`
      })
      .join('')
  }

  return null
}
