import { XMLParser } from "fast-xml-parser";
import type { LensFilter, NewsArticle, TimeRange, TopicItem } from "./types";
import { extractDomain, normalizeTitle, stripHtml } from "./utils";

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text",
  removeNSPrefix: false,
  trimValues: true,
});

interface DirectFeedDef {
  url: string;
  source: string;
  lens: Exclude<LensFilter, "all">;
}

// 100% verified 200 OK direct editorial RSS/Atom feeds
const DIRECT_TOPIC_FEEDS: Record<string, DirectFeedDef[]> = {
  surabaya: [
    { url: "https://www.suarasurabaya.net/feed/", source: "Suara Surabaya", lens: "id" },
    { url: "https://www.detik.com/jatim/rss", source: "Detik Jatim", lens: "id" },
    { url: "https://jatim.antaranews.com/rss/terkini.xml", source: "Antara Jatim", lens: "id" },
    { url: "https://beritajatim.com/feed/", source: "BeritaJatim", lens: "id" },
    { url: "https://jatimtimes.com/feed/", source: "JatimTIMES", lens: "id" },
    { url: "https://tugujatim.id/feed/", source: "TuguJatim", lens: "id" },
  ],
  indonesia: [
    { url: "https://rss.tempo.co/nasional", source: "Tempo", lens: "id" },
    { url: "https://www.cnnindonesia.com/nasional/rss", source: "CNN Indonesia", lens: "id" },
    { url: "https://www.antaranews.com/rss/top-news.xml", source: "Antara", lens: "id" },
    { url: "https://www.cnbcindonesia.com/news/rss", source: "CNBC Indonesia", lens: "id" },
  ],
  geopolitik: [
    { url: "https://feeds.bbci.co.uk/news/world/rss.xml", source: "BBC World", lens: "global" },
    { url: "https://www.aljazeera.com/xml/rss/all.xml", source: "Al Jazeera", lens: "global" },
  ],
  ai: [
    { url: "https://blog.google/rss/", source: "Google Blog", lens: "tech" },
    { url: "https://www.theverge.com/rss/index.xml", source: "The Verge", lens: "tech" },
    { url: "https://simonwillison.net/atom/everything/", source: "Simon Willison", lens: "tech" },
  ],
  homelab: [
    { url: "https://selfh.st/rss/", source: "selfh.st", lens: "tech" },
    { url: "https://www.servethehome.com/feed/", source: "ServeTheHome", lens: "tech" },
  ],
  android: [
    { url: "https://9to5google.com/feed/", source: "9to5Google", lens: "tech" },
    { url: "https://www.androidauthority.com/feed/", source: "Android Authority", lens: "tech" },
    { url: "https://feeds.arstechnica.com/arstechnica/index", source: "Ars Technica", lens: "tech" },
  ],
};

function matchDirectFeeds(query: string, topicLabel?: string): DirectFeedDef[] {
  const haystack = `${query} ${topicLabel || ""}`.toLowerCase();
  const matched: DirectFeedDef[] = [];

  if (/\b(surabaya|jatim|jawa timur|sidoarjo|gresik)\b/.test(haystack)) {
    matched.push(...DIRECT_TOPIC_FEEDS.surabaya);
  }
  if (/\b(indonesia|ekonomi|kebijakan|nasional)\b/.test(haystack)) {
    matched.push(...DIRECT_TOPIC_FEEDS.indonesia);
  }
  if (/\b(geopolitik|geopolitics|middle east|indo-pacific|timur tengah)\b/.test(haystack)) {
    matched.push(...DIRECT_TOPIC_FEEDS.geopolitik);
  }
  if (/\b(gemini|openai|llm|artificial intelligence)\b/.test(haystack) || /\bai\b/.test(haystack)) {
    matched.push(...DIRECT_TOPIC_FEEDS.ai);
  }
  if (/\b(homelab|proxmox|docker|self-hosted|selfhosted)\b/.test(haystack)) {
    matched.push(...DIRECT_TOPIC_FEEDS.homelab);
  }
  if (/\b(android|next\.js|cloudflare|dev)\b/.test(haystack)) {
    matched.push(...DIRECT_TOPIC_FEEDS.android);
  }

  // Deduplicate by feed URL
  const seen = new Set<string>();
  return matched.filter((f) => {
    if (seen.has(f.url)) return false;
    seen.add(f.url);
    return true;
  });
}

function hashId(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

async function fetchWithTimeout(url: string, timeoutMs = 4500): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml, application/json, */*",
      },
      next: { revalidate: 300 },
    });
  } finally {
    clearTimeout(timer);
  }
}

function asArray<T>(val: T | T[] | undefined | null): T[] {
  if (!val) return [];
  return Array.isArray(val) ? val : [val];
}

function getText(val: unknown): string {
  if (typeof val === "string") return val;
  if (val && typeof val === "object" && "#text" in val) {
    return String((val as Record<string, unknown>)["#text"] ?? "");
  }
  return "";
}

function isValidImageUrl(url?: string): string | undefined {
  if (!url || typeof url !== "string") return undefined;
  const trimmed = url.trim().replace(/&amp;/g, "&");
  if (!/^https?:\/\//i.test(trimmed)) return undefined;

  const lower = trimmed.toLowerCase();
  if (
    lower.includes("lh3.googleusercontent.com/j6_cof") ||
    lower.includes("news.google.com") ||
    lower.includes("gstatic.com") ||
    lower.endsWith(".svg") ||
    lower.includes("1x1") ||
    lower.includes("spacer") ||
    lower.includes("favicon") ||
    lower.includes("gravatar.com") ||
    lower.includes("emoji")
  ) {
    return undefined;
  }
  return trimmed;
}

function extractImageFromRssItem(item: Record<string, unknown>): string | undefined {
  // 1) media:content (can be object or array)
  const mediaContents = asArray<Record<string, unknown>>(
    item["media:content"] as Record<string, unknown> | Record<string, unknown>[] | undefined
  );
  for (const mc of mediaContents) {
    const candidate = isValidImageUrl(String(mc?.["@_url"] ?? ""));
    if (candidate) return candidate;
  }

  // 2) media:thumbnail
  const mediaThumbs = asArray<Record<string, unknown>>(
    item["media:thumbnail"] as Record<string, unknown> | Record<string, unknown>[] | undefined
  );
  for (const mt of mediaThumbs) {
    const candidate = isValidImageUrl(String(mt?.["@_url"] ?? ""));
    if (candidate) return candidate;
  }

  // 3) enclosure
  const enclosures = asArray<Record<string, unknown>>(
    item.enclosure as Record<string, unknown> | Record<string, unknown>[] | undefined
  );
  for (const enc of enclosures) {
    const type = String(enc?.["@_type"] ?? "").toLowerCase();
    const url = String(enc?.["@_url"] ?? "");
    if (!type || type.startsWith("image/") || /\.(jpg|jpeg|png|webp)(\?|$)/i.test(url)) {
      const candidate = isValidImageUrl(url);
      if (candidate) return candidate;
    }
  }

  // 4) First <img src="..."> inside content:encoded, description, or Atom content
  const htmlBodies = [
    getText(item["content:encoded"]),
    getText(item.description),
    getText(item.content),
    getText(item.summary),
  ];

  for (const html of htmlBodies) {
    if (!html) continue;
    const match = html.match(/<img[^>]+src=["']([^"']+)["']/i);
    if (match?.[1]) {
      const candidate = isValidImageUrl(match[1]);
      if (candidate) return candidate;
    }
  }

  return undefined;
}

function upgradeBingImage(rawUrl?: string): string | undefined {
  const valid = isValidImageUrl(rawUrl);
  if (!valid) return undefined;
  try {
    const parsed = new URL(valid);
    if (parsed.hostname.includes("bing.com") && parsed.pathname.includes("/th")) {
      parsed.searchParams.set("w", "800");
      parsed.searchParams.set("h", "450");
      parsed.searchParams.set("c", "7");
      parsed.searchParams.set("rs", "1");
      return parsed.toString();
    }
  } catch {
    // Keep original valid URL
  }
  return valid;
}

function resolveBingUrl(link: string): string {
  try {
    const parsed = new URL(link);
    const direct = parsed.searchParams.get("url");
    if (direct && /^https?:\/\//i.test(direct)) {
      return direct;
    }
  } catch {
    // Keep original
  }
  return link;
}

function timeRangeToMs(range: TimeRange): number {
  switch (range) {
    case "24h":
      return 24 * 60 * 60 * 1000;
    case "7d":
      return 7 * 24 * 60 * 60 * 1000;
    case "30d":
      return 30 * 24 * 60 * 60 * 1000;
  }
}

function timeRangeToGNewsWhen(range: TimeRange): string {
  switch (range) {
    case "24h":
      return "1d";
    case "7d":
      return "7d";
    case "30d":
      return "30d";
  }
}

function timeRangeToBingInterval(range: TimeRange): string {
  switch (range) {
    case "24h":
      return "7";
    case "7d":
      return "8";
    case "30d":
      return "9";
  }
}

async function fetchDirectRssFeed(
  feed: DirectFeedDef,
  limit: number,
  topicLabel?: string
): Promise<NewsArticle[]> {
  const res = await fetchWithTimeout(feed.url, 4500);
  if (!res.ok) return [];
  const xml = await res.text();
  const parsed = xmlParser.parse(xml);

  // Support both RSS 2.0 (<rss><channel><item>) and Atom (<feed><entry>)
  const rssItems = asArray(parsed?.rss?.channel?.item) as Array<Record<string, unknown>>;
  const atomEntries = asArray(parsed?.feed?.entry) as Array<Record<string, unknown>>;
  const rawItems = (rssItems.length > 0 ? rssItems : atomEntries).slice(0, limit);

  const articles: NewsArticle[] = [];
  for (const item of rawItems) {
    const title = stripHtml(getText(item.title));
    let link = getText(item.link);
    if (!link && item.link && typeof item.link === "object") {
      const links = asArray<Record<string, unknown>>(
        item.link as Record<string, unknown> | Record<string, unknown>[]
      );
      const alt = links.find((l) => l?.["@_rel"] === "alternate") ?? links[0];
      link = String(alt?.["@_href"] ?? "");
    }
    if (!title || !link || !/^https?:\/\//i.test(link)) continue;

    const rawDesc =
      getText(item.description) ||
      getText(item.summary) ||
      getText(item["content:encoded"]) ||
      getText(item.content);
    const snippet = stripHtml(rawDesc).slice(0, 220);

    const imageUrl = extractImageFromRssItem(item);
    const dateStr =
      getText(item.pubDate) ||
      getText(item.published) ||
      getText(item.updated) ||
      getText(item["dc:date"]);
    const parsedDate = Date.parse(dateStr);
    const publishedAt = Number.isNaN(parsedDate)
      ? new Date().toISOString()
      : new Date(parsedDate).toISOString();

    const sourceDomain = extractDomain(link) || extractDomain(feed.url);

    articles.push({
      id: `rss-${hashId(link + title)}`,
      title,
      snippet,
      url: link,
      source: feed.source,
      sourceDomain,
      publishedAt,
      imageUrl,
      lens: feed.lens,
      provider: "rss",
      topicLabel,
    });
  }

  return articles;
}

async function fetchBingNews(
  query: string,
  market: "id-ID" | "en-US",
  timeRange: TimeRange,
  limit: number,
  topicLabel?: string
): Promise<NewsArticle[]> {
  const interval = timeRangeToBingInterval(timeRange);
  const url = `https://www.bing.com/news/search?q=${encodeURIComponent(query)}&format=rss&mkt=${market}&qft=interval%3d%22${interval}%22`;

  const res = await fetchWithTimeout(url);
  if (!res.ok) return [];
  const xml = await res.text();
  const parsed = xmlParser.parse(xml);
  const items = asArray(parsed?.rss?.channel?.item).slice(0, limit);

  const articles: NewsArticle[] = [];
  for (const item of items) {
    const rawTitle = stripHtml(getText(item.title));
    const rawLink = getText(item.link);
    if (!rawTitle || !rawLink) continue;

    const directUrl = resolveBingUrl(rawLink);
    const sourceDomain = extractDomain(directUrl);
    const source =
      stripHtml(getText(item["News:Source"] ?? item.source)) ||
      sourceDomain ||
      "Berita";
    const snippet = stripHtml(getText(item.description)).slice(0, 240);
    const rawImg = getText(item["News:Image"]);
    const imageUrl = upgradeBingImage(rawImg);

    const parsedDate = Date.parse(getText(item.pubDate));
    const publishedAt = Number.isNaN(parsedDate)
      ? new Date().toISOString()
      : new Date(parsedDate).toISOString();

    articles.push({
      id: `bing-${hashId(directUrl + rawTitle)}`,
      title: rawTitle,
      snippet,
      url: directUrl,
      source,
      sourceDomain,
      publishedAt,
      imageUrl,
      lens: market === "id-ID" ? "id" : "global",
      provider: "bing",
      topicLabel,
    });
  }

  return articles;
}

async function fetchGoogleNews(
  query: string,
  region: "id" | "global",
  timeRange: TimeRange,
  limit: number,
  topicLabel?: string
): Promise<NewsArticle[]> {
  const when = timeRangeToGNewsWhen(timeRange);
  const qWithWhen = `${query} when:${when}`;
  const locale =
    region === "id" ? "hl=id&gl=ID&ceid=ID:id" : "hl=en-US&gl=US&ceid=US:en";
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(qWithWhen)}&${locale}`;

  const res = await fetchWithTimeout(url);
  if (!res.ok) return [];
  const xml = await res.text();
  const parsed = xmlParser.parse(xml);
  const items = asArray(parsed?.rss?.channel?.item).slice(0, limit);

  const articles: NewsArticle[] = [];
  for (const item of items) {
    let rawTitle = stripHtml(getText(item.title));
    const link = getText(item.link);
    if (!rawTitle || !link) continue;

    const sourceNode = item.source;
    let source = stripHtml(getText(sourceNode));
    const sourceUrl =
      sourceNode && typeof sourceNode === "object"
        ? String((sourceNode as Record<string, unknown>)["@_url"] ?? "")
        : "";

    const dashIdx = rawTitle.lastIndexOf(" - ");
    if (dashIdx > 20) {
      const trailing = rawTitle.slice(dashIdx + 3).trim();
      if (!source || trailing.toLowerCase() === source.toLowerCase()) {
        source = source || trailing;
        rawTitle = rawTitle.slice(0, dashIdx).trim();
      }
    }

    const sourceDomain = extractDomain(sourceUrl) || extractDomain(link);
    const rawDesc = stripHtml(getText(item.description));
    const snippet =
      rawDesc && normalizeTitle(rawDesc).startsWith(normalizeTitle(rawTitle).slice(0, 30))
        ? ""
        : rawDesc.slice(0, 220);

    const parsedDate = Date.parse(getText(item.pubDate));
    const publishedAt = Number.isNaN(parsedDate)
      ? new Date().toISOString()
      : new Date(parsedDate).toISOString();

    articles.push({
      id: `gn-${hashId(link + rawTitle)}`,
      title: rawTitle,
      snippet,
      url: link,
      source: source || sourceDomain || "News",
      sourceDomain,
      publishedAt,
      lens: region,
      provider: "gnews",
      topicLabel,
    });
  }

  return articles;
}

interface HnHit {
  objectID: string;
  title?: string;
  url?: string;
  created_at?: string;
  points?: number;
  num_comments?: number;
}

async function fetchHackerNews(
  query: string,
  timeRange: TimeRange,
  limit: number,
  topicLabel?: string
): Promise<NewsArticle[]> {
  const cleanQuery = query.replace(/\bOR\b/gi, " ").replace(/\s+/g, " ").trim();
  const sinceSec = Math.floor((Date.now() - timeRangeToMs(timeRange)) / 1000);
  const url = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(cleanQuery)}&tags=story&restrictSearchableAttributes=title&numericFilters=created_at_i>${sinceSec}&hitsPerPage=${limit}`;

  const res = await fetchWithTimeout(url, 3500);
  if (!res.ok) return [];
  const data = (await res.json()) as { hits?: HnHit[] };
  const hits = data.hits ?? [];

  const articles: NewsArticle[] = [];
  for (const hit of hits) {
    if (!hit.title) continue;
    const articleUrl =
      hit.url || `https://news.ycombinator.com/item?id=${hit.objectID}`;
    const sourceDomain = extractDomain(articleUrl);
    const metaParts: string[] = [];
    if (typeof hit.points === "number" && hit.points > 0) {
      metaParts.push(`${hit.points} poin`);
    }
    if (typeof hit.num_comments === "number" && hit.num_comments > 0) {
      metaParts.push(`${hit.num_comments} komentar`);
    }

    articles.push({
      id: `hn-${hit.objectID}`,
      title: hit.title.trim(),
      snippet: metaParts.length
        ? `Hacker News · ${metaParts.join(" · ")}`
        : "Diskusi di Hacker News",
      url: articleUrl,
      source:
        sourceDomain && sourceDomain !== "news.ycombinator.com"
          ? `${sourceDomain} (HN)`
          : "Hacker News",
      sourceDomain: sourceDomain || "news.ycombinator.com",
      publishedAt: hit.created_at || new Date().toISOString(),
      lens: "tech",
      provider: "hn",
      topicLabel,
    });
  }

  return articles;
}

function titleTokens(title: string): Set<string> {
  const words = normalizeTitle(title)
    .split(" ")
    .filter((w) => w.length > 2);
  return new Set(words);
}

function isSimilarTitle(aTokens: Set<string>, bTokens: Set<string>): boolean {
  if (aTokens.size === 0 || bTokens.size === 0) return false;
  let overlap = 0;
  for (const t of aTokens) {
    if (bTokens.has(t)) overlap++;
  }
  const union = aTokens.size + bTokens.size - overlap;
  return union > 0 && overlap / union >= 0.58;
}

function scoreArticleQuality(a: NewsArticle): number {
  let score = 0;
  if (a.imageUrl) score += 4;
  if (a.provider === "rss") score += 3; // Direct editorial RSS preferred
  if (a.provider === "bing") score += 2;
  if (a.snippet.length > 40) score += 1;
  return score;
}

function matchesQueryRelevance(article: NewsArticle, query: string): boolean {
  const stopWords = new Set(["dan", "yang", "untuk", "dari", "the", "and", "for", "with"]);
  const terms = normalizeTitle(query.replace(/\bOR\b/gi, " "))
    .split(" ")
    .filter((t) => t.length >= 2 && !stopWords.has(t));
  if (terms.length === 0) return true;

  const text = `${normalizeTitle(article.title)} ${normalizeTitle(article.snippet)}`;
  return terms.some((term) => text.includes(term));
}

export function deduplicateArticles(items: NewsArticle[]): NewsArticle[] {
  const kept: Array<{ article: NewsArticle; tokens: Set<string> }> = [];
  const seenUrls = new Set<string>();

  for (const item of items) {
    const cleanUrl = item.url.split("?")[0].toLowerCase();
    if (seenUrls.has(cleanUrl)) continue;

    const tokens = titleTokens(item.title);
    const dupIndex = kept.findIndex((k) => isSimilarTitle(k.tokens, tokens));

    if (dupIndex >= 0) {
      if (scoreArticleQuality(item) > scoreArticleQuality(kept[dupIndex].article)) {
        kept[dupIndex] = { article: item, tokens };
      }
      continue;
    }

    seenUrls.add(cleanUrl);
    kept.push({ article: item, tokens });
  }

  return kept.map((k) => k.article);
}

export async function searchTopicNews(params: {
  query: string;
  lens: LensFilter;
  timeRange: TimeRange;
  topicLabel?: string;
  limitPerSource?: number;
}): Promise<NewsArticle[]> {
  const { query, lens, timeRange, topicLabel, limitPerSource = 12 } = params;
  const tasks: Array<Promise<NewsArticle[]>> = [];

  // 1) Direct verified editorial RSS feeds when topic matches known curated domains
  const directFeeds = matchDirectFeeds(query, topicLabel).filter(
    (f) => lens === "all" || f.lens === lens
  );
  for (const feed of directFeeds) {
    tasks.push(fetchDirectRssFeed(feed, Math.min(limitPerSource, 10), topicLabel));
  }

  // 2) Live search engines for universal coverage & Jawa Pos / breaking updates
  if (lens === "all" || lens === "id") {
    tasks.push(fetchBingNews(query, "id-ID", timeRange, limitPerSource, topicLabel));
    tasks.push(fetchGoogleNews(query, "id", timeRange, limitPerSource, topicLabel));
  }

  if (lens === "all" || lens === "global") {
    tasks.push(fetchBingNews(query, "en-US", timeRange, limitPerSource, topicLabel));
    tasks.push(
      fetchGoogleNews(query, "global", timeRange, Math.ceil(limitPerSource * 0.8), topicLabel)
    );
  }

  if (lens === "all" || lens === "tech") {
    tasks.push(fetchHackerNews(query, timeRange, 10, topicLabel));
    if (lens === "tech") {
      tasks.push(fetchBingNews(query, "en-US", timeRange, 10, topicLabel));
    }
  }

  const results = await Promise.allSettled(tasks);
  const combined: NewsArticle[] = [];

  for (const result of results) {
    if (result.status === "fulfilled") {
      combined.push(...result.value);
    }
  }

  const cutoffMs = Date.now() - timeRangeToMs(timeRange) - 6 * 60 * 60 * 1000;
  const isCuratedDirect = directFeeds.length > 0;

  const filtered = combined.filter((item) => {
    const ts = Date.parse(item.publishedAt);
    const isFresh = Number.isNaN(ts) || ts >= cutoffMs;
    if (!isFresh) return false;
    // Direct editorial feeds for a matched topic (e.g., Suara Surabaya for "Surabaya") are inherently relevant
    if (item.provider === "rss" && isCuratedDirect) return true;
    return matchesQueryRelevance(item, query);
  });

  const deduped = deduplicateArticles(filtered);

  deduped.sort((a, b) => {
    const ta = Date.parse(a.publishedAt) || 0;
    const tb = Date.parse(b.publishedAt) || 0;
    return tb - ta;
  });

  return deduped.slice(0, 48);
}

export async function buildDiscoverFeed(params: {
  topics: TopicItem[];
  timeRange: TimeRange;
}): Promise<NewsArticle[]> {
  const selectedTopics = params.topics.slice(0, 6);
  if (selectedTopics.length === 0) return [];

  const results = await Promise.allSettled(
    selectedTopics.map((topic) =>
      searchTopicNews({
        query: topic.query,
        lens: topic.lens ?? "all",
        timeRange: params.timeRange,
        topicLabel: topic.label,
        limitPerSource: 6,
      })
    )
  );

  const buckets: NewsArticle[][] = results
    .filter((r): r is PromiseFulfilledResult<NewsArticle[]> => r.status === "fulfilled")
    .map((r) => r.value.slice(0, 10));

  // Round-robin interleave so Discover feels balanced across all pinned topics
  const interleaved: NewsArticle[] = [];
  const maxLen = Math.max(0, ...buckets.map((b) => b.length));
  for (let i = 0; i < maxLen; i++) {
    for (const bucket of buckets) {
      if (bucket[i]) interleaved.push(bucket[i]);
    }
  }

  return deduplicateArticles(interleaved).slice(0, 48);
}
