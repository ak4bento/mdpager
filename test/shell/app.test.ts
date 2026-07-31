import { describe, expect, it } from 'vitest'
import { parse } from '../../src/core/parse.js'
import { render } from '../../src/core/render/index.js'
import { resolveTheme } from '../../src/core/theme.js'
import type { Doc } from '../../src/core/types.js'
import {
  createState,
  reduce,
  resize,
  setDoc,
  setStatus,
  type AppState,
  type Effect,
} from '../../src/shell/app.js'
import { decode } from '../../src/shell/keys.js'

const theme = resolveTheme('dark')

function makeDoc(src: string): Doc {
  return render(parse(src), { width: 40, theme, path: 'doc.md' })
}

function run(state: AppState, keys: string): { state: AppState; effects: Effect[] } {
  let current = state
  const effects: Effect[] = []
  for (const event of decode(keys)) {
    const result = reduce(current, event)
    current = result.state
    effects.push(...result.effects)
  }
  return { state: current, effects }
}

const LONG = Array.from({ length: 100 }, (_, i) => `baris ${i}`).join('\n\n')

describe('mode NORMAL: scroll', () => {
  it('j dan k menggeser satu baris', () => {
    const s0 = createState(makeDoc(LONG), 40, 10)
    expect(run(s0, 'jjj').state.top).toBe(3)
    expect(run(s0, 'jjjk').state.top).toBe(2)
  })

  it('panah bawah dan atas sama dengan j dan k', () => {
    const s0 = createState(makeDoc(LONG), 40, 10)
    expect(run(s0, '\x1b[B\x1b[B').state.top).toBe(2)
    expect(run(s0, '\x1b[B\x1b[B\x1b[A').state.top).toBe(1)
  })

  it('tidak bisa scroll di atas baris pertama', () => {
    expect(run(createState(makeDoc(LONG), 40, 10), 'kkk').state.top).toBe(0)
  })

  it('G melompat ke akhir dokumen', () => {
    const doc = makeDoc(LONG)
    expect(run(createState(doc, 40, 10), 'G').state.top).toBe(doc.lines.length - 10)
  })

  it('g melompat ke awal', () => {
    expect(run(createState(makeDoc(LONG), 40, 10), 'Gg').state.top).toBe(0)
  })

  it('space menggeser satu halaman', () => {
    expect(run(createState(makeDoc(LONG), 40, 10), ' ').state.top).toBe(10)
  })

  it('b menggeser satu halaman ke atas', () => {
    const s = run(createState(makeDoc(LONG), 40, 10), '  ').state
    expect(run(s, 'b').state.top).toBe(10)
  })

  it('ctrl-d menggeser setengah halaman', () => {
    expect(run(createState(makeDoc(LONG), 40, 10), '\x04').state.top).toBe(5)
  })

  it('mouse wheel menggeser', () => {
    const s0 = createState(makeDoc(LONG), 40, 10)
    expect(run(s0, '\x1b[<65;1;1M').state.top).toBeGreaterThan(0)
    expect(run(s0, '\x1b[<64;1;1M').state.top).toBe(0)
  })

  it('dokumen lebih pendek dari layar tidak bisa di-scroll', () => {
    expect(run(createState(makeDoc('satu baris'), 40, 50), 'jjjG').state.top).toBe(0)
  })
})

describe('mode NORMAL: perintah', () => {
  it('q menghasilkan effect quit', () => {
    expect(run(createState(makeDoc(LONG), 40, 10), 'q').effects).toEqual([{ type: 'quit' }])
  })

  it('ctrl-c menghasilkan effect quit', () => {
    expect(run(createState(makeDoc(LONG), 40, 10), '\x03').effects).toEqual([{ type: 'quit' }])
  })

  it('r menghasilkan effect reload', () => {
    expect(run(createState(makeDoc(LONG), 40, 10), 'r').effects).toEqual([{ type: 'reload' }])
  })

  it('R menoggle watch dan mengabarkan lewat effect', () => {
    const result = run(createState(makeDoc(LONG), 40, 10), 'R')
    expect(result.state.watching).toBe(true)
    expect(result.effects).toEqual([{ type: 'setWatch', enabled: true }])
    expect(run(result.state, 'R').state.watching).toBe(false)
  })

  it('? membuka help dan tombol apa pun menutupnya', () => {
    const opened = run(createState(makeDoc(LONG), 40, 10), '?').state
    expect(opened.mode).toBe('HELP')
    expect(run(opened, '\x1b').state.mode).toBe('NORMAL')
    expect(run(opened, 'x').state.mode).toBe('NORMAL')
  })

  it('help tidak mengubah posisi scroll', () => {
    const s = run(createState(makeDoc(LONG), 40, 10), 'jjj?').state
    expect(run(s, 'q').state.top).toBe(3)
  })

  it('tombol tak dikenal tidak menghasilkan effect maupun perubahan posisi', () => {
    const s0 = createState(makeDoc(LONG), 40, 10)
    const result = run(s0, 'X')
    expect(result.effects).toEqual([])
    expect(result.state.top).toBe(0)
  })
})

describe('mode SEARCH', () => {
  const doc = makeDoc('alpha\n\nbeta\n\nalpha lagi\n\ngamma')

  it('/ masuk mode SEARCH dan mengumpulkan karakter', () => {
    const s = run(createState(doc, 40, 10), '/alp').state
    expect(s.mode).toBe('SEARCH')
    expect(s.pendingQuery).toBe('alp')
  })

  it('backspace menghapus karakter terakhir', () => {
    expect(run(createState(doc, 40, 10), '/alp\x7f').state.pendingQuery).toBe('al')
  })

  it('backspace pada query kosong tidak error', () => {
    expect(run(createState(doc, 40, 10), '/\x7f\x7f').state.pendingQuery).toBe('')
  })

  it('escape membatalkan pencarian tanpa mengubah query aktif', () => {
    const s = run(createState(doc, 40, 10), '/alp\x1b').state
    expect(s.mode).toBe('NORMAL')
    expect(s.query).toBe('')
    expect(s.matches).toEqual([])
  })

  it('enter menjalankan pencarian dan menemukan semua match', () => {
    const s = run(createState(doc, 40, 10), '/alpha\r').state
    expect(s.mode).toBe('NORMAL')
    expect(s.query).toBe('alpha')
    expect(s.matches).toHaveLength(2)
  })

  it('enter melompat ke match pertama', () => {
    expect(run(createState(doc, 40, 3), '/gamma\r').state.top).toBeGreaterThan(0)
  })

  it('n dan N berpindah antar match dengan wrap-around', () => {
    const s = run(createState(doc, 40, 10), '/alpha\r').state
    expect(run(s, 'n').state.matchIndex).toBe(1)
    expect(run(s, 'nn').state.matchIndex).toBe(0)
    expect(run(s, 'N').state.matchIndex).toBe(1)
  })

  it('pencarian tanpa hasil memberi status error', () => {
    const s = run(createState(doc, 40, 10), '/zzz\r').state
    expect(s.matches).toEqual([])
    expect(s.status?.kind).toBe('error')
  })

  it('enter dengan query kosong keluar dari mode tanpa error', () => {
    const s = run(createState(doc, 40, 10), '/\r').state
    expect(s.mode).toBe('NORMAL')
    expect(s.matches).toEqual([])
  })

  it('n tanpa query aktif memberi status, bukan crash', () => {
    const s = run(createState(doc, 40, 10), 'n').state
    expect(s.status?.kind).toBe('error')
  })

  it('query baru menggantikan hasil sebelumnya', () => {
    let s = run(createState(doc, 40, 10), '/alpha\r').state
    s = run(s, '/gamma\r').state
    expect(s.query).toBe('gamma')
    expect(s.matches).toHaveLength(1)
  })

  it('karakter khusus di query tidak dianggap regex', () => {
    const s = run(createState(makeDoc('harga (12) rupiah'), 40, 10), '/(12)\r').state
    expect(s.matches).toHaveLength(1)
  })
})

describe('mode TOC', () => {
  const doc = makeDoc('# Satu\n\nisi\n\n## Dua\n\nisi\n\n## Tiga\n\nisi')

  it('t membuka TOC', () => {
    expect(run(createState(doc, 40, 10), 't').state.mode).toBe('TOC')
  })

  it('panah bawah memindah pilihan dan berhenti di ujung', () => {
    const s = run(createState(doc, 40, 10), 't').state
    expect(run(s, '\x1b[B').state.tocIndex).toBe(1)
    expect(run(s, '\x1b[B\x1b[B\x1b[B\x1b[B').state.tocIndex).toBe(2)
  })

  it('panah atas berhenti di indeks 0', () => {
    const s = run(createState(doc, 40, 10), 't').state
    expect(run(s, '\x1b[A\x1b[A').state.tocIndex).toBe(0)
  })

  it('j dan k juga bekerja di TOC', () => {
    const s = run(createState(doc, 40, 10), 't').state
    expect(run(s, 'jj').state.tocIndex).toBe(2)
    expect(run(s, 'jjk').state.tocIndex).toBe(1)
  })

  it('enter melompat ke heading terpilih dan menutup TOC', () => {
    const opened = run(createState(doc, 40, 5), 't').state
    const jumped = run(opened, '\x1b[B\x1b[B\r').state
    expect(jumped.mode).toBe('NORMAL')
    expect(jumped.top).toBeGreaterThan(0)
  })

  it('escape menutup TOC tanpa mengubah posisi', () => {
    const s0 = createState(doc, 40, 10)
    const closed = run(s0, 't\x1b').state
    expect(closed.mode).toBe('NORMAL')
    expect(closed.top).toBe(s0.top)
  })

  it('q menutup TOC, bukan keluar dari program', () => {
    const result = run(createState(doc, 40, 10), 'tq')
    expect(result.state.mode).toBe('NORMAL')
    expect(result.effects).toEqual([])
  })

  it('TOC pada dokumen tanpa heading memberi status, tidak masuk mode', () => {
    const s = run(createState(makeDoc('cuma teks'), 40, 10), 't').state
    expect(s.mode).toBe('NORMAL')
    expect(s.status?.kind).toBe('error')
  })

  it('membuka TOC memilih heading terdekat dengan posisi baca', () => {
    const s = run(createState(doc, 40, 5), 'Gt').state
    expect(s.tocIndex).toBeGreaterThan(0)
  })
})

describe('navigasi link', () => {
  const doc = makeDoc('[satu](./a.md) dan [dua](http://b.com) dan [tiga](./c.md)')

  it('tab memindah fokus antar link', () => {
    const s0 = createState(doc, 40, 10)
    expect(run(s0, '\t').state.linkIndex).toBe(0)
    expect(run(s0, '\t\t').state.linkIndex).toBe(1)
  })

  it('shift-tab memindah fokus ke belakang dengan wrap-around', () => {
    const s = run(createState(doc, 40, 10), '\t').state
    expect(run(s, '\x1b[Z').state.linkIndex).toBe(2)
  })

  it('tab dari link terakhir kembali ke link pertama', () => {
    const s = run(createState(doc, 40, 10), '\t\t\t').state
    expect(run(s, '\t').state.linkIndex).toBe(0)
  })

  it('enter pada link md menghasilkan effect openFile', () => {
    const s = run(createState(doc, 40, 10), '\t').state
    expect(run(s, '\r').effects).toEqual([{ type: 'openFile', path: './a.md' }])
  })

  it('enter pada link http menghasilkan effect openUrl', () => {
    const s = run(createState(doc, 40, 10), '\t\t').state
    expect(run(s, '\r').effects).toEqual([{ type: 'openUrl', url: 'http://b.com' }])
  })

  it('enter tanpa link terfokus tidak menghasilkan effect', () => {
    expect(run(createState(doc, 40, 10), '\r').effects).toEqual([])
  })

  it('escape membuang fokus link', () => {
    const s = run(createState(doc, 40, 10), '\t\x1b').state
    expect(s.linkIndex).toBe(-1)
  })

  it('dokumen tanpa link: tab memberi status, tidak crash', () => {
    const s = run(createState(makeDoc('tanpa link'), 40, 10), '\t').state
    expect(s.linkIndex).toBe(-1)
    expect(s.status?.kind).toBe('error')
  })

  it('fokus link menggeser viewport agar link terlihat', () => {
    const long = `${'baris\n\n'.repeat(60)}[jauh](./x.md)`
    const s = run(createState(makeDoc(long), 40, 5), '\t').state
    expect(s.top).toBeGreaterThan(0)
  })

  it('link relatif tanpa ekstensi md dianggap file', () => {
    const s = run(createState(makeDoc('[x](./docs/guide)'), 40, 10), '\t').state
    expect(run(s, '\r').effects).toEqual([{ type: 'openFile', path: './docs/guide' }])
  })

  it('link mailto tidak menghasilkan effect apa pun', () => {
    const s = run(createState(makeDoc('[x](mailto:a@b.c)'), 40, 10), '\t').state
    const result = run(s, '\r')
    expect(result.effects).toEqual([])
    expect(result.state.status?.kind).toBe('error')
  })

  it('anchor dalam dokumen melompat ke heading yang cocok', () => {
    const s = run(createState(makeDoc('# Bagian Dua\n\n[ke sana](#bagian-dua)'), 40, 5), '\t').state
    const result = run(s, '\r')
    expect(result.effects).toEqual([])
    expect(result.state.mode).toBe('NORMAL')
  })
})

describe('mermaid', () => {
  it('m pada dokumen dengan blok mermaid menghasilkan effect renderMermaid', () => {
    const doc = makeDoc('```mermaid\ngraph TD\n  A-->B\n```')
    const result = run(createState(doc, 40, 20), 'm')
    expect(result.effects[0]).toMatchObject({ type: 'renderMermaid' })
  })

  it('effect membawa sumber diagram', () => {
    const doc = makeDoc('```mermaid\ngraph TD\n```')
    const effect = run(createState(doc, 40, 20), 'm').effects[0]!
    expect(effect).toHaveProperty('source')
    if ('source' in effect) expect(effect.source).toContain('graph TD')
  })

  it('m tanpa blok mermaid memberi status error', () => {
    const s = run(createState(makeDoc('tanpa diagram'), 40, 10), 'm').state
    expect(s.status?.kind).toBe('error')
  })
})

describe('history', () => {
  const doc = makeDoc('[satu](./a.md)')

  it('H dan L menghasilkan effect navigasi riwayat', () => {
    expect(run(createState(doc, 40, 10), 'H').effects).toEqual([{ type: 'historyBack' }])
    expect(run(createState(doc, 40, 10), 'L').effects).toEqual([{ type: 'historyForward' }])
  })
})

describe('setDoc, resize, setStatus', () => {
  it('setDoc mempertahankan top bila diminta dan meng-clamp bila dokumen memendek', () => {
    const s = run(createState(makeDoc(LONG), 40, 10), 'G').state
    const shorter = setDoc(s, makeDoc('cuma satu baris'), { preserveTop: true })
    expect(shorter.top).toBe(0)
  })

  it('setDoc tanpa preserveTop mereset ke awal', () => {
    const s = run(createState(makeDoc(LONG), 40, 10), 'G').state
    expect(setDoc(s, makeDoc(LONG)).top).toBe(0)
  })

  it('setDoc menjalankan ulang pencarian yang aktif', () => {
    const s = run(createState(makeDoc('alpha\n\nbeta'), 40, 10), '/alpha\r').state
    const updated = setDoc(s, makeDoc('alpha\n\nalpha'), { preserveTop: true })
    expect(updated.matches).toHaveLength(2)
  })

  it('setDoc mereset fokus link', () => {
    const s = run(createState(makeDoc('[satu](./a.md)'), 40, 10), '\t').state
    expect(setDoc(s, makeDoc('[x](./y.md)')).linkIndex).toBe(-1)
  })

  it('resize memperbarui dimensi dan meng-clamp top', () => {
    const s = run(createState(makeDoc(LONG), 40, 10), 'G').state
    const bigger = resize(s, 80, 400)
    expect(bigger.height).toBe(400)
    expect(bigger.width).toBe(80)
    expect(bigger.top).toBe(0)
  })

  it('setStatus mengisi dan membersihkan pesan', () => {
    const s = setStatus(createState(makeDoc(LONG), 40, 10), { text: 'x', kind: 'info' })
    expect(s.status?.text).toBe('x')
    expect(setStatus(s, null).status).toBeNull()
  })

  it('status hilang setelah tombol berikutnya ditekan', () => {
    const s = setStatus(createState(makeDoc(LONG), 40, 10), { text: 'x', kind: 'info' })
    expect(run(s, 'j').state.status).toBeNull()
  })
})

describe('immutability', () => {
  it('reduce tidak memutasi state masukan', () => {
    const s0 = createState(makeDoc(LONG), 40, 10)
    const before = JSON.stringify(s0)
    reduce(s0, { name: 'char', char: 'j' })
    expect(JSON.stringify(s0)).toBe(before)
  })
})
