# mdr — Markdown Reader untuk Terminal

**Tanggal:** 2026-07-31
**Paket npm:** `mdpager`
**Command:** `mdr`
**Status:** Design disetujui

## Ringkasan

`mdr` adalah pager TUI untuk membaca file markdown di terminal. Menjalankan
`mdr README.md` membuka dokumen layar penuh dengan markdown ter-render — heading
berwarna, code block ber-syntax-highlight, tabel ber-border — dan bisa
di-scroll, dicari, dinavigasi lewat daftar isi, serta diikuti link antar-file.

Dipublikasikan ke npm sebagai `mdpager` sehingga siapa pun bisa memasangnya:

```
npm install -g mdpager
mdr README.md
```

Nama paket berbeda dari nama command karena `mdr` sudah terpakai di npm registry
(paket berbeda, terakhir dirilis 2022).

## Tujuan

Membaca markdown di terminal tanpa berpindah ke editor atau browser, dengan
tampilan yang cukup baik untuk benar-benar dipakai sehari-hari — bukan sekadar
`cat` berwarna.

Kriteria sukses:

1. `mdr README.md` pada README proyek nyata menghasilkan tampilan yang terbaca
   rapi tanpa perlu menyetel apa pun.
2. Startup terasa instan (< 100 ms sampai layar pertama tampil untuk file
   berukuran wajar).
3. Scroll dan search tidak terasa tersendat.
4. Keluar dari program selalu meninggalkan terminal dalam keadaan normal, bahkan
   setelah crash.

## Ruang Lingkup v1

Termasuk:

- Markdown dasar: heading, paragraf, penekanan, list bersarang, blockquote,
  horizontal rule, inline code, code block dengan syntax highlight
- GFM: tabel, task list, strikethrough, footnote, autolink
- Search dalam dokumen dengan highlight dan navigasi antar hasil
- Table of contents sebagai overlay, bisa dipakai untuk melompat
- Mengikuti link: file `.md` dibuka di dalam TUI dengan riwayat back/forward,
  URL http dibuka di browser sistem
- Live reload saat file berubah di disk
- Gambar inline via protokol grafis terminal (iTerm2, Kitty)
- Blok mermaid dirender melalui mermaid.ink, opt-in
- Mode `--plain` untuk menulis ke stdout tanpa TUI

Tidak termasuk (ditunda):

- ASCII/half-block art sebagai fallback gambar untuk terminal tanpa protokol
  grafis. Butuh decoder PNG/JPEG (`sharp` native atau `jimp` yang besar);
  terminal tanpa dukungan grafis mendapat placeholder box berisi alt text.
- Rendering mermaid secara lokal (butuh headless browser).
- Mengedit dokumen. `mdr` hanya membaca.
- Membuka direktori atau beberapa file sekaligus sebagai satu sesi.

## Arsitektur

Tiga lapis dengan aturan tegas: **core tidak menyentuh terminal, shell tidak
menyentuh markdown.** Batas ini yang membuat sebagian besar program bisa diuji
tanpa terminal sungguhan.

```
core/     markdown → Line[]         pure, deterministik
view/     Line[] → apa yang tampak  pure: viewport, search, history
shell/    terminal I/O              raw stdin, alt screen, repaint, watcher
```

### Struktur file

```
src/
  cli.ts              parse argv, resolve file, pilih mode tui|plain, wiring
  config.ts           baca ~/.config/mdr/config.json, merge dengan flag CLI
  core/
    parse.ts          string → mdast (remark + remark-gfm)
    measure.ts        lebar visual karakter (wcwidth: CJK, emoji)
    wrap.ts           word-wrap yang sadar span dan sadar lebar visual
    theme.ts          nama tema → token style
    ansi.ts           Span[] → string ANSI
    types.ts          Span, Line, Doc, Heading, LinkTarget
    render/
      index.ts        mdast → Line[], dispatch per tipe node
      inline.ts       phrasing content → Span[]
      block/
        heading.ts    paragraph.ts  list.ts   code.ts
        table.ts      quote.ts      image.ts  mermaid.ts  rule.ts
  view/
    document.ts       Doc: lines, headings, links
    viewport.ts       (lines, top, height) → baris tampak, math scroll & clamp
    search.ts         query → matches, next/prev, wrap-around
    highlight.ts      overlay style match ke Span[]
    history.ts        stack back/forward untuk navigasi antar-file
  shell/
    app.ts            state machine: NORMAL | SEARCH | TOC | HELP
    keys.ts           raw stdin → event bernama, termasuk mouse wheel
    screen.ts         alt screen, hide cursor, resize, repaint
    statusbar.ts      header judul + footer bantuan/prompt
    toc.ts            overlay daftar heading
    images.ts         deteksi kapabilitas terminal → protokol iTerm2 / Kitty
    mermaid.ts        encode diagram → fetch mermaid.ink → serahkan ke images
    watcher.ts        chokidar → event reload, debounce 100 ms
    open.ts           buka URL di browser sistem
```

Setiap file punya satu tanggung jawab. `render/block/` dipecah per tipe node
supaya tiap renderer bisa dibaca dan diuji sendiri — file renderer monolitik
adalah tempat bug layout bersembunyi.

### Model data

```ts
type Style = {
  fg?: string
  bg?: string
  bold?: boolean
  italic?: boolean
  underline?: boolean
  dim?: boolean
  strike?: boolean
}

type Span = { text: string; style: Style; href?: string }

type LineKind =
  | 'text' | 'heading' | 'code' | 'table' | 'quote'
  | 'rule' | 'image' | 'mermaid' | 'blank'

type Line = { spans: Span[]; kind: LineKind; image?: ImageRef }

type Heading    = { depth: number; text: string; line: number }
type LinkTarget = { href: string; line: number; startCol: number; endCol: number }

type Doc = {
  lines: Line[]
  headings: Heading[]
  links: LinkTarget[]
  path: string
}
```

`Line[]` adalah tulang punggung. Semua fitur v1 jatuh dari struktur ini tanpa
perlu parse ulang:

- Scroll — slice array
- Search — scan teks per baris
- TOC — index heading ke nomor baris
- Highlight — transform span pada baris tertentu
- Link — tabel offset kolom per baris

### Alur data

```
file ─read→ parse ─→ render(width, theme) ─→ Doc
                          ↑                    │
                   resize / reload             ↓
                                        viewport.slice(top, height)
                                                ↓
                                        search highlight overlay
                                                ↓
                                        ansi serialize → screen.paint()
```

Render penuh hanya terjadi pada tiga peristiwa: dokumen dibuka, lebar terminal
berubah, atau file berubah di disk. Keypress hanya menggeser `top` lalu repaint,
sehingga scroll terasa instan bahkan untuk dokumen panjang.

## Komponen

### core/parse.ts

`parse(source: string): Root` — remark dengan `remark-gfm` menghasilkan mdast.
Parser menangani tabel, task list, strikethrough, dan footnote; tidak ada regex
markdown di tempat lain dalam program ini.

### core/wrap.ts

`wrap(spans: Span[], width: number): Span[][]` — memecah sederet span menjadi
beberapa baris pada batas kata, mempertahankan style saat span terpotong.
Menggunakan `measure.ts` sehingga karakter CJK (lebar 2) dan emoji dihitung
benar. Kata yang lebih panjang dari `width` dipotong keras, bukan meluber.

### core/render/index.ts

`render(tree: Root, opts: { width, theme }): Doc` — menelusuri mdast dan
mengeluarkan `Line[]`. Setiap tipe blok punya modul di `render/block/` dengan
tanda tangan seragam:

```ts
type BlockRenderer = (node: Node, ctx: RenderContext) => Line[]
```

`RenderContext` membawa lebar tersedia, kedalaman indentasi, tema, dan callback
untuk merender anak inline. Renderer blok tidak boleh mengetahui posisinya di
layar — itu urusan `view/`.

Detail per blok:

- **heading** — depth 1 dan 2 diberi jarak vertikal dan garis bawah; depth 3+
  hanya diberi warna dan bold. Setiap heading terdaftar di `Doc.headings`.
- **code** — di-highlight lazy: `shiki` di-`import()` hanya jika dokumen berisi
  code block. Bahasa tidak dikenal tetap ditampilkan dalam box tanpa warna.
  Baris yang lebih lebar dari layar dipotong dengan penanda, bukan di-wrap
  (wrapping merusak keterbacaan kode).
- **table** — lebar kolom dihitung dari lebar visual sel terlebar per kolom,
  lalu diskalakan proporsional bila total melebihi layar. Alignment GFM
  (`:---`, `:---:`, `---:`) dihormati. Border box-drawing.
- **list** — bullet `•` `◦` `▪` bergantian per kedalaman; list bernomor memakai
  angka aslinya. Task list dirender `☑` / `☐`. Indentasi anak mengikuti lebar
  penanda induk.
- **image** — bila terminal mendukung grafis dan `--images` tidak `off`, baris
  ditandai `kind: 'image'` dengan `ImageRef` berisi path/URL. Bila tidak,
  placeholder box berisi alt text dan path.
- **mermaid** — code block dengan bahasa `mermaid` ditandai `kind: 'mermaid'`.
  Default tetap ditampilkan sebagai code block ter-highlight dengan hint
  `press m to render`.
- **footnote** — definisi dikumpulkan dan dirender di akhir dokumen di bawah
  pemisah; referensi inline jadi superscript bernomor.

### view/viewport.ts

Fungsi murni untuk math scroll:

```ts
slice(doc: Doc, top: number, height: number): Line[]
clampTop(top: number, total: number, height: number): number
scrollBy(top: number, delta: number, total: number, height: number): number
```

Tidak menyimpan state dan tidak menyentuh `process.stdout`. Semua kasus batas
(dokumen lebih pendek dari layar, scroll melewati akhir) diselesaikan di sini
dan diuji langsung.

### view/search.ts

```ts
find(doc: Doc, query: string): Match[]        // { line, startCol, length }
next(matches: Match[], from: number): number  // wrap-around ke awal
```

Pencarian case-insensitive terhadap teks polos setiap baris (span digabung
tanpa style). Pencocokan literal, bukan regex — lebih sesuai harapan pembaca
dokumen.

### view/history.ts

Stack back/forward bergaya browser. `push(path)` membuang forward stack;
`back()` dan `forward()` mengembalikan `null` di batas. Menyimpan posisi scroll
per entri sehingga kembali ke dokumen sebelumnya memulihkan tempat terakhir.

### shell/app.ts

State machine yang menerima event keyboard dan mengeluarkan state baru:

```ts
type Mode = 'NORMAL' | 'SEARCH' | 'TOC' | 'HELP'
type State = {
  mode: Mode
  doc: Doc
  top: number
  matches: Match[]
  matchIndex: number
  tocIndex: number
  linkIndex: number
  status: StatusMessage | null
  history: History
}

reduce(state: State, event: KeyEvent): { state: State; effects: Effect[] }
```

`Effect` mendeskripsikan aksi dengan efek samping — buka file, buka URL, fetch
mermaid, keluar — tanpa mengeksekusinya. Runner di `cli.ts` yang menjalankan
effect. Ini yang membuat seluruh perilaku interaktif bisa diuji dengan event
sintetis, tanpa PTY.

### shell/screen.ts

Mengelola alternate screen buffer, menyembunyikan kursor, mendengarkan
`process.stdout.on('resize')`, dan menulis frame. Repaint menulis ulang seluruh
layar dalam satu `write()` — untuk ukuran terminal wajar ini sudah cukup cepat
dan jauh lebih sederhana daripada diffing per baris.

Memasang hook restore pada `process.on('exit')`, `SIGINT`, `SIGTERM`, dan
`uncaughtException` supaya terminal selalu pulih: keluar alt screen, tampilkan
kursor, reset SGR.

### shell/images.ts

Deteksi kapabilitas dari environment:

- `TERM_PROGRAM=iTerm.app` atau `WEZTERM_*` → protokol iTerm2 (OSC 1337,
  base64 langsung)
- `TERM=xterm-kitty` atau `KITTY_WINDOW_ID`, dan Ghostty → protokol Kitty
  graphics (OSC `_G`, base64 ber-chunk 4096 byte)
- selain itu → tanpa grafis, pakai placeholder

Tidak ada dependency: kedua protokol hanya perlu membaca file dan
meng-encode base64. Ukuran gambar dibatasi pada tinggi maksimum layar agar
tidak memenuhi seluruh viewport.

### shell/mermaid.ts

Aktif hanya bila `--mermaid=remote` (default `off`). Isi blok di-encode base64url
menjadi URL `https://mermaid.ink/img/<encoded>?type=png`, di-fetch dengan timeout
5 detik, hasilnya diserahkan ke `images.ts`. Hasil di-cache dalam memori per
sesi berdasarkan hash isi blok.

Karena ini mengirim isi diagram ke layanan pihak ketiga, mode ini harus
di-enable eksplisit dan penyebutannya jelas di `--help` serta README. Saat
`off`, menekan `m` menampilkan pesan yang menjelaskan cara mengaktifkannya.

### shell/watcher.ts

`chokidar` mengawasi file yang sedang dibuka. Perubahan memicu baca ulang,
parse, render, lalu repaint dengan posisi scroll dipertahankan (di-clamp bila
dokumen jadi lebih pendek). Debounce 100 ms agar editor yang menulis file
berkali-kali tidak menyebabkan flicker. Aktif dengan `--watch` atau ditoggle
lewat `R`.

## Antarmuka

### Keybinding

| Tombol | Aksi |
|---|---|
| `j` `↓` / `k` `↑` | scroll satu baris |
| `Space` `PgDn` / `b` `PgUp` | scroll satu halaman |
| `d` `Ctrl-D` / `u` `Ctrl-U` | scroll setengah halaman |
| `g` / `G` | awal / akhir dokumen |
| mouse wheel | scroll |
| `/` | mulai search, `Enter` konfirmasi, `Esc` batal |
| `n` / `N` | hasil search berikut / sebelumnya |
| `t` | buka TOC; `↑↓` pilih, `Enter` lompat, `Esc` tutup |
| `Tab` / `Shift-Tab` | pindah antar link |
| `Enter` | ikuti link terpilih |
| `H` / `L` | back / forward riwayat |
| `r` | reload manual |
| `R` | toggle live reload |
| `m` | render diagram mermaid pada blok terdekat (bila `--mermaid=remote`) |
| `?` | help overlay |
| `q` `Ctrl-C` | keluar |

Catatan: `d` dipakai untuk half-page-down mengikuti konvensi vim, sehingga
perintah render mermaid memakai `m`.

### CLI

```
mdr [file]

  file                  path ke file markdown. Bila kosong, cari README.md di cwd.

  --plain               tulis ke stdout tanpa TUI (otomatis bila stdout bukan TTY)
  --width <n>           paksa lebar render
  --theme <name>        pilih tema (default: auto dari latar terminal)
  --images auto|off     render gambar inline (default: auto)
  --mermaid off|remote  render diagram mermaid via mermaid.ink (default: off)
  --watch               reload otomatis saat file berubah
  --no-color            tanpa ANSI color (juga dihormati bila NO_COLOR di-set)
  --help --version
```

### Konfigurasi

`~/.config/mdr/config.json`, semua field opsional, flag CLI menang:

```json
{ "theme": "dark", "width": 100, "images": "auto", "mermaid": "off", "watch": false }
```

Config rusak tidak boleh menggagalkan program: parse error menghasilkan warning
ke stderr lalu program lanjut dengan default.

## Error Handling

Prinsip: **terminal harus selalu pulih, dan kesalahan tidak boleh mengeluarkan
pengguna dari TUI.**

| Situasi | Perilaku |
|---|---|
| File tidak ada / tak terbaca | pesan satu baris ke stderr, exit 1. Tanpa stack trace. |
| File biner (mengandung NUL byte) | ditolak dengan pesan jelas, exit 1 |
| Tanpa argumen dan tak ada README.md | tampilkan usage, exit 2 |
| Terminal < 20 kolom | pesan "terminal too narrow", tunggu resize |
| Gambar gagal dibaca | placeholder box berisi alt text, status bar memberi tahu |
| mermaid.ink gagal / timeout | code block tetap tampil, error di status bar |
| Link `.md` tujuan tidak ada | status bar merah, TUI tetap jalan |
| URL http | dibuka di browser sistem; kegagalan jadi pesan status bar |
| Config JSON rusak | warning ke stderr, lanjut dengan default |
| `Ctrl-C` / `SIGTERM` / exception | hook restore terminal, lalu keluar |

Exit code: `0` normal, `1` error input, `2` usage error.

## Testing

Semua yang murni diuji langsung; yang menyentuh terminal diuji lewat kontrak
`Effect`.

**Unit (vitest)**

- `measure` — CJK lebar 2, emoji, ZWJ sequence, combining mark
- `wrap` — batas kata, kata lebih panjang dari lebar, style bertahan saat span
  terpotong, teks CJK
- `viewport` — clamp di kedua ujung, dokumen lebih pendek dari layar,
  scrollBy melewati batas
- `search` — case-insensitive, banyak match per baris, wrap-around, query kosong
- `history` — push membuang forward stack, back/forward di batas, posisi scroll
  dipulihkan
- `table` — perhitungan lebar kolom, penskalaan saat kelebaran, ketiga alignment
- `inline` — nesting bold di dalam italic, inline code di dalam link

**Snapshot**

Fixture markdown → output ANSI dibandingkan sebagai snapshot teks. Ini penjaga
regresi visual. Fixture: heading semua level, list bersarang, tabel, code block,
blockquote, footnote, task list, dan satu dokumen campuran panjang.

**State machine**

`reduce()` diuji dengan urutan event sintetis. Contoh: buka dokumen, `j j`,
`/`, `f o o`, `Enter`, `n`, `q` — assert `top`, `matchIndex`, dan `effects`
yang dihasilkan. Deterministik dan tidak butuh PTY.

**Integrasi**

Spawn `mdr fixture.md --plain --width 80 --no-color`, assert stdout dan exit
code. Juga uji jalur error: file tidak ada, file biner, tanpa argumen.

**CI**

GitHub Actions pada Node 20, 22, 24: lint, test, build. Publish ke npm dengan
provenance saat push tag `v*`.

## Packaging

```json
{
  "name": "mdpager",
  "type": "module",
  "bin": { "mdr": "dist/cli.js" },
  "files": ["dist"],
  "engines": { "node": ">=20" }
}
```

Build dengan `tsup`: dependency kecil di-bundle, `shiki` dibiarkan external
sebagai dependency runtime agar lazy-load dan grammar-nya tetap utuh.

Dependency runtime: `remark-parse`, `remark-gfm`, `unified`, `shiki`,
`chokidar`. Sisanya ditulis sendiri.

README menyertakan rekaman demo (`vhs` atau asciinema) — untuk CLI visual,
demo bergerak jauh lebih meyakinkan daripada screenshot.

## Keputusan yang Diambil

| Keputusan | Alasan |
|---|---|
| TypeScript, bukan Go/Rust | ekosistem markdown terkaya, npm native tanpa cross-compile binary |
| Renderer ANSI sendiri, bukan Ink/blessed | startup ~50 ms; Ink membawa React reconciler dan viewport tetap manual; blessed tidak dimaintain dan rusak dengan emoji/CJK |
| `Line[]` sebagai model, bukan render langsung ke layar | scroll, search, TOC, dan highlight semuanya jatuh dari struktur ini tanpa parse ulang |
| `shiki` lazy-load, bukan `cli-highlight` | truecolor dan akurasi grammar jauh lebih baik; biaya bundle dibayar hanya saat ada code block |
| mermaid via mermaid.ink, bukan puppeteer | puppeteer menambah ratusan MB pada install global — tidak sehat untuk CLI |
| mermaid default off | mengirim isi dokumen ke layanan pihak ketiga harus keputusan sadar pengguna |
| Protokol grafis native, tanpa ASCII fallback di v1 | iTerm2/Kitty hanya perlu base64 tanpa dependency; ASCII art butuh decoder gambar yang berat |
| `Effect` terpisah dari `reduce` | seluruh perilaku interaktif jadi bisa diuji tanpa PTY |
