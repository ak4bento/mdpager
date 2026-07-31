import { execFile } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { describe, expect, it } from 'vitest'
import { stringWidth } from '../src/core/measure.js'

const exec = promisify(execFile)

interface CliResult {
  code: number
  stdout: string
  stderr: string
}

async function runCli(args: string[], cwd = process.cwd()): Promise<CliResult> {
  try {
    const { stdout, stderr } = await exec('npx', ['tsx', 'src/cli.ts', ...args], {
      cwd: process.cwd(),
      env: { ...process.env, NO_COLOR: '1', MDR_TEST_CWD: cwd },
    })
    return { code: 0, stdout, stderr }
  } catch (error) {
    const e = error as { code?: number; stdout?: string; stderr?: string }
    return { code: e.code ?? 1, stdout: e.stdout ?? '', stderr: e.stderr ?? '' }
  }
}

const FIXTURE = 'test/fixtures/kitchen-sink.md'

describe('cli', () => {
  it('--version mencetak versi dan keluar 0', async () => {
    const result = await runCli(['--version'])
    expect(result.code).toBe(0)
    expect(result.stdout.trim()).toMatch(/^\d+\.\d+\.\d+$/)
  }, 60_000)

  it('--help memuat semua nama flag dan keluar 0', async () => {
    const result = await runCli(['--help'])
    expect(result.code).toBe(0)
    for (const flag of [
      '--plain',
      '--width',
      '--theme',
      '--images',
      '--mermaid',
      '--watch',
      '--no-color',
      '--help',
      '--version',
    ]) {
      expect(result.stdout, `mencari ${flag}`).toContain(flag)
    }
  }, 60_000)

  it('--help menyebut bahwa mermaid remote mengirim data ke pihak ketiga', async () => {
    const result = await runCli(['--help'])
    expect(result.stdout).toContain('third-party')
  }, 60_000)

  it('merender file ke stdout dan keluar 0', async () => {
    const result = await runCli([FIXTURE])
    expect(result.code).toBe(0)
    expect(result.stdout).toContain('Kitchen Sink')
    expect(result.stdout).toContain('┌')
  }, 60_000)

  it('output ter-pipe tidak memuat escape ANSI', async () => {
    const result = await runCli([FIXTURE])
    expect(result.stdout).not.toContain('\x1b')
  }, 60_000)

  it('--width membatasi lebar setiap baris', async () => {
    const result = await runCli([FIXTURE, '--width', '30'])
    for (const line of result.stdout.split('\n')) {
      expect(stringWidth(line), line).toBeLessThanOrEqual(30)
    }
  }, 60_000)

  it('file tidak ada keluar 1 dengan pesan ramah tanpa stack trace', async () => {
    const result = await runCli(['tidak-ada-file.md'])
    expect(result.code).toBe(1)
    expect(result.stderr).toContain('File not found')
    expect(result.stderr).not.toContain('at ')
  }, 60_000)

  it('file biner keluar 1', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'mdr-cli-'))
    const path = join(dir, 'a.bin')
    writeFileSync(path, Buffer.from([0x89, 0x50, 0x00, 0x4e]))
    const result = await runCli([path])
    expect(result.code).toBe(1)
    expect(result.stderr).toContain('Not a text file')
  }, 60_000)

  it('flag tak dikenal keluar 2 dan menyebut --help', async () => {
    const result = await runCli(['--nope'])
    expect(result.code).toBe(2)
    expect(result.stderr).toContain('Unknown option')
    expect(result.stderr).toContain('--help')
  }, 60_000)

  it('nilai enum salah keluar 2', async () => {
    const result = await runCli([FIXTURE, '--mermaid', 'lokal'])
    expect(result.code).toBe(2)
  }, 60_000)

  it('--theme light menghasilkan output yang tetap valid', async () => {
    const result = await runCli([FIXTURE, '--theme', 'light'])
    expect(result.code).toBe(0)
    expect(result.stdout).toContain('Kitchen Sink')
  }, 60_000)
})
