"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { formatCompact, formatPercent, formatPrice } from "@/lib/format";
import { useTick } from "@/lib/tick-store";
import { useWatchlist } from "@/lib/watchlist-store";
import type { Coin } from "@/lib/types";
import { Sparkline } from "./sparkline";
import { WatchButton } from "./watch-button";

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; coins: Coin[] };

export function MarketsTable() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [filter, setFilter] = useState<"all" | "watchlist">("all");
  const { ids } = useWatchlist();

  useEffect(() => {
    let ignore = false;

    async function fetchMarkets() {
      try {
        const res = await fetch("/api/markets");
        if (!res.ok) throw new Error(`Request failed (${res.status})`);
        const coins = (await res.json()) as Coin[];
        if (!ignore) setState({ status: "ready", coins });
      } catch (err) {
        if (!ignore) {
          setState({
            status: "error",
            message: err instanceof Error ? err.message : "Something went wrong",
          });
        }
      }
    }

    void fetchMarkets();
    // Refresh the REST snapshot (sparkline baseline, market cap, volume) every
    // minute; live ticks keep the tail moving in between.
    const timer = setInterval(() => void fetchMarkets(), 60_000);
    return () => {
      ignore = true;
      clearInterval(timer);
    };
  }, [attempt]);

  function retry() {
    setState({ status: "loading" });
    setAttempt((n) => n + 1);
  }

  const visibleCoins =
    state.status === "ready"
      ? state.coins.filter((coin) => filter === "all" || ids?.has(coin.id))
      : [];

  return (
    <section aria-busy={state.status === "loading"}>
      <div className="mb-3 flex items-center gap-1" role="group" aria-label="Filter markets">
        {(["all", "watchlist"] as const).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={filter === option}
            onClick={() => setFilter(option)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors duration-150 ${
              filter === option
                ? "bg-[var(--surface-2)] text-[var(--text)]"
                : "text-[var(--text-muted)] hover:text-[var(--text)]"
            }`}
          >
            {option}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface)]">
        <table className="w-full min-w-[680px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-[var(--border)] text-left text-xs uppercase tracking-wider text-[var(--text-muted)]">
              <th className="sticky top-0 w-10 py-3 pl-4 pr-2 font-medium">#</th>
              <th className="sticky top-0 py-3 pr-2 font-medium">Coin</th>
              <th className="sticky top-0 w-36 py-3 pr-2 text-right font-medium">Price</th>
              <th className="sticky top-0 w-24 py-3 pr-2 text-right font-medium">24h</th>
              <th className="sticky top-0 hidden w-28 py-3 pr-2 text-right font-medium md:table-cell">
                7d
              </th>
              <th className="sticky top-0 hidden w-32 py-3 pr-2 text-right font-medium sm:table-cell">
                Market cap
              </th>
              <th className="sticky top-0 hidden w-32 py-3 pr-2 text-right font-medium lg:table-cell">
                Volume (24h)
              </th>
              <th className="sticky top-0 w-12 py-3 pr-4 font-medium">
                <span className="sr-only">Watchlist</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {state.status === "loading" &&
              Array.from({ length: 10 }).map((_, i) => <SkeletonRow key={i} rank={i + 1} />)}

            {state.status === "error" && (
              <tr>
                <td colSpan={8} className="px-4 py-16 text-center">
                  <p className="text-[var(--text-muted)]">
                    Could not load markets. {state.message}
                  </p>
                  <button
                    onClick={retry}
                    className="mt-4 rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white transition-transform duration-150 ease-[var(--ease-out)] active:scale-[0.97]"
                  >
                    Try again
                  </button>
                </td>
              </tr>
            )}

            {state.status === "ready" && visibleCoins.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-16 text-center text-[var(--text-muted)]">
                  {filter === "watchlist"
                    ? "No coins in your watchlist yet. Star a coin to add it."
                    : "No markets to show."}
                </td>
              </tr>
            )}

            {state.status === "ready" &&
              visibleCoins.map((coin, i) => <CoinRow key={coin.id} coin={coin} rank={i + 1} />)}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function CoinRow({ coin, rank }: { coin: Coin; rank: number }) {
  const tick = useTick(coin.symbol);
  const price = tick?.price ?? coin.price;
  const change = tick?.change24h ?? coin.change24h;
  const up = change >= 0;

  // Let the 7d shape breathe: replace the last point with the live price so the
  // tail follows the ticker without growing the series.
  const sparkline =
    tick && coin.sparkline7d.length > 0
      ? [...coin.sparkline7d.slice(0, -1), tick.price]
      : coin.sparkline7d;

  const priceCell = useRef<HTMLTableCellElement>(null);
  const previousPrice = useRef(price);

  useEffect(() => {
    if (price === previousPrice.current) return;

    const direction = price > previousPrice.current ? "up" : "down";
    previousPrice.current = price;

    const el = priceCell.current;
    if (!el) return;

    el.dataset.flash = direction;
    const timer = setTimeout(() => {
      delete el.dataset.flash;
    }, 220);
    return () => clearTimeout(timer);
  }, [price]);

  return (
    <tr className="border-b border-[var(--border)] last:border-b-0 transition-colors duration-150 hover:bg-[var(--surface-2)]">
      <td className="py-3 pl-4 pr-2 text-[var(--text-muted)]">{rank}</td>
      <td className="py-3 pr-2">
        <Link href={`/coin/${coin.id}`} className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={coin.imageUrl} alt="" width={24} height={24} className="h-6 w-6 rounded-full" />
          <div className="flex flex-col leading-tight">
            <span className="font-medium">{coin.name}</span>
            <span className="text-xs text-[var(--text-muted)]">{coin.symbol}</span>
          </div>
        </Link>
      </td>
      <td
        ref={priceCell}
        className="price-cell py-3 pr-2 text-right font-mono tabular-nums"
      >
        {formatPrice(price)}
      </td>
      <td
        className={`py-3 pr-2 text-right font-mono tabular-nums ${
          up ? "text-[var(--up)]" : "text-[var(--down)]"
        }`}
      >
        {formatPercent(change)}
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

function SkeletonRow({ rank }: { rank: number }) {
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
      <td className="hidden py-3 pr-4 lg:table-cell">
        <div className="ml-auto h-3 w-16 animate-pulse rounded bg-[var(--surface-2)]" />
      </td>
      <td className="py-3 pr-4">
        <div className="h-4 w-4 animate-pulse rounded bg-[var(--surface-2)]" />
      </td>
    </tr>
  );
}
