import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const exec = promisify(execFile)

export class OpenError extends Error {}

/**
 * Membuka URL di browser sistem.
 *
 * URL divalidasi lebih dulu dan dijalankan sebagai argumen terpisah tanpa shell,
 * sehingga isi dokumen tidak bisa menjadi injeksi perintah.
 */
export async function openExternal(url: string): Promise<void> {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    throw new OpenError(`Not a valid URL: ${url}`)
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new OpenError(`Refusing to open ${parsed.protocol} URL`)
  }

  const [command, args] =
    process.platform === 'darwin'
      ? ['open', [parsed.href]]
      : process.platform === 'win32'
        ? ['cmd', ['/c', 'start', '', parsed.href]]
        : ['xdg-open', [parsed.href]]

  try {
    await exec(command, args as string[])
  } catch (error) {
    throw new OpenError(`Cannot open browser: ${(error as Error).message}`)
  }
}
