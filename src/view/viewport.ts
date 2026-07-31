import type { Line } from '../core/types.js'

/** Posisi scroll maksimum yang masih menyisakan layar penuh terisi. */
function maxTop(total: number, height: number): number {
  return Math.max(0, total - Math.max(1, height))
}

export function clampTop(top: number, total: number, height: number): number {
  return Math.min(Math.max(0, top), maxTop(total, height))
}

export function slice(lines: Line[], top: number, height: number): Line[] {
  return lines.slice(Math.max(0, top), Math.max(0, top) + Math.max(0, height))
}

export function scrollBy(top: number, delta: number, total: number, height: number): number {
  return clampTop(top + delta, total, height)
}

/**
 * Posisi scroll agar baris `line` terlihat di sepertiga atas layar. Sepertiga,
 * bukan paling atas, supaya konteks sebelum target tetap terbaca.
 */
export function scrollToLine(line: number, total: number, height: number): number {
  return clampTop(line - Math.floor(height / 3), total, height)
}

/** Persentase posisi baca, 0 di awal dan 100 di akhir. */
export function percentAt(top: number, total: number, height: number): number {
  const max = maxTop(total, height)
  if (max === 0) return 100
  return Math.round((Math.min(top, max) / max) * 100)
}
