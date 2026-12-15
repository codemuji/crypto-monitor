import { cacheLife } from "next/cache";

/**
 * Server-only: knows how coin symbols map to Binance spot pairs.
 *
 * The client feed assumes "SYMBOLUSDT" everywhere, which is wrong for coins
 * whose ticker differs on Binance (renames, scaled pairs like 1000-prefixed
 * assets). Alerts resolve the real pair once at creation and store it, so a
 * coin with no Binance market fails loudly instead of silently never ticking.
 */

const BINANCE_API = "https://api.binance.com/api/v3";

type ExchangeSymbol = {
  symbol: string;
  baseAsset: string;
  quoteAsset: string;
  status: string;
  isSpotTradingAllowed?: boolean;
};

async function getUsdtSymbols(): Promise<ExchangeSymbol[]> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 3600, expire: 86400 });

  const res = await fetch(`${BINANCE_API}/exchangeInfo`);
  if (!res.ok) {
    throw new Error(`Binance exchangeInfo responded ${res.status}`);
  }

  const data = (await res.json()) as { symbols: ExchangeSymbol[] };
  return data.symbols.filter(
    (s) =>
      s.status === "TRADING" &&
      s.quoteAsset === "USDT" &&
      s.isSpotTradingAllowed !== false,
  );
}

/**
 * Resolve a coin symbol (e.g. CoinGecko's "BTC") to a trading Binance USDT
 * pair ("BTCUSDT"). Returns null when no suitable market exists.
 *
 * Scaled pairs like 1000SATSUSDT are deliberately not matched: their price is
 * per 1000 units, which would silently skew alert targets.
 */
export async function resolveUsdtPair(
  assetSymbol: string,
): Promise<string | null> {
  const wanted = assetSymbol.toUpperCase();
  const symbols = await getUsdtSymbols();

  const direct = symbols.find((s) => s.symbol === `${wanted}USDT`);
  if (direct) return direct.symbol;

  // Base-asset fallback for renamed/rebranded tickers; the pair price is
  // still quoted per single unit of the asset.
  const byBase = symbols.find((s) => s.baseAsset.toUpperCase() === wanted);
  return byBase?.symbol ?? null;
}

/** Latest prices for a set of Binance pairs, keyed by pair symbol. */
export async function fetchPrices(
  pairs: string[],
): Promise<Map<string, number>> {
  const prices = new Map<string, number>();
  const CHUNK = 50;

  for (let i = 0; i < pairs.length; i += CHUNK) {
    const chunk = pairs.slice(i, i + CHUNK);
    const res = await fetch(
      `${BINANCE_API}/ticker/price?symbols=${encodeURIComponent(JSON.stringify(chunk))}`,
    );
    if (!res.ok) {
      throw new Error(`Binance ticker responded ${res.status}`);
    }
    const data = (await res.json()) as { symbol: string; price: string }[];
    for (const row of data) {
      const price = Number(row.price);
      if (Number.isFinite(price)) prices.set(row.symbol, price);
    }
  }

  return prices;
}
