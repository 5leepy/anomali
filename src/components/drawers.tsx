"use client";

import { useRef, useState } from "react";
import { Drawer } from "vaul";
import {
  ArrowUpRight,
  Bookmark,
  Check,
  Copy,
  Download,
  EyeOff,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { SUGGESTED_TOPICS } from "@/lib/default-topics";
import type { AnomaliPrefs, NewsArticle, TopicItem } from "@/lib/types";
import { cn, formatRelativeTime, slugifyTopic } from "@/lib/utils";
import { exportPrefsJson, parseImportedPrefs } from "@/lib/storage";

interface ArticleActionDrawerProps {
  article: NewsArticle | null;
  isBookmarked: boolean;
  onClose: () => void;
  onToggleBookmark: (article: NewsArticle) => void;
  onMuteDomain: (domain: string, sourceName: string) => void;
}

export function ArticleActionDrawer({
  article,
  isBookmarked,
  onClose,
  onToggleBookmark,
  onMuteDomain,
}: ArticleActionDrawerProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!article) return;
    try {
      await navigator.clipboard.writeText(article.url);
      setCopied(true);
      toast.success("Tautan disalin");
      setTimeout(() => setCopied(false), 1500);
      onClose();
    } catch {
      toast.error("Gagal menyalin tautan");
    }
  };

  return (
    <Drawer.Root open={Boolean(article)} onOpenChange={(open) => !open && onClose()}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px]" />
        <Drawer.Content className="fixed bottom-0 left-0 right-0 z-50 mx-auto max-w-[680px] rounded-t-2xl bg-[var(--surface)] border-t border-x border-[var(--border)] outline-none">
          <div className="mx-auto mt-3 mb-2 h-1.5 w-10 rounded-full bg-[var(--border-strong)]" />

          {article && (
            <div className="px-5 pb-6 pt-2">
              <Drawer.Title className="font-display text-[15px] font-bold leading-snug text-[var(--ink)] line-clamp-2">
                {article.title}
              </Drawer.Title>
              <Drawer.Description className="mt-1 text-[12px] text-[var(--ink-muted)] font-mono-meta">
                {article.source} · {article.sourceDomain || "web"}
              </Drawer.Description>

              <div className="mt-4 space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onToggleBookmark(article);
                    onClose();
                  }}
                  className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-[14px] font-medium text-[var(--ink)] hover:bg-[var(--surface-subtle)] transition-colors cursor-pointer"
                >
                  <Bookmark
                    className={cn(
                      "w-4 h-4",
                      isBookmarked ? "fill-current text-[var(--accent)]" : "text-[var(--ink-secondary)]"
                    )}
                  />
                  <span>{isBookmarked ? "Hapus dari tersimpan" : "Simpan untuk dibaca nanti"}</span>
                </button>

                <a
                  href={article.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={onClose}
                  className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-[14px] font-medium text-[var(--ink)] hover:bg-[var(--surface-subtle)] transition-colors"
                >
                  <ArrowUpRight className="w-4 h-4 text-[var(--ink-secondary)]" />
                  <span>Buka tautan sumber</span>
                </a>

                <button
                  type="button"
                  onClick={handleCopy}
                  className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-[14px] font-medium text-[var(--ink)] hover:bg-[var(--surface-subtle)] transition-colors cursor-pointer"
                >
                  {copied ? (
                    <Check className="w-4 h-4 text-[var(--accent)]" />
                  ) : (
                    <Copy className="w-4 h-4 text-[var(--ink-secondary)]" />
                  )}
                  <span>Salin tautan</span>
                </button>

                {article.sourceDomain && (
                  <button
                    type="button"
                    onClick={() => {
                      onMuteDomain(article.sourceDomain, article.source);
                      onClose();
                    }}
                    className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-[14px] font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                  >
                    <EyeOff className="w-4 h-4" />
                    <span>Sembunyikan semua dari {article.sourceDomain}</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

interface ManageDrawerProps {
  open: boolean;
  initialTab?: "bookmarks" | "topics" | "muted";
  prefs: AnomaliPrefs;
  onClose: () => void;
  onAddTopic: (topic: TopicItem) => void;
  onRemoveTopic: (id: string) => void;
  onRemoveBookmark: (article: NewsArticle) => void;
  onUnmuteDomain: (domain: string) => void;
  onImportPrefs: (prefs: AnomaliPrefs) => void;
  onSelectTopic: (topic: TopicItem) => void;
}

export function ManageDrawer({
  open,
  initialTab = "bookmarks",
  prefs,
  onClose,
  onAddTopic,
  onRemoveTopic,
  onRemoveBookmark,
  onUnmuteDomain,
  onImportPrefs,
  onSelectTopic,
}: ManageDrawerProps) {
  const [tab, setTab] = useState<"bookmarks" | "topics" | "muted">(initialTab);
  const [newLabel, setNewLabel] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleCreateTopic = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newLabel.trim();
    if (!cleaned) return;
    onAddTopic({
      id: slugifyTopic(cleaned),
      label: cleaned,
      query: cleaned,
      lens: "all",
    });
    setNewLabel("");
  };

  const handleExport = () => {
    const json = exportPrefsJson(prefs);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `anomali-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Backup JSON diunduh");
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseImportedPrefs(String(reader.result || ""));
      if (!parsed) {
        toast.error("File backup tidak valid");
        return;
      }
      onImportPrefs(parsed);
      toast.success("Pengaturan & simpanan dipulihkan");
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <Drawer.Root
      open={open}
      onOpenChange={(isOpen) => {
        if (isOpen) setTab(initialTab);
        else onClose();
      }}
    >
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px]" />
        <Drawer.Content className="fixed bottom-0 left-0 right-0 z-50 mx-auto max-w-[680px] max-h-[85vh] flex flex-col rounded-t-2xl bg-[var(--surface)] border-t border-x border-[var(--border)] outline-none">
          <div className="mx-auto mt-3 mb-2 h-1.5 w-10 rounded-full bg-[var(--border-strong)] shrink-0" />

          <div className="flex items-center justify-between px-5 pb-3 border-b border-[var(--border)] shrink-0">
            <div>
              <Drawer.Title className="font-display text-[16px] font-bold text-[var(--ink)]">
                Ruang Pribadi
              </Drawer.Title>
              <Drawer.Description className="text-[12px] text-[var(--ink-muted)]">
                Simpanan, topik pantauan, dan kontrol sumber
              </Drawer.Description>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="p-2 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Drawer Tabs */}
          <div className="flex gap-1.5 px-5 pt-3 pb-2 shrink-0">
            {(
              [
                { id: "bookmarks", label: `Tersimpan (${prefs.bookmarks.length})` },
                { id: "topics", label: `Topik (${prefs.pinnedTopics.length})` },
                { id: "muted", label: `Disembunyikan (${prefs.mutedDomains.length})` },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  "px-3 py-1.5 rounded-full text-[12.5px] font-medium transition-colors cursor-pointer",
                  tab === item.id
                    ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                    : "bg-[var(--surface-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-3 space-y-3">
            {tab === "bookmarks" && (
              <>
                {prefs.bookmarks.length === 0 ? (
                  <p className="py-10 text-center text-[13.5px] text-[var(--ink-muted)]">
                    Belum ada artikel tersimpan. Tap ikon bookmark pada berita yang ingin dibaca nanti.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {prefs.bookmarks.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-start justify-between gap-3 p-3.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]/50"
                      >
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 min-w-0 group"
                        >
                          <p className="text-[11.5px] text-[var(--ink-muted)] font-mono-meta">
                            {item.source} · {formatRelativeTime(item.publishedAt)}
                          </p>
                          <p className="mt-1 font-display text-[14.5px] font-semibold text-[var(--ink)] group-hover:text-[var(--accent)] leading-snug">
                            {item.title}
                          </p>
                        </a>
                        <button
                          type="button"
                          onClick={() => onRemoveBookmark(item)}
                          aria-label="Hapus simpanan"
                          className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-red-500 hover:bg-red-500/10 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {tab === "topics" && (
              <div className="space-y-4">
                <form onSubmit={handleCreateTopic} className="flex gap-2">
                  <input
                    type="text"
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    placeholder="Tambah topik pantauan (mis. Proxmox, F1, Saham)..."
                    className="flex-1 px-3.5 py-2.5 rounded-xl text-[13.5px] bg-[var(--bg)] border border-[var(--border)] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent)]"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2.5 rounded-xl text-[13px] font-semibold bg-[var(--accent)] text-[var(--accent-fg)] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Pin</span>
                  </button>
                </form>

                <div className="space-y-2">
                  <p className="text-[11.5px] font-mono-meta uppercase tracking-wider text-[var(--ink-muted)]">
                    Topik Aktif di Discover
                  </p>
                  {prefs.pinnedTopics.map((topic) => (
                    <div
                      key={topic.id}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]/50"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectTopic(topic);
                          onClose();
                        }}
                        className="text-left flex-1 min-w-0 cursor-pointer"
                      >
                        <p className="text-[14px] font-semibold text-[var(--ink)] truncate">
                          {topic.label}
                        </p>
                        <p className="text-[11.5px] text-[var(--ink-muted)] truncate">
                          {topic.query}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveTopic(topic.id)}
                        aria-label={`Hapus topik ${topic.label}`}
                        className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-red-500 hover:bg-red-500/10 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <p className="text-[11.5px] font-mono-meta uppercase tracking-wider text-[var(--ink-muted)]">
                    Saran Cepat
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {SUGGESTED_TOPICS.filter(
                      (s) =>
                        !prefs.pinnedTopics.some(
                          (p) => p.label.toLowerCase() === s.label.toLowerCase()
                        )
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onAddTopic(s)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[12.5px] font-medium border border-[var(--border)] bg-[var(--bg)] text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:border-[var(--border-strong)] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{s.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === "muted" && (
              <>
                {prefs.mutedDomains.length === 0 ? (
                  <p className="py-10 text-center text-[13.5px] text-[var(--ink-muted)]">
                    Belum ada media yang disembunyikan. Tap tombol ··· pada berita clickbait untuk memblokir domainnya.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {prefs.mutedDomains.map((domain) => (
                      <div
                        key={domain}
                        className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]/50"
                      >
                        <span className="text-[13.5px] font-mono-meta text-[var(--ink)]">
                          {domain}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUnmuteDomain(domain)}
                          className="text-[12.5px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
                        >
                          Tampilkan lagi
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Backup / Restore Footer */}
          <div className="px-5 py-3.5 border-t border-[var(--border)] flex items-center justify-between gap-2 shrink-0 bg-[var(--bg)]/40">
            <span className="text-[12px] text-[var(--ink-muted)]">
              Sinkron manual (JSON)
            </span>
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleImportFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium border border-[var(--border)] bg-[var(--surface)] text-[var(--ink-secondary)] hover:text-[var(--ink)] cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import</span>
              </button>
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium border border-[var(--border)] bg-[var(--surface)] text-[var(--ink-secondary)] hover:text-[var(--ink)] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export</span>
              </button>
            </div>
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
