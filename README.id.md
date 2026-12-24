# ANOMALI v2

[English](./README.md) · **Bahasa Indonesia**

![Preview ANOMALI v2](./docs/preview.png)

Pembaca berita pribadi berbasis topik & Discover PWA yang bersih — tanpa iklan, tanpa algoritma feed yang tidak jelas, dan tanpa perlu API key.

- **Aplikasi Live:** [anomali-gray.vercel.app](https://anomali-gray.vercel.app)
- **Portfolio:** [nadir.my.id](https://nadir.my.id)
- **Pembuat:** [Nadir Nahdi (@5leepy)](https://github.com/5leepy)

## Konsep Utama

- **Discover yang Kamu Kendalikan:** Gabungan berita dari topik pantauanmu tanpa iklan dan tanpa algoritma acak.
- **Topic Focus Mode:** Ketik topik apa saja atau tap pill topik — seluruh feed langsung fokus 100% ke topik tersebut dengan filter lensa (`Semua` · `ID` · `Global` · `Tech`) dan rentang waktu (`24j` · `7h` · `30h`).
- **Adaptive Media Cards:** Artikel berfoto tampil lega (Hero 16:9 & thumbnail kanan), sedangkan artikel tanpa foto tampil sebagai *editorial card* bersih tanpa kotak placeholder kosong.
- **Anti-Clickbait & Private:** Mute domain media tertentu, bookmark, riwayat baca, dan backup/restore JSON — semuanya di sisi klien tanpa database berat.

## Stack

- Next.js (App Router) + React + TypeScript
- Tailwind CSS v4 + `lucide-react` + `vaul` + `sonner`
- Multi-Source Live Engine (`/api/news`): Bing News RSS, Google News RSS (ID & Global), dan Hacker News Algolia API dengan deduplikasi judul algoritmik
- PWA (`manifest.ts`, SVG icon, dan service worker network-first)

## Menjalankan Lokal

```bash
pnpm install
pnpm dev
```

Tidak membutuhkan environment variable wajib untuk berjalan lokal maupun deploy ke Vercel.
