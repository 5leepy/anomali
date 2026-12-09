export type LensFilter = "all" | "id" | "global" | "tech";
export type TimeRange = "24h" | "7d" | "30d";
export type ThemeMode = "system" | "light" | "dark";

export interface NewsArticle {
  id: string;
  title: string;
  snippet: string;
  url: string;
  source: string;
  sourceDomain: string;
  publishedAt: string; // ISO string
  imageUrl?: string;
  lens: Exclude<LensFilter, "all">;
  provider: "rss" | "bing" | "gnews" | "hn";
  topicLabel?: string;
}

export interface TopicItem {
  id: string;
  label: string;
  query: string;
  lens?: LensFilter;
}

export interface AnomaliPrefs {
  pinnedTopics: TopicItem[];
  bookmarks: NewsArticle[];
  mutedDomains: string[];
  readIds: string[];
  theme: ThemeMode;
}

export interface NewsApiResponse {
  query: string;
  lens: LensFilter;
  timeRange: TimeRange;
  articles: NewsArticle[];
  fetchedAt: string;
}
