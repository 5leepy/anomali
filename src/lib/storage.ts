import { DEFAULT_TOPICS } from "./default-topics";
import type { AnomaliPrefs, NewsArticle, ThemeMode, TopicItem } from "./types";

const STORAGE_KEY = "anomali_v2_prefs";
const MAX_READ_IDS = 300;
const MAX_BOOKMARKS = 200;

export const DEFAULT_PREFS: AnomaliPrefs = {
  pinnedTopics: DEFAULT_TOPICS,
  bookmarks: [],
  mutedDomains: [],
  readIds: [],
  theme: "system",
};

export function loadPrefs(): AnomaliPrefs {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<AnomaliPrefs>;
    return {
      pinnedTopics:
        Array.isArray(parsed.pinnedTopics) && parsed.pinnedTopics.length > 0
          ? parsed.pinnedTopics
          : DEFAULT_TOPICS,
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
      mutedDomains: Array.isArray(parsed.mutedDomains) ? parsed.mutedDomains : [],
      readIds: Array.isArray(parsed.readIds) ? parsed.readIds : [],
      theme:
        parsed.theme === "light" || parsed.theme === "dark" || parsed.theme === "system"
          ? parsed.theme
          : "system",
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePrefs(prefs: AnomaliPrefs): void {
  if (typeof window === "undefined") return;
  try {
    const trimmed: AnomaliPrefs = {
      ...prefs,
      bookmarks: prefs.bookmarks.slice(0, MAX_BOOKMARKS),
      readIds: prefs.readIds.slice(-MAX_READ_IDS),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore quota errors in private browsing
  }
}

export function toggleBookmarkInPrefs(
  prefs: AnomaliPrefs,
  article: NewsArticle
): { next: AnomaliPrefs; saved: boolean } {
  const exists = prefs.bookmarks.some((b) => b.id === article.id || b.url === article.url);
  if (exists) {
    return {
      saved: false,
      next: {
        ...prefs,
        bookmarks: prefs.bookmarks.filter(
          (b) => b.id !== article.id && b.url !== article.url
        ),
      },
    };
  }
  return {
    saved: true,
    next: {
      ...prefs,
      bookmarks: [article, ...prefs.bookmarks].slice(0, MAX_BOOKMARKS),
    },
  };
}

export function togglePinTopicInPrefs(
  prefs: AnomaliPrefs,
  topic: TopicItem
): { next: AnomaliPrefs; pinned: boolean } {
  const exists = prefs.pinnedTopics.some(
    (t) => t.id === topic.id || t.label.toLowerCase() === topic.label.toLowerCase()
  );
  if (exists) {
    return {
      pinned: false,
      next: {
        ...prefs,
        pinnedTopics: prefs.pinnedTopics.filter(
          (t) => t.id !== topic.id && t.label.toLowerCase() !== topic.label.toLowerCase()
        ),
      },
    };
  }
  return {
    pinned: true,
    next: {
      ...prefs,
      pinnedTopics: [...prefs.pinnedTopics, topic],
    },
  };
}

export function setThemeInPrefs(prefs: AnomaliPrefs, theme: ThemeMode): AnomaliPrefs {
  return { ...prefs, theme };
}

export function exportPrefsJson(prefs: AnomaliPrefs): string {
  return JSON.stringify(prefs, null, 2);
}

export function parseImportedPrefs(jsonText: string): AnomaliPrefs | null {
  try {
    const parsed = JSON.parse(jsonText) as Partial<AnomaliPrefs>;
    if (!parsed || typeof parsed !== "object") return null;
    return {
      pinnedTopics: Array.isArray(parsed.pinnedTopics)
        ? parsed.pinnedTopics
        : DEFAULT_TOPICS,
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
      mutedDomains: Array.isArray(parsed.mutedDomains) ? parsed.mutedDomains : [],
      readIds: Array.isArray(parsed.readIds) ? parsed.readIds : [],
      theme:
        parsed.theme === "light" || parsed.theme === "dark" || parsed.theme === "system"
          ? parsed.theme
          : "system",
    };
  } catch {
    return null;
  }
}
