"use client";

import Link from "next/link";
import { formatCompact, formatPercent, formatPrice } from "@/lib/format";
import { useLiveCoin, usePriceFlash } from "@/lib/live";
import type { Coin } from "@/lib/types";
import { Sparkline } from "./sparkline";
import { WatchButton } from "./watch-button";

export function CoinRow({ coin, rank }: { coin: Coin; rank: number }) {
  const { price, change24h, sparkline } = useLiveCoin(coin);
  const priceRef = usePriceFlash<HTMLTableCellElement>(price);
  const up = change24h >= 0;

  return (
    <tr className="border-b border-[var(--border)] last:border-b-0 transition-colors duration-150 hover:bg-[var(--surface-2)]">
      <td className="py-3 pl-4 pr-2 text-[var(--text-muted)]">{rank}</td>
      <td className="py-3 pr-2">
        <Link href={`/coin/${coin.id}`} className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={coin.imageUrl}
            alt=""
            width={24}
            height={24}
            loading="lazy"
            decoding="async"
            className="h-6 w-6 rounded-full"
          />
          <div className="flex flex-col leading-tight">
            <span className="font-medium">{coin.name}</span>
            <span className="text-xs text-[var(--text-muted)]">{coin.symbol}</span>
          </div>
        </Link>
      </td>
      <td ref={priceRef} className="price-cell py-3 pr-2 text-right font-mono tabular-nums">
        {formatPrice(price)}
      </td>
      <td
        className={`py-3 pr-2 text-right font-mono tabular-nums ${
          up ? "text-[var(--up)]" : "text-[var(--down)]"
        }`}
      >
        {formatPercent(change24h)}
      </td>
      <td className="hidden py-3 pr-2 text-right md:table-cell">
        <div className="flex justify-end">
          <Sparkline data={sparkline} />
        </div>
      </td>
      <td className="hidden py-3 pr-2 text-right font-mono tabular-nums text-[var(--text-muted)] sm:table-cell">
        {formatCompact(coin.marketCap)}
      </td>
      <td className="hidden py-3 pr-2 text-right font-mono tabular-nums text-[var(--text-muted)] lg:table-cell">
        {formatCompact(coin.volume24h)}
      </td>
      <td className="py-3 pr-4">
        <WatchButton coinId={coin.id} symbol={coin.symbol} />
      </td>
    </tr>
  );
}

export function CoinRowSkeleton({ rank }: { rank: number }) {
  return (
    <tr className="border-b border-[var(--border)] last:border-b-0">
      <td className="py-3 pl-4 pr-2 text-[var(--text-muted)]">{rank}</td>
      <td className="py-3 pr-2">
        <div className="flex items-center gap-3">
          <div className="h-6 w-6 animate-pulse rounded-full bg-[var(--surface-2)]" />
          <div className="flex flex-col gap-1.5">
            <div className="h-3 w-24 animate-pulse rounded bg-[var(--surface-2)]" />
            <div className="h-2.5 w-10 animate-pulse rounded bg-[var(--surface-2)]" />
          </div>
        </div>
      </td>
      <td className="py-3 pr-2">
        <div className="ml-auto h-3 w-20 animate-pulse rounded bg-[var(--surface-2)]" />
      </td>
      <td className="py-3 pr-2">
        <div className="ml-auto h-3 w-12 animate-pulse rounded bg-[var(--surface-2)]" />
      </td>
      <td className="hidden py-3 pr-2 md:table-cell">
        <div className="ml-auto h-8 w-24 animate-pulse rounded bg-[var(--surface-2)]" />
      </td>
      <td className="hidden py-3 pr-2 sm:table-cell">
        <div className="ml-auto h-3 w-16 animate-pulse rounded bg-[var(--surface-2)]" />
      </td>
      <td className="hidden py-3 pr-2 lg:table-cell">
        <div className="ml-auto h-3 w-16 animate-pulse rounded bg-[var(--surface-2)]" />
      </td>
      <td className="py-3 pr-4">
        <div className="h-4 w-4 animate-pulse rounded bg-[var(--surface-2)]" />
      </td>
    </tr>
  );
}
