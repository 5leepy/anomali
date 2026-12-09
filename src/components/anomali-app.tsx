"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark,
  Compass,
  Monitor,
  Moon,
  Pin,
  PinOff,
  Plus,
  RefreshCw,
  Search,
  Sun,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { ArticleCard } from "@/components/article-card";
import { ArticleActionDrawer, ManageDrawer } from "@/components/drawers";
import { FeedSkeleton } from "@/components/feed-skeleton";
import {
  DEFAULT_PREFS,
  loadPrefs,
  savePrefs,
  setThemeInPrefs,
  toggleBookmarkInPrefs,
  togglePinTopicInPrefs,
} from "@/lib/storage";
import type {
  AnomaliPrefs,
  LensFilter,
  NewsApiResponse,
  NewsArticle,
  ThemeMode,
  TimeRange,
  TopicItem,
} from "@/lib/types";
import { cn, slugifyTopic } from "@/lib/utils";

type ActiveView =
  | { type: "discover" }
  | { type: "topic"; topic: TopicItem }
  | { type: "search"; query: string };

const LENS_OPTIONS: Array<{ id: LensFilter; label: string }> = [
  { id: "all", label: "Semua" },
  { id: "id", label: "ID" },
  { id: "global", label: "Global" },
  { id: "tech", label: "Tech" },
];

const RANGE_OPTIONS: Array<{ id: TimeRange; label: string }> = [
  { id: "24h", label: "24j" },
  { id: "7d", label: "7h" },
  { id: "30d", label: "30h" },
];

function applyThemeToDocument(theme: ThemeMode) {
  if (typeof document === "undefined") return;
  if (theme === "system") {
    document.documentElement.removeAttribute("data-theme");
  } else {
    document.documentElement.setAttribute("data-theme", theme);
  }
}

export function AnomaliApp() {
  const [prefs, setPrefs] = useState<AnomaliPrefs>(DEFAULT_PREFS);
  const [hydrated, setHydrated] = useState(false);

  const [view, setView] = useState<ActiveView>({ type: "discover" });
  const [lens, setLens] = useState<LensFilter>("all");
  const [timeRange, setTimeRange] = useState<TimeRange>("7d");
  const [searchInput, setSearchInput] = useState("");

  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fetchedAt, setFetchedAt] = useState<string | null>(null);

  const [menuArticle, setMenuArticle] = useState<NewsArticle | null>(null);
  const [manageOpen, setManageOpen] = useState(false);
  const [manageTab, setManageTab] = useState<"bookmarks" | "topics" | "muted">("bookmarks");

  const searchInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Hydrate prefs from localStorage
  useEffect(() => {
    const loaded = loadPrefs();
    setPrefs(loaded);
    applyThemeToDocument(loaded.theme);
    setHydrated(true);
  }, []);

  // Persist prefs whenever changed after hydration
  useEffect(() => {
    if (!hydrated) return;
    savePrefs(prefs);
    applyThemeToDocument(prefs.theme);
  }, [prefs, hydrated]);

  // Keyboard shortcut `/` to focus search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const fetchFeed = useCallback(
    async (
      targetView: ActiveView,
      targetLens: LensFilter,
      targetRange: TimeRange,
      pinnedTopics: TopicItem[]
    ) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      setError(null);

      try {
        const params = new URLSearchParams();
        params.set("range", targetRange);

        if (targetView.type === "discover") {
          params.set("mode", "discover");
          params.set("topics", JSON.stringify(pinnedTopics.slice(0, 6)));
        } else if (targetView.type === "topic") {
          params.set("mode", "search");
          params.set("q", targetView.topic.query);
          params.set("label", targetView.topic.label);
          params.set("lens", targetLens);
        } else {
          params.set("mode", "search");
          params.set("q", targetView.query);
          params.set("label", targetView.query);
          params.set("lens", targetLens);
        }

        const res = await fetch(`/api/news?${params.toString()}`, {
          signal: controller.signal,
        });

        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }

        const data = (await res.json()) as NewsApiResponse;
        setArticles(data.articles || []);
        setFetchedAt(data.fetchedAt || null);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError("Gagal memuat berita. Periksa koneksi lalu coba lagi.");
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    },
    []
  );

  // Trigger fetch on view / filter changes once hydrated
  useEffect(() => {
    if (!hydrated) return;
    fetchFeed(view, lens, timeRange, prefs.pinnedTopics);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, view, lens, timeRange]);

  const handleSelectDiscover = () => {
    setSearchInput("");
    setLens("all");
    setView({ type: "discover" });
  };

  const handleSelectTopic = (topic: TopicItem) => {
    setSearchInput(topic.label);
    setLens(topic.lens ?? "all");
    setView({ type: "topic", topic });
  };

  const handleSelectTopicByLabel = (label: string) => {
    const found = prefs.pinnedTopics.find(
      (t) => t.label.toLowerCase() === label.toLowerCase()
    );
    if (found) {
      handleSelectTopic(found);
    } else {
      setSearchInput(label);
      setLens("all");
      setView({ type: "search", query: label });
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim();
    if (!q) {
      handleSelectDiscover();
      return;
    }
    searchInputRef.current?.blur();
    setLens("all");
    setView({ type: "search", query: q });
  };

  const handleCycleTheme = () => {
    const order: ThemeMode[] = ["light", "dark", "system"];
    const nextTheme = order[(order.indexOf(prefs.theme) + 1) % order.length];
    setPrefs((prev) => setThemeInPrefs(prev, nextTheme));
    const labels: Record<ThemeMode, string> = {
      light: "Tema Terang",
      dark: "Tema Gelap",
      system: "Ikuti Sistem",
    };
    toast(labels[nextTheme]);
  };

  const handleOpenArticle = (article: NewsArticle) => {
    setPrefs((prev) => {
      if (prev.readIds.includes(article.id)) return prev;
      return { ...prev, readIds: [...prev.readIds, article.id] };
    });
  };

  const handleToggleBookmark = (article: NewsArticle) => {
    setPrefs((prev) => {
      const { next, saved } = toggleBookmarkInPrefs(prev, article);
      toast(saved ? "Disimpan ke bacaan" : "Dihapus dari simpanan");
      return next;
    });
  };

  const handleMuteDomain = (domain: string, sourceName: string) => {
    setPrefs((prev) => {
      if (prev.mutedDomains.includes(domain)) return prev;
      return { ...prev, mutedDomains: [domain, ...prev.mutedDomains] };
    });
    toast(`Menyembunyikan ${sourceName || domain}`);
  };

  const handleUnmuteDomain = (domain: string) => {
    setPrefs((prev) => ({
      ...prev,
      mutedDomains: prev.mutedDomains.filter((d) => d !== domain),
    }));
    toast(`${domain} ditampilkan kembali`);
  };

  const handleTogglePinCurrent = () => {
    if (view.type === "discover") return;
    const topic: TopicItem =
      view.type === "topic"
        ? view.topic
        : {
            id: slugifyTopic(view.query),
            label: view.query,
            query: view.query,
            lens,
          };

    setPrefs((prev) => {
      const { next, pinned } = togglePinTopicInPrefs(prev, topic);
      toast(pinned ? `"${topic.label}" dipin ke Discover` : `"${topic.label}" dilepas dari pin`);
      return next;
    });
  };

  const handleAddTopic = (topic: TopicItem) => {
    setPrefs((prev) => {
      if (
        prev.pinnedTopics.some(
          (t) => t.label.toLowerCase() === topic.label.toLowerCase()
        )
      ) {
        toast("Topik sudah ada di daftar");
        return prev;
      }
      toast(`"${topic.label}" ditambahkan`);
      return { ...prev, pinnedTopics: [...prev.pinnedTopics, topic] };
    });
  };

  const handleRemoveTopic = (id: string) => {
    setPrefs((prev) => ({
      ...prev,
      pinnedTopics: prev.pinnedTopics.filter((t) => t.id !== id),
    }));
    toast("Topik dihapus");
  };

  // Filter out muted domains instantly
  const visibleArticles = useMemo(() => {
    if (prefs.mutedDomains.length === 0) return articles;
    const mutedSet = new Set(prefs.mutedDomains.map((d) => d.toLowerCase()));
    return articles.filter((a) => !mutedSet.has(a.sourceDomain.toLowerCase()));
  }, [articles, prefs.mutedDomains]);

  // Compute Discover-like Hero cadence: first photo-rich item + every ~6th photo item
  const heroIds = useMemo(() => {
    const ids = new Set<string>();
    let photoCount = 0;
    for (const item of visibleArticles) {
      if (item.imageUrl) {
        if (photoCount === 0 || photoCount % 6 === 0) {
          ids.add(item.id);
        }
        photoCount++;
      }
    }
    return ids;
  }, [visibleArticles]);

  const bookmarkedSet = useMemo(
    () => new Set(prefs.bookmarks.map((b) => b.id)),
    [prefs.bookmarks]
  );
  const readSet = useMemo(() => new Set(prefs.readIds), [prefs.readIds]);

  const currentFocusLabel =
    view.type === "topic"
      ? view.topic.label
      : view.type === "search"
        ? view.query
        : null;

  const isCurrentPinned = useMemo(() => {
    if (!currentFocusLabel) return false;
    return prefs.pinnedTopics.some(
      (t) => t.label.toLowerCase() === currentFocusLabel.toLowerCase()
    );
  }, [currentFocusLabel, prefs.pinnedTopics]);

  const ThemeIcon =
    prefs.theme === "dark" ? Moon : prefs.theme === "light" ? Sun : Monitor;

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--ink)]">
      {/* Sticky Minimal Header */}
      <header className="sticky top-0 z-30 bg-[var(--bg)]/90 backdrop-blur-md border-b border-[var(--border)]">
        <div className="mx-auto max-w-[700px] px-4 pt-3 pb-2.5">
          {/* Top Row: Brand + Search + Controls */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleSelectDiscover}
              className="font-display font-extrabold text-[15px] tracking-[-0.03em] text-[var(--ink)] hover:text-[var(--accent)] transition-colors shrink-0 cursor-pointer"
              title="Kembali ke Discover"
            >
              ANOMALI
            </button>

            <form onSubmit={handleSearchSubmit} className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Fokus ke topik apa..."
                aria-label="Cari topik berita"
                className="w-full h-9 pl-9 pr-8 rounded-full text-[13.5px] bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
              />
              {searchInput && (
                <button
                  type="button"
                  aria-label="Hapus pencarian"
                  onClick={() => {
                    setSearchInput("");
                    if (view.type === "search") handleSelectDiscover();
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </form>

            <button
              type="button"
              onClick={handleCycleTheme}
              aria-label="Ubah tema"
              title="Ganti tema (Terang / Gelap / Sistem)"
              className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)] transition-colors shrink-0 cursor-pointer"
            >
              <ThemeIcon className="w-[18px] h-[18px]" />
            </button>

            <button
              type="button"
              onClick={() => {
                setManageTab("bookmarks");
                setManageOpen(true);
              }}
              aria-label="Simpanan dan pengaturan"
              className="relative w-9 h-9 rounded-full flex items-center justify-center text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)] transition-colors shrink-0 cursor-pointer"
            >
              <Bookmark className="w-[18px] h-[18px]" />
              {prefs.bookmarks.length > 0 && (
                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[var(--accent)]" />
              )}
            </button>
          </div>

          {/* Horizontal Topic Rail (Discover + Pinned Topics) */}
          <nav
            aria-label="Topik berita"
            className="mt-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
          >
            <button
              type="button"
              onClick={handleSelectDiscover}
              className={cn(
                "inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[13px] font-medium whitespace-nowrap transition-colors shrink-0 cursor-pointer",
                view.type === "discover"
                  ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                  : "bg-[var(--surface)] border border-[var(--border)] text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:border-[var(--border-strong)]"
              )}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Discover</span>
            </button>

            {prefs.pinnedTopics.map((topic) => {
              const active = view.type === "topic" && view.topic.id === topic.id;
              return (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => handleSelectTopic(topic)}
                  className={cn(
                    "px-3.5 py-1.5 rounded-full text-[13px] font-medium whitespace-nowrap transition-colors shrink-0 cursor-pointer",
                    active
                      ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                      : "bg-[var(--surface)] border border-[var(--border)] text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:border-[var(--border-strong)]"
                  )}
                >
                  {topic.label}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                setManageTab("topics");
                setManageOpen(true);
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[12.5px] font-medium whitespace-nowrap border border-dashed border-[var(--border-strong)] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:border-[var(--ink-muted)] transition-colors shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Atur</span>
            </button>
          </nav>
        </div>
      </header>

      {/* Main Editorial Stream */}
      <main className="flex-1 mx-auto w-full max-w-[700px] px-4 pt-4 pb-16">
        {/* Sub-header: Discover Status OR Topic Focus Controls */}
        <div className="mb-4 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              {view.type === "discover" ? (
                <h1 className="font-display text-[18px] sm:text-[20px] font-bold tracking-[-0.02em] text-[var(--ink)]">
                  Untukmu hari ini
                </h1>
              ) : (
                <div className="flex items-center gap-2 min-w-0">
                  <h1 className="font-display text-[18px] sm:text-[20px] font-bold tracking-[-0.02em] text-[var(--ink)] truncate">
                    {currentFocusLabel}
                  </h1>
                  <button
                    type="button"
                    onClick={handleTogglePinCurrent}
                    className={cn(
                      "inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11.5px] font-medium transition-colors shrink-0 cursor-pointer",
                      isCurrentPinned
                        ? "bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]"
                        : "bg-[var(--surface)] border border-[var(--border)] text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                    )}
                  >
                    {isCurrentPinned ? (
                      <>
                        <PinOff className="w-3 h-3" />
                        <span>Dipin</span>
                      </>
                    ) : (
                      <>
                        <Pin className="w-3 h-3" />
                        <span>Pin</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => fetchFeed(view, lens, timeRange, prefs.pinnedTopics)}
              disabled={loading}
              aria-label="Muat ulang berita"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[12px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)] transition-colors disabled:opacity-50 cursor-pointer shrink-0"
            >
              <RefreshCw className={cn("w-3.5 h-3.5", loading && "animate-spin")} />
              <span className="hidden sm:inline">Segarkan</span>
            </button>
          </div>

          {/* Filter Row: Lens (only in Focus Mode) + Time Range */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            {view.type !== "discover" ? (
              <div className="inline-flex items-center p-0.5 rounded-full bg-[var(--surface-subtle)] border border-[var(--border)]">
                {LENS_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setLens(opt.id)}
                    className={cn(
                      "px-3 py-1 rounded-full text-[12px] font-medium transition-colors cursor-pointer",
                      lens === opt.id
                        ? "bg-[var(--surface)] text-[var(--ink)] shadow-xs"
                        : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-[12.5px] text-[var(--ink-muted)]">
                Gabungan {prefs.pinnedTopics.length} topik pantauanmu · tanpa iklan
              </p>
            )}

            <div className="inline-flex items-center p-0.5 rounded-full bg-[var(--surface-subtle)] border border-[var(--border)]">
              {RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTimeRange(opt.id)}
                  className={cn(
                    "px-2.5 py-1 rounded-full text-[11.5px] font-mono-meta font-medium transition-colors cursor-pointer",
                    timeRange === opt.id
                      ? "bg-[var(--surface)] text-[var(--ink)] shadow-xs"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Feed States */}
        {loading ? (
          <FeedSkeleton />
        ) : error ? (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
            <p className="text-[14px] text-[var(--ink-secondary)]">{error}</p>
            <button
              type="button"
              onClick={() => fetchFeed(view, lens, timeRange, prefs.pinnedTopics)}
              className="mt-4 px-4 py-2 rounded-full text-[13px] font-semibold bg-[var(--accent)] text-[var(--accent-fg)] cursor-pointer"
            >
              Coba Lagi
            </button>
          </div>
        ) : visibleArticles.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
            <p className="font-display text-[15px] font-semibold text-[var(--ink)]">
              Belum ada berita untuk rentang waktu ini
            </p>
            <p className="mt-1.5 text-[13.5px] text-[var(--ink-muted)]">
              Coba perluas rentang waktu ke 7h / 30h atau ubah lensa ke Semua.
            </p>
            <div className="mt-4 flex items-center justify-center gap-2">
              {timeRange !== "30d" && (
                <button
                  type="button"
                  onClick={() => setTimeRange("30d")}
                  className="px-4 py-2 rounded-full text-[13px] font-medium bg-[var(--accent)] text-[var(--accent-fg)] cursor-pointer"
                >
                  Lihat 30 hari terakhir
                </button>
              )}
              {lens !== "all" && view.type !== "discover" && (
                <button
                  type="button"
                  onClick={() => setLens("all")}
                  className="px-4 py-2 rounded-full text-[13px] font-medium border border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] cursor-pointer"
                >
                  Lensa: Semua
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {visibleArticles.map((article) => (
              <ArticleCard
                key={article.id}
                article={article}
                preferHero={heroIds.has(article.id)}
                isBookmarked={bookmarkedSet.has(article.id)}
                isRead={readSet.has(article.id)}
                showTopicBadge={view.type === "discover"}
                onOpen={handleOpenArticle}
                onToggleBookmark={handleToggleBookmark}
                onOpenMenu={setMenuArticle}
                onSelectTopic={handleSelectTopicByLabel}
              />
            ))}

            <footer className="pt-6 pb-4 text-center text-[12px] text-[var(--ink-muted)] font-mono-meta">
              {visibleArticles.length} berita ditampilkan
              {fetchedAt && (
                <>
                  {" · "}diperbarui{" "}
                  {new Date(fetchedAt).toLocaleTimeString("id-ID", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </>
              )}
            </footer>
          </div>
        )}
      </main>

      {/* Mobile-friendly Drawers */}
      <ArticleActionDrawer
        article={menuArticle}
        isBookmarked={menuArticle ? bookmarkedSet.has(menuArticle.id) : false}
        onClose={() => setMenuArticle(null)}
        onToggleBookmark={handleToggleBookmark}
        onMuteDomain={handleMuteDomain}
      />

      <ManageDrawer
        open={manageOpen}
        initialTab={manageTab}
        prefs={prefs}
        onClose={() => setManageOpen(false)}
        onAddTopic={handleAddTopic}
        onRemoveTopic={handleRemoveTopic}
        onRemoveBookmark={handleToggleBookmark}
        onUnmuteDomain={handleUnmuteDomain}
        onImportPrefs={(next) => setPrefs(next)}
        onSelectTopic={handleSelectTopic}
      />
    </div>
  );
}
