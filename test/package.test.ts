import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

interface PackageJson {
  name?: string
  version?: string
  description?: string
  license?: string
  type?: string
  repository?: { type?: string; url?: string }
  homepage?: string
  bugs?: { url?: string }
  scripts?: Record<string, string>
  publishConfig?: { access?: string; provenance?: boolean }
  bin?: Record<string, string>
  files?: string[]
  engines?: Record<string, string>
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
}

const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as PackageJson

function sourceFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) out.push(...sourceFiles(full))
    else if (full.endsWith('.ts')) out.push(full)
  }
  return out
}

const allSource = sourceFiles('src')
  .map((file) => readFileSync(file, 'utf8'))
  .join('\n')

describe('kontrak paket', () => {
  it('mengisi semua metadata yang dibutuhkan npm', () => {
    expect(pkg.name).toBe('mdpager')
    expect(pkg.version).toMatch(/^\d+\.\d+\.\d+$/)
    expect(pkg.description?.length).toBeGreaterThan(10)
    expect(pkg.license).toBe('MIT')
  })

  it('memakai ESM', () => {
    expect(pkg.type).toBe('module')
  })

  it('menjalankan typecheck, test, dan build sebelum publish', () => {
    // Tanpa ini, `npm publish` bisa mengirim dist/ yang basi atau kode yang
    // test-nya gagal — dan versi npm tidak bisa ditarik kembali.
    const hook = pkg.scripts?.prepublishOnly ?? ''
    expect(hook).toContain('typecheck')
    expect(hook).toContain('test')
    expect(hook).toContain('build')
  })

  it('dipublikasikan sebagai paket publik', () => {
    expect(pkg.publishConfig?.access).toBe('public')
  })

  it('menunjuk ke repository, homepage, dan issue tracker', () => {
    expect(pkg.repository?.url).toContain('github.com/ak4bento/mdpager')
    expect(pkg.homepage).toContain('github.com/ak4bento/mdpager')
    expect(pkg.bugs?.url).toContain('/issues')
  })

  it('mendaftarkan command mdr', () => {
    expect(pkg.bin?.mdr).toBeDefined()
  })

  it('bin menunjuk ke path yang ikut dipublikasikan', () => {
    const target = pkg.bin!.mdr!
    const included = pkg.files ?? []
    expect(included.some((entry) => target.startsWith(entry.replace(/\/$/, '')))).toBe(true)
  })

  it('tidak menyertakan src atau test dalam paket', () => {
    for (const entry of pkg.files ?? []) {
      expect(entry).not.toMatch(/^(src|test)/)
    }
  })

  it('menetapkan versi Node minimum', () => {
    expect(pkg.engines?.node).toBe('>=20')
  })

  it('setiap dependency runtime benar-benar diimpor dari src', () => {
    const unused: string[] = []
    for (const name of Object.keys(pkg.dependencies ?? {})) {
      const imported =
        allSource.includes(`from '${name}'`) || allSource.includes(`import('${name}')`)
      if (!imported) unused.push(name)
    }
    expect(unused).toEqual([])
  })

  it('tidak ada devDependency yang diimpor dari src', () => {
    const leaked: string[] = []
    for (const name of Object.keys(pkg.devDependencies ?? {})) {
      if (name.startsWith('@types/')) continue
      if (allSource.includes(`from '${name}'`)) leaked.push(name)
    }
    expect(leaked).toEqual([])
  })

  it('daftar dependency runtime tetap sesuai yang dirancang', () => {
    expect(Object.keys(pkg.dependencies ?? {}).sort()).toEqual([
      'chokidar',
      'remark-gfm',
      'remark-parse',
      'shiki',
      'unified',
    ])
  })
})

describe('README', () => {
  const readme = readFileSync('README.md', 'utf8')

  it('menyebut cara instalasi dengan nama paket yang benar', () => {
    expect(readme).toContain('npm install -g mdpager')
  })

  it('menyebut command mdr', () => {
    expect(readme).toContain('mdr ')
  })

  it('mendokumentasikan semua flag CLI', () => {
    for (const flag of [
      '--plain',
      '--width',
      '--theme',
      '--images',
      '--mermaid',
      '--watch',
      '--no-color',
    ]) {
      expect(readme, `mencari ${flag}`).toContain(flag)
    }
  })

  it('memperingatkan bahwa mermaid remote mengirim data ke pihak ketiga', () => {
    expect(readme).toContain('mermaid.ink')
    expect(readme.toLowerCase()).toContain('third-party')
  })

  it('menyebut terminal mana yang mendukung gambar', () => {
    for (const terminal of ['iTerm2', 'Kitty', 'WezTerm', 'Ghostty']) {
      expect(readme, `mencari ${terminal}`).toContain(terminal)
    }
  })
})
