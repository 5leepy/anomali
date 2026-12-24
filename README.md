# ANOMALI v2

**English** · [Bahasa Indonesia](./README.id.md)

![ANOMALI v2 Preview](./docs/preview.png)

A personal, topic-focused news reader & clean Discover PWA — zero ads, zero opaque feed algorithms, and zero required API keys.

- **Live App:** [anomali-gray.vercel.app](https://anomali-gray.vercel.app)
- **Portfolio:** [nadir.my.id](https://nadir.my.id)
- **Author:** [Nadir Nahdi (@5leepy)](https://github.com/5leepy)

## Key Ideas

- **User-Controlled Discover:** Curated feed across your watched topics without ads or algorithmic noise.
- **Topic Focus Mode:** Type any topic or tap a topic pill to focus 100% of the feed with lens filters (`All` · `ID` · `Global` · `Tech`) and time windows (`24h` · `7d` · `30d`).
- **Adaptive Media Cards:** Articles with images render in spacious editorial media layouts (16:9 hero & right thumbnail), while text-only stories render cleanly without empty placeholder boxes.
- **Privacy-First & Anti-Clickbait:** Domain muting, bookmarks, reading history, and JSON backup/restore — all client-side with zero heavy database dependencies.

## Stack

- Next.js (App Router) + React + TypeScript
- Tailwind CSS v4 + `lucide-react` + `vaul` + `sonner`
- Multi-source live aggregator (`/api/news`): Bing News RSS, Google News RSS (ID & Global), and Hacker News Algolia API with algorithmic title deduplication
- PWA (`manifest.ts`, SVG icon, network-first service worker)

## Local Development

```bash
pnpm install
pnpm dev
```

No environment variables are required to run or deploy on Vercel.
