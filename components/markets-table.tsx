"use client";

import { useEffect, useMemo, useState } from "react";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { useWatchlist } from "@/lib/watchlist-store";
import type { Coin } from "@/lib/types";
import { CoinCard, CoinCardSkeleton } from "./coin-card";
import { CoinRow, CoinRowSkeleton } from "./coin-row";

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; coins: Coin[] };

type SortKey = "marketCap" | "changeDesc" | "changeAsc" | "priceDesc";

const PAGE_SIZE = 25;

const SORTERS: Record<SortKey, (a: Coin, b: Coin) => number> = {
  marketCap: (a, b) => b.marketCap - a.marketCap,
  changeDesc: (a, b) => b.change24h - a.change24h,
  changeAsc: (a, b) => a.change24h - b.change24h,
  priceDesc: (a, b) => b.price - a.price,
};

export function MarketsTable() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "watchlist">("all");
  const [sort, setSort] = useState<SortKey>("marketCap");
  const [page, setPage] = useState(1);

  const debouncedQuery = useDebouncedValue(query, 300);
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

  const filtered = useMemo(() => {
    const coins = state.status === "ready" ? state.coins : [];
    const q = debouncedQuery.trim().toLowerCase();
    return coins
      .filter((coin) => filter === "all" || ids?.has(coin.id))
      .filter(
        (coin) =>
          !q ||
          coin.name.toLowerCase().includes(q) ||
          coin.symbol.toLowerCase().includes(q),
      )
      .sort(SORTERS[sort]);
  }, [state, filter, ids, debouncedQuery, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const start = (currentPage - 1) * PAGE_SIZE;
  const visible = filtered.slice(start, start + PAGE_SIZE);

  function changeFilter(next: "all" | "watchlist") {
    setFilter(next);
    setPage(1);
  }

  function changeSort(next: SortKey) {
    setSort(next);
    setPage(1);
  }

  return (
    <section aria-busy={state.status === "loading"}>
      {/* Toolbar: search (debounced), filter, sort */}
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
        <label className="relative w-full sm:max-w-xs">
          <span className="sr-only">Search coins</span>
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder="Search coins…"
            className="h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-sm outline-none transition-colors duration-150 placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]"
          />
        </label>

        <div className="flex items-center gap-1" role="group" aria-label="Filter markets">
          {(["all", "watchlist"] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={filter === option}
              onClick={() => changeFilter(option)}
              className={`h-9 rounded-md px-3 text-xs font-medium capitalize transition-colors duration-150 ${
                filter === option
                  ? "bg-[var(--surface-2)] text-[var(--text)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text)]"
              }`}
            >
              {option}
            </button>
          ))}
        </div>

        <select
          value={sort}
          onChange={(event) => changeSort(event.target.value as SortKey)}
          aria-label="Sort markets"
          className="h-9 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-xs text-[var(--text-muted)] outline-none focus:border-[var(--accent)] sm:ml-auto"
        >
          <option value="marketCap">Market cap</option>
          <option value="changeDesc">24h gainers</option>
          <option value="changeAsc">24h losers</option>
          <option value="priceDesc">Price</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
        {state.status === "loading" && (
          <>
            <ul className="divide-y divide-[var(--border)] md:hidden">
              {Array.from({ length: 8 }).map((_, i) => (
                <CoinCardSkeleton key={i} />
              ))}
            </ul>
            <table className="hidden w-full border-collapse text-sm md:table">
              <thead>
                <tr className="border-b border-[var(--border)] text-left text-xs uppercase tracking-wider text-[var(--text-muted)]">
                  <th className="w-10 py-3 pl-4 pr-2 font-medium">#</th>
                  <th className="py-3 pr-2 font-medium">Coin</th>
                  <th className="w-36 py-3 pr-2 text-right font-medium">Price</th>
                  <th className="w-24 py-3 pr-2 text-right font-medium">24h</th>
                  <th className="w-28 py-3 pr-2 text-right font-medium">7d</th>
                  <th className="w-32 py-3 pr-2 text-right font-medium">Market cap</th>
                  <th className="w-32 py-3 pr-2 text-right font-medium">Volume (24h)</th>
                  <th className="w-12 py-3 pr-4 font-medium">
                    <span className="sr-only">Watchlist</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: 10 }).map((_, i) => (
                  <CoinRowSkeleton key={i} rank={i + 1} />
                ))}
              </tbody>
            </table>
          </>
        )}

        {state.status === "error" && (
          <div className="px-4 py-16 text-center">
            <p className="text-[var(--text-muted)]">
              Could not load markets. {state.message}
            </p>
            <button
              onClick={retry}
              className="mt-4 rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white transition-transform duration-150 ease-[var(--ease-out)] active:scale-[0.97]"
            >
              Try again
            </button>
          </div>
        )}

        {state.status === "ready" &&
          (visible.length === 0 ? (
            <div className="px-4 py-16 text-center text-[var(--text-muted)]">
              {filter === "watchlist"
                ? "No coins in your watchlist yet. Star a coin to add it."
                : query
                  ? `No coins match “${query}”.`
                  : "No markets to show."}
            </div>
          ) : (
            <>
              <ul className="divide-y divide-[var(--border)] md:hidden">
                {visible.map((coin) => (
                  <CoinCard key={coin.id} coin={coin} />
                ))}
              </ul>
              <div className="hidden md:block">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border)] text-left text-xs uppercase tracking-wider text-[var(--text-muted)]">
                      <th className="w-10 py-3 pl-4 pr-2 font-medium">#</th>
                      <th className="py-3 pr-2 font-medium">Coin</th>
                      <th className="w-36 py-3 pr-2 text-right font-medium">Price</th>
                      <th className="w-24 py-3 pr-2 text-right font-medium">24h</th>
                      <th className="w-28 py-3 pr-2 text-right font-medium">7d</th>
                      <th className="w-32 py-3 pr-2 text-right font-medium">Market cap</th>
                      <th className="w-32 py-3 pr-2 text-right font-medium">Volume (24h)</th>
                      <th className="w-12 py-3 pr-4 font-medium">
                        <span className="sr-only">Watchlist</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((coin, i) => (
                      <CoinRow key={coin.id} coin={coin} rank={start + i + 1} />
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ))}
      </div>

      {state.status === "ready" && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
          <span className="tabular-nums">
            Showing {filtered.length === 0 ? 0 : start + 1}–
            {Math.min(start + PAGE_SIZE, filtered.length)} of {filtered.length}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={currentPage === 1}
              onClick={() => setPage(currentPage - 1)}
              className="h-8 rounded-md border border-[var(--border)] px-3 transition-transform duration-150 ease-[var(--ease-out)] active:scale-[0.97] disabled:opacity-40"
            >
              Prev
            </button>
            <span className="px-2 tabular-nums">
              Page {currentPage} of {totalPages}
            </span>
            <button
              type="button"
              disabled={currentPage === totalPages}
              onClick={() => setPage(currentPage + 1)}
              className="h-8 rounded-md border border-[var(--border)] px-3 transition-transform duration-150 ease-[var(--ease-out)] active:scale-[0.97] disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
