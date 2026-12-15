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

export type Result<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; error: string };

export type AlertDirection = "above" | "below";

export type Alert = {
  id: string;
  coinId: string;
  symbol: string;
  /** Resolved Binance USDT pair (e.g. "BTCUSDT"); null on pre-migration rows. */
  binancePair: string | null;
  direction: AlertDirection;
  targetPrice: number;
  active: boolean;
  triggeredAt: string | null;
  createdAt: string;
};

export type AnalysisSignal = { label: string; detail: string };

export type SuggestedAlert = {
  direction: AlertDirection;
  price: number;
  reason: string;
};

export type MarketAnalysis = {
  summary: string;
  signals: AnalysisSignal[];
  risks: string[];
  suggestedAlerts: SuggestedAlert[];
  generatedAt: string;
  model: string;
};

/** Deep-partial shape emitted while the model is still generating. */
export type PartialAnalysis = {
  summary?: string;
  signals?: { label?: string; detail?: string }[];
  risks?: string[];
  suggestedAlerts?: {
    direction?: AlertDirection;
    price?: number;
    reason?: string;
  }[];
};
