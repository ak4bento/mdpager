import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { watchFile } from '../../src/shell/watcher.js'

const sleep = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms))

function tempFile(content: string): string {
  const dir = mkdtempSync(join(tmpdir(), 'mdr-watch-'))
  const path = join(dir, 'doc.md')
  writeFileSync(path, content)
  return path
}

describe('watchFile', () => {
  it('memanggil onChange saat file diubah', async () => {
    const path = tempFile('# satu')
    let calls = 0
    const stop = watchFile(path, () => {
      calls++
    })

    await sleep(300)
    writeFileSync(path, '# dua')
    await sleep(600)
    stop()

    expect(calls).toBeGreaterThanOrEqual(1)
  }, 15_000)

  it('menggabungkan beberapa perubahan cepat menjadi satu panggilan', async () => {
    const path = tempFile('# satu')
    let calls = 0
    const stop = watchFile(path, () => {
      calls++
    })

    await sleep(300)
    for (let i = 0; i < 5; i++) {
      writeFileSync(path, `# versi ${i}`)
      await sleep(10)
    }
    await sleep(600)
    stop()

    expect(calls).toBe(1)
  }, 15_000)

  it('tidak memanggil onChange setelah dihentikan', async () => {
    const path = tempFile('# satu')
    let calls = 0
    const stop = watchFile(path, () => {
      calls++
    })

    await sleep(300)
    stop()
    writeFileSync(path, '# dua')
    await sleep(600)

    expect(calls).toBe(0)
  }, 15_000)

  it('tidak memanggil onChange bila file tidak berubah', async () => {
    const path = tempFile('# satu')
    let calls = 0
    const stop = watchFile(path, () => {
      calls++
    })

    await sleep(600)
    stop()

    expect(calls).toBe(0)
  }, 15_000)
})
