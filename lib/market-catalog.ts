import { cacheLife } from "next/cache";
import type { Candle, Coin } from "./types";

const COINGECKO_BASE = "https://api.coingecko.com/api/v3";

type CoinGeckoMarket = {
  id: string;
  symbol: string;
  name: string;
  image: string;
  current_price: number;
  market_cap: number;
  total_volume: number;
  price_change_percentage_24h: number | null;
  sparkline_in_7d?: { price: number[] };
};

function toCoin(raw: CoinGeckoMarket): Coin {
  return {
    id: raw.id,
    symbol: raw.symbol.toUpperCase(),
    name: raw.name,
    imageUrl: raw.image,
    price: raw.current_price,
    change24h: raw.price_change_percentage_24h ?? 0,
    marketCap: raw.market_cap,
    volume24h: raw.total_volume,
    sparkline7d: raw.sparkline_in_7d?.price ?? [],
  };
}

function apiHeaders(): Record<string, string> | undefined {
  const apiKey = process.env.COINGECKO_API_KEY;
  return apiKey ? { "x-cg-demo-api-key": apiKey } : undefined;
}

const RETRY_DELAYS_MS = [500, 1500];

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * CoinGecko calls retry 429s, 5xx and network errors with backoff. Honors
 * Retry-After when the API sends one (capped so a hostile header can't stall
 * a request). After the last attempt the response/error propagates as before.
 */
async function coingecko(path: string): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(`${COINGECKO_BASE}${path}`, {
        headers: apiHeaders(),
      });
      const retryable = res.status === 429 || res.status >= 500;
      if (!retryable || attempt >= RETRY_DELAYS_MS.length) return res;

      const retryAfter = Number(res.headers.get("retry-after"));
      const delay =
        Number.isFinite(retryAfter) && retryAfter > 0
          ? Math.min(retryAfter * 1000, 5000)
          : RETRY_DELAYS_MS[attempt];
      await sleep(delay);
    } catch (err) {
      if (attempt >= RETRY_DELAYS_MS.length) throw err;
      await sleep(RETRY_DELAYS_MS[attempt]);
    }
  }
}

/**
 * Top 100 coins by market cap. Cached for 60s, so one upstream call serves
 * every visitor in that window regardless of traffic.
 */
export async function getMarkets(): Promise<Coin[]> {
  "use cache";
  cacheLife({ stale: 30, revalidate: 60, expire: 300 });

  const res = await coingecko(
    "/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=100&page=1&sparkline=true&price_change_percentage=24h",
  );
  if (!res.ok) throw new Error(`CoinGecko responded ${res.status}`);

  const data = (await res.json()) as CoinGeckoMarket[];
  return data.map(toCoin);
}

export async function getCoin(id: string): Promise<Coin | null> {
  "use cache";
  cacheLife({ stale: 30, revalidate: 60, expire: 300 });

  const res = await coingecko(
    `/coins/markets?vs_currency=usd&ids=${encodeURIComponent(id)}&sparkline=true&price_change_percentage=24h`,
  );
  if (!res.ok) throw new Error(`CoinGecko responded ${res.status}`);

  const data = (await res.json()) as CoinGeckoMarket[];
  return data[0] ? toCoin(data[0]) : null;
}

export async function getCandles(id: string, days: 1 | 7 | 30): Promise<Candle[]> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 300, expire: 900 });

  const res = await coingecko(
    `/coins/${encodeURIComponent(id)}/market_chart?vs_currency=usd&days=${days}`,
  );
  if (!res.ok) throw new Error(`CoinGecko responded ${res.status}`);

  const data = (await res.json()) as { prices: [number, number][] };
  return data.prices.map(([t, p]) => ({ t, p }));
}
