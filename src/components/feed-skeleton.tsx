export function FeedSkeleton() {
  return (
    <div className="space-y-3.5" aria-busy="true" aria-label="Memuat berita">
      {/* Hero skeleton */}
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl overflow-hidden animate-pulse">
        <div className="w-full aspect-[16/9] bg-[var(--surface-subtle)]" />
        <div className="p-4 sm:p-5 space-y-3">
          <div className="h-5 w-4/5 rounded-md bg-[var(--surface-subtle)]" />
          <div className="h-5 w-2/3 rounded-md bg-[var(--surface-subtle)]" />
          <div className="h-3.5 w-1/3 rounded-md bg-[var(--surface-subtle)] pt-1" />
        </div>
      </div>

      {/* Compact & editorial skeletons */}
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-4 sm:p-5 animate-pulse"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 space-y-2.5">
              <div className="h-3 w-28 rounded bg-[var(--surface-subtle)]" />
              <div className="h-4 w-full rounded bg-[var(--surface-subtle)]" />
              <div className="h-4 w-3/4 rounded bg-[var(--surface-subtle)]" />
              <div className="h-3 w-5/6 rounded bg-[var(--surface-subtle)]" />
            </div>
            {i % 2 === 0 && (
              <div className="w-[88px] h-[88px] sm:w-[116px] sm:h-[84px] rounded-xl bg-[var(--surface-subtle)] shrink-0" />
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
