export type Coin = {
  id: string;
  symbol: string;
  name: string;
  imageUrl: string;
  price: number;
  change24h: number;
  marketCap: number;
  volume24h: number;
  sparkline7d: number[];
};

export type Tick = {
  symbol: string;
  price: number;
  change24h: number;
  ts: number;
};

export type WatchlistItem = {
  id: string;
  coinId: string;
  symbol: string;
  sortOrder: number;
};

export type Candle = {
  /** Unix ms timestamp. */
  t: number;
  /** USD price. */
  p: number;
};
