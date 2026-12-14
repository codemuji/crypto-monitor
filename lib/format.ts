const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});

const compact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

/** Prices above $1 read like money; sub-dollar coins need significant digits. */
export function formatPrice(n: number): string {
  if (n >= 1) return usd.format(n);
  return `$${n.toPrecision(4)}`;
}

export function formatCompact(n: number): string {
  return compact.format(n);
}

export function formatPercent(n: number): string {
  return `${n >= 0 ? "+" : ""}${n.toFixed(2)}%`;
}
