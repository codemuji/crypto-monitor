"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import type { WatchlistItem } from "./types";

/**
 * Tiny client store for the signed-in user's watchlist. Module-level so every
 * star button and filter shares one copy; components subscribe via
 * useSyncExternalStore and see optimistic updates immediately.
 */

let ids: Set<string> | null = null;
let loading = false;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

async function ensureLoaded() {
  if (ids || loading) return;
  loading = true;
  try {
    const res = await fetch("/api/watchlist");
    if (res.status === 401) {
      // Signed out: empty watchlist, toggling will redirect to /login.
      ids = new Set();
      notify();
      return;
    }
    if (!res.ok) return; // keep null so a later mount retries
    const items = (await res.json()) as WatchlistItem[];
    ids = new Set(items.map((item) => item.coinId));
    notify();
  } catch {
    // network error: retry on next mount
  } finally {
    loading = false;
  }
}

export function useWatchlist() {
  const router = useRouter();

  const snapshot = useSyncExternalStore(
    subscribe,
    () => ids,
    () => null,
  );

  useEffect(() => {
    void ensureLoaded();
  }, []);

  const toggle = useCallback(async (coin: { coinId: string; symbol: string }) => {
    if (!ids) {
      router.push("/login");
      return;
    }

    const wasWatched = ids.has(coin.coinId);
    const previous = ids;
    const next = new Set(ids);
    if (wasWatched) next.delete(coin.coinId);
    else next.add(coin.coinId);
    ids = next;
    notify();

    try {
      const res = wasWatched
        ? await fetch(`/api/watchlist?coinId=${encodeURIComponent(coin.coinId)}`, {
            method: "DELETE",
          })
        : await fetch("/api/watchlist", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(coin),
          });

      if (res.status === 401) {
        router.push("/login");
        return;
      }
      if (!res.ok) {
        ids = previous;
        notify();
      }
    } catch {
      ids = previous;
      notify();
    }
  }, [router]);

  return { ids: snapshot, toggle };
}
