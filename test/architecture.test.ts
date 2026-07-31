import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

function filesUnder(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) out.push(...filesUnder(full))
    else if (full.endsWith('.ts')) out.push(full)
  }
  return out
}

const FORBIDDEN = [
  /from ['"]node:fs['"]/,
  /from ['"]node:child_process['"]/,
  /from ['"]\.\.?\/.*shell\//,
  /process\.stdout/,
  /process\.stdin/,
  /\bfetch\(/,
]

describe('batas lapisan', () => {
  it('core/ dan view/ tidak menyentuh terminal, fs, jaringan, atau shell/', () => {
    const offenders: string[] = []
    for (const dir of ['src/core', 'src/view']) {
      let files: string[]
      try {
        files = filesUnder(dir)
      } catch {
        continue // direktori belum ada pada task-task awal
      }
      for (const file of files) {
        const source = readFileSync(file, 'utf8')
        for (const pattern of FORBIDDEN) {
          if (pattern.test(source)) offenders.push(`${file} cocok dengan ${pattern}`)
        }
      }
    }
    expect(offenders).toEqual([])
  })
})
