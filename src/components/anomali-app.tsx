"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark,
  Check,
  ChevronDown,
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

const RANGE_OPTIONS: Array<{ id: TimeRange; label: string; fullLabel: string }> = [
  { id: "24h", label: "24j", fullLabel: "24 jam terakhir" },
  { id: "7d", label: "7h", fullLabel: "7 hari terakhir" },
  { id: "30d", label: "30h", fullLabel: "30 hari terakhir" },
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
  const [rangeMenuOpen, setRangeMenuOpen] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const rangeMenuRef = useRef<HTMLDivElement>(null);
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

  // Close range dropdown on outside click or Escape
  useEffect(() => {
    if (!rangeMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rangeMenuRef.current && !rangeMenuRef.current.contains(e.target as Node)) {
        setRangeMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setRangeMenuOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [rangeMenuOpen]);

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

            {/* Desktop: full 24j/7h/30h segmented pill */}
            <div className="hidden sm:inline-flex items-center p-0.5 rounded-full bg-[var(--surface-subtle)] border border-[var(--border)] shrink-0">
              {RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTimeRange(opt.id)}
                  className={cn(
                    "px-2 py-0.5 rounded-full text-[11px] font-mono-meta font-medium transition-colors cursor-pointer",
                    timeRange === opt.id
                      ? "bg-[var(--surface)] text-[var(--ink)] shadow-xs"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Mobile: dropdown selector so user picks explicitly without blind cycling */}
            <div ref={rangeMenuRef} className="relative sm:hidden shrink-0">
              <button
                type="button"
                onClick={() => setRangeMenuOpen((o) => !o)}
                aria-haspopup="menu"
                aria-expanded={rangeMenuOpen}
                aria-label="Pilih rentang waktu"
                className="h-8 pl-2.5 pr-2 rounded-full inline-flex items-center gap-1 text-[11px] font-mono-meta font-semibold bg-[var(--surface)] border border-[var(--border)] text-[var(--ink-secondary)] hover:text-[var(--ink)] transition-colors cursor-pointer"
              >
                <span>{RANGE_OPTIONS.find((o) => o.id === timeRange)?.label}</span>
                <ChevronDown className={cn("w-3 h-3 transition-transform", rangeMenuOpen && "rotate-180")} />
              </button>

              {rangeMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-1.5 w-40 rounded-xl bg-[var(--surface)] border border-[var(--border-strong)] shadow-lg py-1 z-50"
                >
                  {RANGE_OPTIONS.map((opt) => {
                    const active = timeRange === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={active}
                        onClick={() => {
                          setTimeRange(opt.id);
                          setRangeMenuOpen(false);
                        }}
                        className={cn(
                          "w-full px-3 py-2 text-left text-[12.5px] flex items-center justify-between gap-2 hover:bg-[var(--surface-subtle)] transition-colors cursor-pointer",
                          active ? "font-semibold text-[var(--ink)]" : "text-[var(--ink-secondary)]"
                        )}
                      >
                        <span>{opt.fullLabel}</span>
                        {active && <Check className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => fetchFeed(view, lens, timeRange, prefs.pinnedTopics)}
              disabled={loading}
              aria-label="Muat ulang berita"
              title="Segarkan"
              className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)] transition-colors disabled:opacity-50 shrink-0 cursor-pointer"
            >
              <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
            </button>

            <button
              type="button"
              onClick={handleCycleTheme}
              aria-label="Ubah tema"
              title="Ganti tema (Terang / Gelap / Sistem)"
              className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)] transition-colors shrink-0 cursor-pointer"
            >
              <ThemeIcon className="w-[17px] h-[17px]" />
            </button>

            <button
              type="button"
              onClick={() => {
                setManageTab("bookmarks");
                setManageOpen(true);
              }}
              aria-label="Simpanan dan pengaturan"
              className="relative w-8 h-8 rounded-full flex items-center justify-center text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)] transition-colors shrink-0 cursor-pointer"
            >
              <Bookmark className="w-[17px] h-[17px]" />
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
      <main className="flex-1 mx-auto w-full max-w-[700px] px-4 pt-3 pb-16">
        {/* Focus Mode Filter Row (only shown when focusing a topic/search) */}
        {view.type !== "discover" && (
          <div className="mb-3 flex items-center justify-between gap-2 flex-wrap">
            <div className="inline-flex items-center p-0.5 rounded-full bg-[var(--surface-subtle)] border border-[var(--border)]">
              {LENS_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLens(opt.id)}
                  className={cn(
                    "px-2.5 py-0.5 rounded-full text-[11.5px] font-medium transition-colors cursor-pointer",
                    lens === opt.id
                      ? "bg-[var(--surface)] text-[var(--ink)] shadow-xs"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {view.type === "search" && (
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
                    <span>Pin topik</span>
                  </>
                )}
              </button>
            )}
          </div>
        )}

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
