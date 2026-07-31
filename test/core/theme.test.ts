import { describe, expect, it } from 'vitest'
import { THEMES, resolveTheme } from '../../src/core/theme.js'

describe('resolveTheme', () => {
  it('mengembalikan tema dark sebagai default', () => {
    expect(resolveTheme().name).toBe('dark')
  })

  it('mengembalikan tema yang diminta', () => {
    expect(resolveTheme('light').name).toBe('light')
  })

  it('mengabaikan nama tema tak dikenal dan kembali ke default', () => {
    expect(resolveTheme('nope').name).toBe('dark')
  })

  it('setiap tema mendefinisikan style untuk keenam level heading', () => {
    for (const theme of Object.values(THEMES)) {
      expect(theme.heading).toHaveLength(6)
      for (const style of theme.heading) expect(style.fg).toMatch(/^#[0-9a-f]{6}$/i)
    }
  })

  it('setiap tema menyebut shiki theme yang dipakai', () => {
    for (const theme of Object.values(THEMES)) {
      expect(theme.shikiTheme.length).toBeGreaterThan(0)
    }
  })

  it('setiap tema mengisi seluruh peran style', () => {
    const roles = [
      'text',
      'dim',
      'headingRule',
      'link',
      'code',
      'codeBorder',
      'quote',
      'quoteBar',
      'bullet',
      'tableBorder',
      'tableHeader',
      'rule',
      'match',
      'matchCurrent',
      'statusBar',
      'statusKey',
      'statusError',
      'tocSelected',
      'linkFocused',
    ] as const
    for (const theme of Object.values(THEMES)) {
      for (const role of roles) {
        expect(theme[role], `${theme.name}.${role}`).toBeDefined()
      }
    }
  })

  it('menandai tema light sebagai bukan dark', () => {
    expect(resolveTheme('light').dark).toBe(false)
    expect(resolveTheme('dark').dark).toBe(true)
  })
})
