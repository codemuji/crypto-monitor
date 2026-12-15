"use client";

import { useEffect, useRef } from "react";
import { useTick } from "./tick-store";
import type { Coin } from "./types";

/**
 * Live values for one coin: REST snapshot until the exchange sends a tick,
 * then the tick. The sparkline tail follows the live price too.
 */
export function useLiveCoin(coin: Coin) {
  const tick = useTick(coin.symbol);

  return {
    price: tick?.price ?? coin.price,
    change24h: tick?.change24h ?? coin.change24h,
    sparkline:
      tick && coin.sparkline7d.length > 0
        ? [...coin.sparkline7d.slice(0, -1), tick.price]
        : coin.sparkline7d,
  };
}

/**
 * Flashes an element's background when the price changes, using a CSS
 * transition (interruptible by the next tick) and the `data-flash` attribute.
 */
export function usePriceFlash<T extends HTMLElement>(price: number) {
  const ref = useRef<T | null>(null);
  const previous = useRef(price);

  useEffect(() => {
    if (price === previous.current) return;

    const direction = price > previous.current ? "up" : "down";
    previous.current = price;

    const el = ref.current;
    if (!el) return;

    el.dataset.flash = direction;
    const timer = setTimeout(() => {
      delete el.dataset.flash;
    }, 220);
    return () => clearTimeout(timer);
  }, [price]);

  return ref;
}
