"use client";

import { useWatchlist } from "@/lib/watchlist-store";

export function WatchButton({
  coinId,
  symbol,
}: {
  coinId: string;
  symbol: string;
}) {
  const { ids, toggle } = useWatchlist();
  const watched = ids?.has(coinId) ?? false;

  return (
    <button
      type="button"
      aria-pressed={watched}
      aria-label={watched ? `Remove ${symbol} from watchlist` : `Add ${symbol} to watchlist`}
      onClick={() => void toggle({ coinId, symbol })}
      className="rounded-md p-1.5 text-[var(--text-muted)] transition-[transform,color] duration-150 ease-[var(--ease-out)] hover:text-[var(--text)] active:scale-90"
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill={watched ? "var(--accent)" : "none"}
        stroke={watched ? "var(--accent)" : "currentColor"}
        strokeWidth="1.8"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />
      </svg>
    </button>
  );
}
