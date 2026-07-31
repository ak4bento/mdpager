const ENDPOINT = 'https://mermaid.ink/img/'

/** Cache per sesi supaya diagram yang sama tidak diminta dua kali. */
const cache = new Map<string, Buffer>()

export class MermaidError extends Error {}

/**
 * Menyusun URL mermaid.ink dari sumber diagram. Encoding base64url dipakai
 * karena `+`, `/`, dan `=` tidak aman di dalam path URL.
 */
export function encodeMermaidUrl(source: string): string {
  return `${ENDPOINT}${Buffer.from(source, 'utf8').toString('base64url')}?type=png`
}

/**
 * Mengambil PNG diagram dari mermaid.ink.
 *
 * Ini mengirim isi diagram ke layanan pihak ketiga, jadi pemanggil wajib
 * memastikan pengguna sudah mengaktifkannya secara eksplisit.
 */
export async function fetchMermaidPng(source: string, timeoutMs: number): Promise<Buffer> {
  const cached = cache.get(source)
  if (cached !== undefined) return cached

  let response: Response
  try {
    response = await fetch(encodeMermaidUrl(source), {
      signal: AbortSignal.timeout(timeoutMs),
    })
  } catch (error) {
    const name = (error as { name?: string }).name
    if (name === 'TimeoutError' || name === 'AbortError') {
      throw new MermaidError(`mermaid.ink timed out after ${timeoutMs}ms`)
    }
    throw new MermaidError(`Cannot reach mermaid.ink: ${(error as Error).message}`)
  }

  if (!response.ok) {
    throw new MermaidError(`mermaid.ink returned ${response.status} ${response.statusText}`)
  }

  const buffer = Buffer.from(await response.arrayBuffer())
  cache.set(source, buffer)
  return buffer
}

/** Hanya untuk test: mengosongkan cache diagram. */
export function clearMermaidCache(): void {
  cache.clear()
}
