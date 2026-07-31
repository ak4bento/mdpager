import chokidar from 'chokidar'

/** Editor sering menulis file beberapa kali; debounce mencegah layar berkedip. */
const DEBOUNCE_MS = 100

/**
 * Mengawasi satu file dan memanggil `onChange` saat isinya berubah.
 * Mengembalikan fungsi untuk berhenti mengawasi.
 */
export function watchFile(path: string, onChange: () => void): () => void {
  const watcher = chokidar.watch(path, { ignoreInitial: true })
  let timer: NodeJS.Timeout | null = null

  const schedule = (): void => {
    if (timer !== null) clearTimeout(timer)
    timer = setTimeout(() => {
      timer = null
      onChange()
    }, DEBOUNCE_MS)
  }

  watcher.on('change', schedule)
  watcher.on('add', schedule)

  return () => {
    if (timer !== null) clearTimeout(timer)
    void watcher.close()
  }
}
