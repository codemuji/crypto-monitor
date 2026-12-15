"use client";

import Link from "next/link";
import { formatCompact, formatPercent, formatPrice } from "@/lib/format";
import { useLiveCoin, usePriceFlash } from "@/lib/live";
import type { Coin } from "@/lib/types";
import { WatchButton } from "./watch-button";

export function CoinCard({ coin }: { coin: Coin }) {
  const { price, change24h } = useLiveCoin(coin);
  const priceRef = usePriceFlash<HTMLSpanElement>(price);
  const up = change24h >= 0;

  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <Link href={`/coin/${coin.id}`} className="flex min-w-0 flex-1 items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={coin.imageUrl}
          alt=""
          width={28}
          height={28}
          loading="lazy"
          decoding="async"
          className="h-7 w-7 shrink-0 rounded-full"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="truncate font-medium">{coin.name}</span>
            <span
              ref={priceRef}
              className="price-cell shrink-0 rounded px-1 font-mono text-sm tabular-nums"
            >
              {formatPrice(price)}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="truncate text-xs text-[var(--text-muted)]">
              {coin.symbol} · {formatCompact(coin.marketCap)}
            </span>
            <span
              className={`shrink-0 font-mono text-xs tabular-nums ${
                up ? "text-[var(--up)]" : "text-[var(--down)]"
              }`}
            >
              {formatPercent(change24h)}
            </span>
          </div>
        </div>
      </Link>
      <WatchButton coinId={coin.id} symbol={coin.symbol} />
    </li>
  );
}

export function CoinCardSkeleton() {
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <div className="h-7 w-7 animate-pulse rounded-full bg-[var(--surface-2)]" />
      <div className="flex-1 space-y-2">
        <div className="flex justify-between">
          <div className="h-3 w-24 animate-pulse rounded bg-[var(--surface-2)]" />
          <div className="h-3 w-16 animate-pulse rounded bg-[var(--surface-2)]" />
        </div>
        <div className="flex justify-between">
          <div className="h-2.5 w-16 animate-pulse rounded bg-[var(--surface-2)]" />
          <div className="h-2.5 w-10 animate-pulse rounded bg-[var(--surface-2)]" />
        </div>
      </div>
    </li>
  );
}
