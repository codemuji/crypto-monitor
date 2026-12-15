"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  BinanceFeed,
  binanceSymbol,
  type ConnectionStatus,
} from "./exchange-feed";
import type { Tick } from "./types";

/**
 * Module-level tick store. Each symbol gets its own listener set so a price
 * update re-renders only the rows subscribed to that symbol.
 *
 * Components never talk to the exchange feed directly: they call useTick,
 * which subscribes on mount and unsubscribes on unmount.
 */

const ticks = new Map<string, Tick>();
const tickListeners = new Map<string, Set<() => void>>();
const refCounts = new Map<string, number>();

let status: ConnectionStatus = "connecting";
const statusListeners = new Set<() => void>();

const feed = new BinanceFeed({
  onTick(tick) {
    ticks.set(tick.symbol, tick);
    tickListeners.get(tick.symbol)?.forEach((notify) => notify());
  },
  onStatus(next) {
    if (status === next) return;
    status = next;
    statusListeners.forEach((notify) => notify());
  },
});

function syncStreams() {
  feed.setStreams(new Set(refCounts.keys()));
}

function subscribeToSymbol(symbol: string, notify: () => void): () => void {
  let listeners = tickListeners.get(symbol);
  if (!listeners) {
    listeners = new Set();
    tickListeners.set(symbol, listeners);
  }
  listeners.add(notify);

  const count = (refCounts.get(symbol) ?? 0) + 1;
  refCounts.set(symbol, count);
  if (count === 1) syncStreams();

  return () => {
    listeners.delete(notify);
    const next = (refCounts.get(symbol) ?? 1) - 1;

    if (next <= 0) {
      refCounts.delete(symbol);
      tickListeners.delete(symbol);
      ticks.delete(symbol);
      syncStreams();
    } else {
      refCounts.set(symbol, next);
    }
  };
}

function subscribeToStatus(notify: () => void): () => void {
  statusListeners.add(notify);
  return () => statusListeners.delete(notify);
}

/** Latest tick for a coin, or undefined until the exchange sends one. */
export function useTick(coinSymbol: string): Tick | undefined {
  const symbol = binanceSymbol(coinSymbol);

  const subscribe = useCallback(
    (notify: () => void) => subscribeToSymbol(symbol, notify),
    [symbol],
  );
  const getSnapshot = useCallback(() => ticks.get(symbol), [symbol]);

  return useSyncExternalStore(subscribe, getSnapshot, () => undefined);
}

export function useConnectionStatus(): ConnectionStatus {
  return useSyncExternalStore(
    subscribeToStatus,
    () => status,
    () => "connecting" as ConnectionStatus,
  );
}

/** Low-level subscription for non-React consumers, e.g. the alert engine. */
export function subscribeTick(coinSymbol: string, notify: () => void): () => void {
  return subscribeToSymbol(binanceSymbol(coinSymbol), notify);
}

export function getTick(coinSymbol: string): Tick | undefined {
  return ticks.get(binanceSymbol(coinSymbol));
}

/**
 * Pair-level subscription for the alert engine. Alerts carry a resolved
 * exchange pair ("BTCUSDT") rather than a coin symbol, since the SYMBOLUSDT
 * guess doesn't hold for every coin.
 */
export function subscribePair(pair: string, notify: () => void): () => void {
  return subscribeToSymbol(pair, notify);
}

export function getPair(pair: string): Tick | undefined {
  return ticks.get(pair);
}
