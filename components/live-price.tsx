"use client";

import { formatPercent, formatPrice } from "@/lib/format";
import { useTick } from "@/lib/tick-store";
import type { Coin } from "@/lib/types";

export function LivePrice({ coin }: { coin: Coin }) {
  const tick = useTick(coin.symbol);
  const price = tick?.price ?? coin.price;
  const change = tick?.change24h ?? coin.change24h;
  const up = change >= 0;

  return (
    <div className="mt-6 flex items-baseline gap-3">
      <span className="font-mono text-3xl font-semibold tabular-nums sm:text-4xl">
        {formatPrice(price)}
      </span>
      <span
        className={`font-mono text-sm tabular-nums ${
          up ? "text-[var(--up)]" : "text-[var(--down)]"
        }`}
      >
        {formatPercent(change)}
      </span>
    </div>
  );
}
