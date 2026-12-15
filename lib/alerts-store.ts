"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { binanceSymbol } from "./exchange-feed";
import { shouldTrigger } from "./alert-rules";
import { formatPrice } from "./format";
import { getPair, subscribePair } from "./tick-store";
import type { Alert, AlertDirection } from "./types";

/**
 * Client alert engine. Watches live ticks for symbols with active alerts,
 * evaluates crossings with the pure shouldTrigger rule, and fires once
 * (one-shot: the alert deactivates, the user can re-arm it).
 *
 * Alerts are checked only while the app is open. Server-side checking is a
 * later addition behind the same API.
 */

let alerts: Alert[] | null = null;
let loading = false;

const listeners = new Set<() => void>();
const lastPrices = new Map<string, number>();
const watched = new Map<string, () => void>();

/**
 * The exchange pair an alert listens to: the pair resolved at creation, or
 * the SYMBOLUSDT guess for rows created before pairs were stored.
 */
function pairOf(alert: Alert): string {
  return alert.binancePair ?? binanceSymbol(alert.symbol);
}

function notify() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function syncSubscriptions() {
  const needed = new Set(
    (alerts ?? []).filter((alert) => alert.active).map(pairOf),
  );

  for (const pair of needed) {
    if (watched.has(pair)) continue;
    watched.set(
      pair,
      subscribePair(pair, () => evaluate(pair)),
    );
  }

  for (const [pair, unsubscribe] of watched) {
    if (needed.has(pair)) continue;
    unsubscribe();
    watched.delete(pair);
    lastPrices.delete(pair);
  }
}

function replace(next: Alert[]) {
  alerts = next;
  notify();
  syncSubscriptions();
}

function fire(alert: Alert, price: number) {
  replace(
    (alerts ?? []).map((a) =>
      a.id === alert.id
        ? { ...a, active: false, triggeredAt: new Date().toISOString() }
        : a,
    ),
  );

  void fetch("/api/alerts", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: alert.id, active: false }),
  });

  const title = `${alert.symbol}: ${alert.direction} ${formatPrice(alert.targetPrice)}`;
  const body = `Now ${formatPrice(price)}`;

  toast(title, { description: body });

  if (
    typeof Notification !== "undefined" &&
    Notification.permission === "granted" &&
    document.hidden
  ) {
    new Notification(title, { body });
  }
}

function evaluate(pair: string) {
  const tick = getPair(pair);
  if (!tick) return;

  const previous = lastPrices.get(pair) ?? null;
  lastPrices.set(pair, tick.price);

  if (previous === null) return;

  for (const alert of alerts ?? []) {
    if (!alert.active || pairOf(alert) !== pair) continue;
    if (!shouldTrigger(previous, tick.price, alert.direction, alert.targetPrice)) {
      continue;
    }
    fire(alert, tick.price);
  }
}

async function ensureLoaded() {
  if (alerts || loading) return;
  loading = true;
  try {
    const res = await fetch("/api/alerts");
    if (res.status === 401) {
      replace([]);
      return;
    }
    if (!res.ok) return;
    replace((await res.json()) as Alert[]);
  } catch {
    // network error: retry on next mount
  } finally {
    loading = false;
  }
}

export function useAlerts() {
  const router = useRouter();

  const snapshot = useSyncExternalStore(
    subscribe,
    () => alerts,
    () => null,
  );

  useEffect(() => {
    void ensureLoaded();
  }, []);

  const create = useCallback(
    async (input: {
      coinId: string;
      symbol: string;
      direction: AlertDirection;
      targetPrice: number;
    }) => {
      if (!alerts) {
        router.push("/login");
        return;
      }

      // Browsers only allow this during a user gesture, so ask when the
      // user creates an alert rather than on page load.
      if (typeof Notification !== "undefined" && Notification.permission === "default") {
        void Notification.requestPermission();
      }

      const tempId = `temp-${Date.now()}`;
      const optimistic: Alert = {
        id: tempId,
        coinId: input.coinId,
        symbol: input.symbol,
        binancePair: null,
        direction: input.direction,
        targetPrice: input.targetPrice,
        active: true,
        triggeredAt: null,
        createdAt: new Date().toISOString(),
      };
      replace([...(alerts ?? []), optimistic]);

      try {
        const res = await fetch("/api/alerts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        });
        if (res.status === 401) {
          router.push("/login");
          return;
        }
        if (!res.ok) {
          const body = (await res.json().catch(() => null)) as {
            error?: string;
          } | null;
          throw new Error(body?.error ?? `Request failed (${res.status})`);
        }

        const saved = (await res.json()) as Alert;
        replace((alerts ?? []).map((a) => (a.id === tempId ? saved : a)));
      } catch (err) {
        replace((alerts ?? []).filter((a) => a.id !== tempId));
        toast.error(
          err instanceof Error ? err.message : "Could not create alert",
        );
      }
    },
    [router],
  );

  const setActive = useCallback(async (id: string, active: boolean) => {
    const previous = alerts ?? [];
    replace(
      previous.map((a) =>
        a.id === id
          ? { ...a, active, triggeredAt: active ? null : a.triggeredAt }
          : a,
      ),
    );

    try {
      const res = await fetch("/api/alerts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, active }),
      });
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
    } catch {
      replace(previous);
      toast.error("Could not update alert");
    }
  }, []);

  const remove = useCallback(async (id: string) => {
    const previous = alerts ?? [];
    replace(previous.filter((a) => a.id !== id));

    try {
      const res = await fetch(`/api/alerts?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
    } catch {
      replace(previous);
      toast.error("Could not delete alert");
    }
  }, []);

  return { alerts: snapshot, create, setActive, remove };
}
