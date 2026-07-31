import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  clearMermaidCache,
  encodeMermaidUrl,
  fetchMermaidPng,
  MermaidError,
} from '../../src/shell/mermaid.js'

afterEach(() => {
  vi.restoreAllMocks()
  clearMermaidCache()
})

describe('encodeMermaidUrl', () => {
  it('menghasilkan URL mermaid.ink', () => {
    expect(encodeMermaidUrl('graph TD')).toMatch(/^https:\/\/mermaid\.ink\/img\//)
  })

  it('memakai base64url tanpa karakter yang tidak aman di URL', () => {
    const url = encodeMermaidUrl('graph TD\n  A-->B{x?}\n  ~~~???')
    const encoded = url.slice('https://mermaid.ink/img/'.length).split('?')[0]!
    expect(encoded).not.toMatch(/[+/=]/)
  })

  it('sumber identik menghasilkan URL identik', () => {
    expect(encodeMermaidUrl('graph TD')).toBe(encodeMermaidUrl('graph TD'))
  })

  it('sumber berbeda menghasilkan URL berbeda', () => {
    expect(encodeMermaidUrl('graph TD')).not.toBe(encodeMermaidUrl('graph LR'))
  })

  it('meminta format png', () => {
    expect(encodeMermaidUrl('graph TD')).toContain('type=png')
  })
})

describe('fetchMermaidPng', () => {
  it('mengembalikan Buffer pada respons sukses', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(new Uint8Array([1, 2, 3]), { status: 200 })),
    )
    const buffer = await fetchMermaidPng('graph TD', 5000)
    expect(buffer).toBeInstanceOf(Buffer)
    expect([...buffer]).toEqual([1, 2, 3])
  })

  it('menyimpan hasil di cache sehingga tidak fetch dua kali', async () => {
    const spy = vi.fn(async () => new Response(new Uint8Array([1]), { status: 200 }))
    vi.stubGlobal('fetch', spy)
    await fetchMermaidPng('graph TD', 5000)
    await fetchMermaidPng('graph TD', 5000)
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('respons non-2xx melempar MermaidError dengan status', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('nope', { status: 400, statusText: 'Bad Request' })),
    )
    await expect(fetchMermaidPng('rusak', 5000)).rejects.toThrow(MermaidError)
    await expect(fetchMermaidPng('rusak', 5000)).rejects.toThrow(/400/)
  })

  it('timeout melempar MermaidError yang menyebut timeout', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        const error = new Error('timed out')
        error.name = 'TimeoutError'
        throw error
      }),
    )
    await expect(fetchMermaidPng('graph TD', 50)).rejects.toThrow(/timed out/)
  })

  it('kegagalan jaringan melempar MermaidError, bukan error mentah', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('ENOTFOUND')
      }),
    )
    await expect(fetchMermaidPng('graph TD', 5000)).rejects.toThrow(MermaidError)
  })
})
