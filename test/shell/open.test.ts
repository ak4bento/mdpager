import { describe, expect, it } from 'vitest'
import { openExternal, OpenError } from '../../src/shell/open.js'

describe('openExternal', () => {
  it('menolak URL yang tidak valid', async () => {
    await expect(openExternal('bukan url')).rejects.toThrow(OpenError)
  })

  it('menolak skema selain http dan https', async () => {
    await expect(openExternal('file:///etc/passwd')).rejects.toThrow(/Refusing to open/)
    await expect(openExternal('javascript:alert(1)')).rejects.toThrow(/Refusing to open/)
  })

  it('menolak URL yang menyelipkan perintah shell', async () => {
    // URL divalidasi dan dijalankan tanpa shell, jadi ini gagal sebagai URL,
    // bukan dieksekusi.
    await expect(openExternal('http://a.com; rm -rf /')).rejects.toThrow()
  })
})
