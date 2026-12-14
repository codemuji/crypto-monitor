import type { Tick } from "./types";

export type ConnectionStatus = "connecting" | "live" | "reconnecting";

export type ExchangeFeed = {
  setStreams(streams: Set<string>): void;
};

type FeedHandlers = {
  onTick: (tick: Tick) => void;
  onStatus: (status: ConnectionStatus) => void;
};

const WS_URL = "wss://stream.binance.com:443/ws";

/** CoinGecko asset symbol -> Binance spot pair, e.g. "BTC" -> "BTCUSDT". */
export function binanceSymbol(asset: string): string {
  return `${asset.toUpperCase()}USDT`;
}

/**
 * Exchange pair -> Binance stream name, e.g. "BTCUSDT" -> "btcusdt@ticker".
 * Binance silently accepts unknown stream names, so getting this wrong means
 * a "connected" socket that never delivers a single tick.
 */
function streamName(symbol: string): string {
  return `${symbol.toLowerCase()}@ticker`;
}

/**
 * Binance spot ticker feed over one WebSocket connection.
 *
 * Hides the exchange: URL, subscribe/unsubscribe protocol, message shape,
 * reconnection with exponential backoff. This is the only module that knows
 * Binance exists; a Coinbase adapter can implement ExchangeFeed later.
 */
export class BinanceFeed implements ExchangeFeed {
  private ws: WebSocket | null = null;
  private desired = new Set<string>();
  private active = new Set<string>();
  private handlers: FeedHandlers;
  private attempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private msgId = 0;

  constructor(handlers: FeedHandlers) {
    this.handlers = handlers;
  }

  setStreams(streams: Set<string>) {
    this.desired = new Set(streams);

    if (
      !this.ws ||
      this.ws.readyState === WebSocket.CLOSED ||
      this.ws.readyState === WebSocket.CLOSING
    ) {
      this.connect();
      return;
    }

    if (this.ws.readyState === WebSocket.OPEN) this.diff();
  }

  private connect() {
    this.handlers.onStatus(this.attempts > 0 ? "reconnecting" : "connecting");

    const ws = new WebSocket(WS_URL);
    this.ws = ws;

    ws.onopen = () => {
      this.attempts = 0;
      this.active = new Set();
      this.handlers.onStatus("live");
      this.diff();
    };

    ws.onmessage = (event) => {
      let msg: { e?: string; s?: string; c?: string; P?: string; E?: number };
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }
      if (msg.e !== "24hrTicker" || !msg.s) return;

      this.handlers.onTick({
        symbol: msg.s,
        price: Number.parseFloat(msg.c ?? "0"),
        change24h: Number.parseFloat(msg.P ?? "0"),
        ts: msg.E ?? Date.now(),
      });
    };

    ws.onclose = () => {
      this.active = new Set();
      this.scheduleReconnect();
    };

    ws.onerror = () => ws.close();
  }

  private diff() {
    const toAdd = [...this.desired].filter((s) => !this.active.has(s));
    const toRemove = [...this.active].filter((s) => !this.desired.has(s));

    if (toAdd.length) this.send("SUBSCRIBE", toAdd.map(streamName));
    if (toRemove.length) this.send("UNSUBSCRIBE", toRemove.map(streamName));

    this.active = new Set(this.desired);
  }

  private send(method: "SUBSCRIBE" | "UNSUBSCRIBE", streams: string[]) {
    this.ws?.send(JSON.stringify({ method, params: streams, id: ++this.msgId }));
  }

  private scheduleReconnect() {
    this.handlers.onStatus("reconnecting");
    if (this.reconnectTimer) return;

    const delay = Math.min(1000 * 2 ** this.attempts, 15000) + Math.random() * 500;
    this.attempts++;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delay);
  }
}
