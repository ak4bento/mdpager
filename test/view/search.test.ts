import { describe, expect, it } from 'vitest'
import type { Line } from '../../src/core/types.js'
import { find, firstMatchFrom, lineText, nextMatch } from '../../src/view/search.js'

const line = (...texts: string[]): Line => ({
  spans: texts.map((text) => ({ text, style: {} })),
  kind: 'text',
})

const doc: Line[] = [
  line('alpha beta'),
  line('gamma'),
  line('ALPHA lagi dan alpha'),
  line('漢字 alpha 漢字'),
]

describe('lineText', () => {
  it('menggabungkan semua span tanpa pemisah', () => {
    expect(lineText(line('ab', 'cd'))).toBe('abcd')
  })

  it('baris kosong menghasilkan string kosong', () => {
    expect(lineText(line(''))).toBe('')
  })
})

describe('find', () => {
  it('menemukan match sederhana dengan kolom benar', () => {
    expect(find(doc, 'beta')).toEqual([{ line: 0, startCol: 6, length: 4 }])
  })

  it('case-insensitive', () => {
    expect(find(doc, 'alpha').map((m) => m.line)).toEqual([0, 2, 2, 3])
  })

  it('menemukan beberapa match dalam satu baris', () => {
    const matches = find([line('aa aa aa')], 'aa')
    expect(matches.map((m) => m.startCol)).toEqual([0, 3, 6])
  })

  it('kolom dihitung dalam lebar visual, bukan indeks string', () => {
    const match = find(doc, 'alpha').find((m) => m.line === 3)!
    // '漢字 ' menempati 5 kolom (2 + 2 + 1)
    expect(match.startCol).toBe(5)
  })

  it('query kosong tidak menghasilkan match', () => {
    expect(find(doc, '')).toEqual([])
  })

  it('query yang hanya spasi tidak menghasilkan match', () => {
    expect(find(doc, '   ')).toEqual([])
  })

  it('query tidak ditemukan menghasilkan array kosong', () => {
    expect(find(doc, 'zzz')).toEqual([])
  })

  it('match dikembalikan terurut berdasarkan baris lalu kolom', () => {
    const matches = find(doc, 'alpha')
    for (let i = 1; i < matches.length; i++) {
      const prev = matches[i - 1]!
      const cur = matches[i]!
      expect(cur.line > prev.line || (cur.line === prev.line && cur.startCol > prev.startCol)).toBe(
        true,
      )
    }
  })

  it('menemukan match yang mengandung karakter regex tanpa memperlakukannya sebagai pola', () => {
    expect(find([line('harga (12.50)')], '(12.50)')).toHaveLength(1)
  })
})

describe('nextMatch', () => {
  const matches = find(doc, 'alpha')

  it('maju satu langkah', () => {
    expect(nextMatch(matches, 0, 1)).toBe(1)
  })

  it('wrap-around di akhir', () => {
    expect(nextMatch(matches, matches.length - 1, 1)).toBe(0)
  })

  it('mundur satu langkah', () => {
    expect(nextMatch(matches, 1, -1)).toBe(0)
  })

  it('wrap-around di awal', () => {
    expect(nextMatch(matches, 0, -1)).toBe(matches.length - 1)
  })

  it('array kosong mengembalikan -1', () => {
    expect(nextMatch([], 0, 1)).toBe(-1)
  })

  it('indeks awal -1 menghasilkan match pertama', () => {
    expect(nextMatch(matches, -1, 1)).toBe(0)
  })
})

describe('firstMatchFrom', () => {
  const matches = find(doc, 'alpha')

  it('memilih match pertama pada atau setelah baris tertentu', () => {
    expect(firstMatchFrom(matches, 2)).toBe(1)
  })

  it('kembali ke match pertama bila tidak ada setelahnya', () => {
    expect(firstMatchFrom(matches, 999)).toBe(0)
  })

  it('array kosong mengembalikan -1', () => {
    expect(firstMatchFrom([], 0)).toBe(-1)
  })
})
