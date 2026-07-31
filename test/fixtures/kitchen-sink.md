# Kitchen Sink

Paragraf pembuka yang cukup panjang supaya word wrap benar-benar bekerja dan
kita bisa melihat apakah pemecahan barisnya jatuh di tempat yang wajar.

Teks dengan **bold**, *italic*, ***keduanya***, `inline code`, dan
~~strikethrough~~. Ada juga [link biasa](https://example.com) serta autolink
https://anthropic.com yang seharusnya ikut terdeteksi.

## Daftar

- Item pertama
- Item kedua yang isinya panjang sekali sehingga harus di-wrap ke baris
  berikutnya dengan indentasi sejajar teks
- Item ketiga
  - Anak pertama
  - Anak kedua
    - Cucu pertama

1. Langkah pertama
2. Langkah kedua
3. Langkah ketiga

### Task List

- [x] Sudah selesai
- [ ] Belum selesai
- [x] Selesai juga

## Kutipan

> Kutipan satu tingkat yang cukup panjang untuk melihat bagaimana bar kiri
> bertahan saat teksnya di-wrap.
>
> > Kutipan bersarang di dalamnya.

---

## Kode

```js
const greet = (name) => {
  return `Hello, ${name}!`
}
```

```
plain code block tanpa bahasa
    dengan indentasi yang harus dipertahankan
```

```python
def add(a, b):
    return a + b
```

## Tabel

| Bahasa     | Tahun |        Populer |
|:-----------|:-----:|---------------:|
| JavaScript | 1995  |             ya |
| Python     | 1991  |             ya |
| Brainfuck  | 1993  |          tidak |

## Gambar

![Diagram arsitektur](./docs/arch.png)

## Diagram

```mermaid
graph TD
  A[Mulai] --> B{Keputusan}
  B -->|ya| C[Selesai]
  B -->|tidak| A
```

#### Heading Level Empat

##### Heading Level Lima

###### Heading Level Enam

## Catatan

Teks dengan footnote[^1] dan satu lagi[^catatan].

[^1]: Footnote pertama.
[^catatan]: Footnote kedua yang isinya lebih panjang supaya terlihat bagaimana
    wrapping-nya bekerja di dalam definisi footnote.
