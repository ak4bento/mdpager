import { describe, expect, it } from 'vitest'
import {
  back,
  canBack,
  canForward,
  createHistory,
  currentEntry,
  forward,
  pushEntry,
  setTop,
} from '../../src/view/history.js'

describe('createHistory', () => {
  it('menghasilkan satu entri di posisi awal', () => {
    const state = createHistory('a.md')
    expect(currentEntry(state)).toEqual({ path: 'a.md', top: 0 })
    expect(canBack(state)).toBe(false)
    expect(canForward(state)).toBe(false)
  })
})

describe('pushEntry', () => {
  it('menambah entri dan memindah posisi', () => {
    const state = pushEntry(createHistory('a.md'), 'b.md')
    expect(currentEntry(state).path).toBe('b.md')
    expect(canBack(state)).toBe(true)
  })

  it('membuang forward stack', () => {
    let state = pushEntry(createHistory('a.md'), 'b.md')
    state = back(state)!
    state = pushEntry(state, 'c.md')
    expect(canForward(state)).toBe(false)
    expect(currentEntry(state).path).toBe('c.md')
  })

  it('tidak menduplikasi path yang sama dengan entri aktif', () => {
    const state = pushEntry(createHistory('a.md'), 'a.md')
    expect(canBack(state)).toBe(false)
  })
})

describe('back dan forward', () => {
  it('back mengembalikan entri sebelumnya', () => {
    const state = back(pushEntry(createHistory('a.md'), 'b.md'))!
    expect(currentEntry(state).path).toBe('a.md')
  })

  it('back di batas mengembalikan null', () => {
    expect(back(createHistory('a.md'))).toBeNull()
  })

  it('forward mengembalikan entri berikutnya', () => {
    let state = pushEntry(createHistory('a.md'), 'b.md')
    state = back(state)!
    expect(currentEntry(forward(state)!).path).toBe('b.md')
  })

  it('forward di batas mengembalikan null', () => {
    expect(forward(pushEntry(createHistory('a.md'), 'b.md'))).toBeNull()
  })
})

describe('setTop', () => {
  it('menyimpan posisi scroll pada entri aktif', () => {
    const state = setTop(createHistory('a.md'), 42)
    expect(currentEntry(state).top).toBe(42)
  })

  it('back lalu forward memulihkan posisi scroll masing-masing', () => {
    let state = setTop(createHistory('a.md'), 10)
    state = pushEntry(state, 'b.md')
    state = setTop(state, 20)
    state = back(state)!
    expect(currentEntry(state)).toEqual({ path: 'a.md', top: 10 })
    state = forward(state)!
    expect(currentEntry(state)).toEqual({ path: 'b.md', top: 20 })
  })

  it('tidak mengubah state asal', () => {
    const original = createHistory('a.md')
    setTop(original, 5)
    expect(currentEntry(original).top).toBe(0)
  })
})
