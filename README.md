# ANOMALI v2

Personal topic-focused news reader & clean Discover PWA.

## Konsep Utama
- **Discover yang Kamu Kendalikan**: Gabungan topik pantauanmu tanpa iklan dan tanpa algoritma random.
- **Topic Focus Mode**: Ketik topik apa saja (atau tap pill topik) — seluruh feed langsung fokus 100% ke topik tersebut dengan filter lensa (`Semua` · `ID` · `Global` · `Tech`) dan rentang waktu (`24j` · `7h` · `30h`).
- **Adaptive Media Cards**: Artikel berfoto tampil lega (Hero 16:9 & thumbnail kanan), sedangkan artikel tanpa foto tampil sebagai *editorial card* penuh tanpa kotak kosong/abu-abu.
- **Anti-Clickbait & Private**: Mute domain media tertentu, bookmark, riwayat baca, dan backup/restore JSON tanpa database berat.

## Tech Stack
- **Next.js (App Router) + TypeScript + Tailwind CSS**
- **Multi-Source Live Engine** (`/api/news`): Bing News RSS + Google News RSS (ID & Global) + Hacker News Algolia API, dengan deduplikasi judul algoritmik (0 API key, 0 AI slop).
- **PWA**: `manifest.ts`, SVG icon, dan service worker network-first.

## Menjalankan Lokal
```bash
pnpm install
pnpm dev
```

## Deploy ke Vercel
Push repo ke GitHub lalu import di Vercel (tidak butuh environment variable wajib).
