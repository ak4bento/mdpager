export interface KeyEvent {
  name: string
  char?: string
  ctrl?: boolean
}

/** Mengaktifkan pelaporan mouse dalam mode SGR agar wheel bisa dibaca. */
export const MOUSE_ON = '\x1b[?1000;1006h'
export const MOUSE_OFF = '\x1b[?1000;1006l'

const CSI_FINAL: Record<string, string> = {
  A: 'up',
  B: 'down',
  C: 'right',
  D: 'left',
  H: 'home',
  F: 'end',
  Z: 'shift-tab',
}

const CSI_NUMBERED: Record<string, string> = {
  '1': 'home',
  '4': 'end',
  '5': 'pageup',
  '6': 'pagedown',
  '7': 'home',
  '8': 'end',
}

/** Pola mouse SGR: `ESC [ < button ; col ; row (M|m)`. */
const MOUSE = /^\x1b\[<(\d+);\d+;\d+[Mm]/
/** Pola CSI umum: parameter opsional lalu satu karakter final. */
const CSI = /^\x1b\[([0-9;]*)([A-Za-z~])/

/**
 * Mengubah satu chunk dari stdin menjadi deretan event bernama.
 *
 * Sequence yang tidak dikenali dibuang seluruhnya, bukan dilaporkan sebagai
 * karakter — kalau tidak, tombol asing akan tampak seperti pengguna menekan
 * `[`, `2`, `~` satu per satu.
 */
export function decode(chunk: string): KeyEvent[] {
  const events: KeyEvent[] = []
  let rest = chunk

  while (rest.length > 0) {
    if (rest.startsWith('\x1b')) {
      const mouse = MOUSE.exec(rest)
      if (mouse !== null) {
        const button = Number(mouse[1])
        if (button === 64) events.push({ name: 'wheelup' })
        else if (button === 65) events.push({ name: 'wheeldown' })
        rest = rest.slice(mouse[0].length)
        continue
      }

      const csi = CSI.exec(rest)
      if (csi !== null) {
        const params = csi[1]!
        const final = csi[2]!
        const name =
          final === '~' ? CSI_NUMBERED[params.split(';')[0] ?? ''] : CSI_FINAL[final]
        if (name !== undefined) events.push({ name })
        rest = rest.slice(csi[0].length)
        continue
      }

      // ESC yang berdiri sendiri, atau sequence yang tidak dikenali sama sekali.
      events.push({ name: 'escape' })
      rest = rest.slice(1)
      continue
    }

    const code = rest.codePointAt(0)!
    const char = String.fromCodePoint(code)

    if (code === 0x0d || code === 0x0a) events.push({ name: 'enter' })
    else if (code === 0x09) events.push({ name: 'tab' })
    else if (code === 0x7f || code === 0x08) events.push({ name: 'backspace' })
    else if (code < 0x20) events.push({ name: `ctrl-${String.fromCharCode(code + 96)}`, ctrl: true })
    else events.push({ name: 'char', char })

    rest = rest.slice(char.length)
  }

  return events
}
