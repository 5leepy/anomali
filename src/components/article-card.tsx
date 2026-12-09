"use client";

import { useState } from "react";
import { Bookmark, MoreHorizontal, ArrowUpRight } from "lucide-react";
import type { NewsArticle } from "@/lib/types";
import { cn, formatRelativeTime } from "@/lib/utils";

interface ArticleCardProps {
  article: NewsArticle;
  preferHero?: boolean;
  isBookmarked: boolean;
  isRead: boolean;
  showTopicBadge?: boolean;
  onOpen: (article: NewsArticle) => void;
  onToggleBookmark: (article: NewsArticle) => void;
  onOpenMenu: (article: NewsArticle) => void;
  onSelectTopic?: (topicLabel: string) => void;
}

function SourceMeta({
  article,
  showTopicBadge,
  onSelectTopic,
}: {
  article: NewsArticle;
  showTopicBadge?: boolean;
  onSelectTopic?: (label: string) => void;
}) {
  const [faviconOk, setFaviconOk] = useState(true);
  const relativeTime = formatRelativeTime(article.publishedAt);
  const faviconUrl = article.sourceDomain
    ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(article.sourceDomain)}&sz=32`
    : "";

  return (
    <div className="flex items-center gap-2 min-w-0 text-[12px] text-[var(--ink-muted)]">
      {faviconUrl && faviconOk ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={faviconUrl}
          alt=""
          width={16}
          height={16}
          loading="lazy"
          onError={() => setFaviconOk(false)}
          className="w-4 h-4 rounded-[4px] shrink-0 object-contain bg-white/90 p-[1px]"
        />
      ) : (
        <span className="w-[15px] h-[15px] rounded-[3px] shrink-0 bg-[var(--surface-subtle)] text-[var(--ink-secondary)] flex items-center justify-center text-[9px] font-bold uppercase">
          {article.source.slice(0, 1)}
        </span>
      )}

      <span className="font-medium text-[var(--ink-secondary)] truncate">
        {article.source}
      </span>

      {relativeTime && (
        <>
          <span aria-hidden="true" className="opacity-50">
            ·
          </span>
          <time
            dateTime={article.publishedAt}
            className="font-mono-meta text-[11px] shrink-0"
          >
            {relativeTime}
          </time>
        </>
      )}

      {showTopicBadge && article.topicLabel && (
        <>
          <span aria-hidden="true" className="opacity-50 hidden sm:inline">
            ·
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectTopic?.(article.topicLabel!);
            }}
            className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--surface-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink)] transition-colors shrink-0"
          >
            {article.topicLabel}
          </button>
        </>
      )}
    </div>
  );
}

export function ArticleCard({
  article,
  preferHero = false,
  isBookmarked,
  isRead,
  showTopicBadge = false,
  onOpen,
  onToggleBookmark,
  onOpenMenu,
  onSelectTopic,
}: ArticleCardProps) {
  const [imageFailed, setImageFailed] = useState(false);

  const hasPhoto = Boolean(article.imageUrl) && !imageFailed;
  const isHero = preferHero && hasPhoto;

  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    // Automatically collapse tiny/broken placeholder images into clean text-only cards
    if (img.naturalWidth < 120 || img.naturalHeight < 80) {
      setImageFailed(true);
    }
  };

  const actionButtons = (
    <div className="flex items-center gap-0.5 shrink-0">
      <button
        type="button"
        aria-label={isBookmarked ? "Hapus dari simpanan" : "Simpan artikel"}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onToggleBookmark(article);
        }}
        className={cn(
          "p-2 rounded-full transition-colors cursor-pointer",
          isBookmarked
            ? "text-[var(--accent)] bg-[var(--accent-soft)]"
            : "text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)]"
        )}
      >
        <Bookmark className={cn("w-4 h-4", isBookmarked && "fill-current")} />
      </button>
      <button
        type="button"
        aria-label="Opsi artikel"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onOpenMenu(article);
        }}
        className="p-2 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)] transition-colors cursor-pointer"
      >
        <MoreHorizontal className="w-4 h-4" />
      </button>
    </div>
  );

  // 1) HERO DISCOVER CARD — Only when we have a crisp, verified photo
  if (isHero) {
    return (
      <article className="group bg-[var(--surface)] border border-[var(--border)] rounded-2xl overflow-hidden shadow-[var(--shadow-card)] transition-colors hover:border-[var(--border-strong)]">
        <a
          href={article.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => onOpen(article)}
          className="block focus:outline-none"
        >
          <div className="relative w-full aspect-[16/9] overflow-hidden bg-[var(--surface-subtle)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={article.imageUrl}
              alt={article.title}
              loading="eager"
              referrerPolicy="no-referrer"
              onError={() => setImageFailed(true)}
              onLoad={handleImageLoad}
              className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
            />
          </div>

          <div className="px-4 pt-4 pb-2 sm:px-5 sm:pt-5">
            {showTopicBadge && article.topicLabel && (
              <span className="inline-block mb-2 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]">
                {article.topicLabel}
              </span>
            )}

            <h2
              className={cn(
                "font-display text-[19px] sm:text-[21px] font-bold leading-[1.32] tracking-[-0.015em] transition-colors",
                isRead
                  ? "text-[var(--ink-secondary)]"
                  : "text-[var(--ink)] group-hover:text-[var(--accent)]"
              )}
            >
              {article.title}
            </h2>

            {article.snippet && (
              <p className="mt-2 text-[14px] leading-[1.6] text-[var(--ink-secondary)] line-clamp-2">
                {article.snippet}
              </p>
            )}
          </div>
        </a>

        <div className="flex items-center justify-between gap-2 px-4 pb-3 pt-1 sm:px-5 sm:pb-4">
          <SourceMeta
            article={article}
            showTopicBadge={false}
            onSelectTopic={onSelectTopic}
          />
          {actionButtons}
        </div>
      </article>
    );
  }

  // 2) COMPACT PHOTO CARD — Clean text left + sharp thumbnail right
  // 3) EDITORIAL TEXT CARD (NO PHOTO) — Full-width balanced card, zero empty boxes!
  return (
    <article className="group bg-[var(--surface)] border border-[var(--border)] rounded-2xl px-4 py-4 sm:px-5 sm:py-4 shadow-[var(--shadow-card)] transition-colors hover:border-[var(--border-strong)]">
      <div className="flex items-start justify-between gap-3.5 sm:gap-4">
        <a
          href={article.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => onOpen(article)}
          className="flex-1 min-w-0 block focus:outline-none"
        >
          <SourceMeta
            article={article}
            showTopicBadge={showTopicBadge}
            onSelectTopic={onSelectTopic}
          />

          <h3
            className={cn(
              "mt-2 font-display font-bold tracking-[-0.012em] transition-colors",
              hasPhoto
                ? "text-[16px] sm:text-[17px] leading-[1.36]"
                : "text-[17px] sm:text-[18px] leading-[1.38]",
              isRead
                ? "text-[var(--ink-secondary)]"
                : "text-[var(--ink)] group-hover:text-[var(--accent)]"
            )}
          >
            {article.title}
          </h3>

          {article.snippet && (
            <p className="mt-1.5 text-[13.5px] leading-[1.58] text-[var(--ink-secondary)] line-clamp-2">
              {article.snippet}
            </p>
          )}
        </a>

        {hasPhoto && (
          <a
            href={article.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onOpen(article)}
            tabIndex={-1}
            aria-hidden="true"
            className="shrink-0 mt-1"
          >
            <div className="w-[88px] h-[88px] sm:w-[116px] sm:h-[84px] rounded-xl overflow-hidden bg-[var(--surface-subtle)] border border-[var(--border)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={article.imageUrl}
                alt=""
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={() => setImageFailed(true)}
                onLoad={handleImageLoad}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
              />
            </div>
          </a>
        )}
      </div>

      <div className="mt-2.5 pt-2 border-t border-[var(--border)]/60 flex items-center justify-between gap-2">
        <a
          href={article.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => onOpen(article)}
          className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] transition-colors"
        >
          <span>Baca sumber</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </a>

        <div className="flex items-center gap-2">
          {showTopicBadge && article.topicLabel && (
            <button
              type="button"
              onClick={() => onSelectTopic?.(article.topicLabel!)}
              className="sm:hidden inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--surface-subtle)] text-[var(--ink-secondary)]"
            >
              {article.topicLabel}
            </button>
          )}
          {actionButtons}
        </div>
      </div>
    </article>
  );
}
