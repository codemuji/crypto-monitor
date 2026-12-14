import { NextResponse } from "next/server";
import {
  addToWatchlist,
  listWatchlist,
  removeFromWatchlist,
} from "@/lib/watchlist";

export async function GET() {
  const result = await listWatchlist();
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json(result.data);
}

export async function POST(request: Request) {
  let body: { coinId?: unknown; symbol?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const coinId = typeof body.coinId === "string" ? body.coinId : null;
  const symbol = typeof body.symbol === "string" ? body.symbol : null;
  if (!coinId || !symbol) {
    return NextResponse.json(
      { error: "coinId and symbol are required" },
      { status: 400 },
    );
  }

  const result = await addToWatchlist(coinId, symbol);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ ok: true }, { status: 201 });
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const coinId = searchParams.get("coinId");
  if (!coinId) {
    return NextResponse.json({ error: "coinId is required" }, { status: 400 });
  }

  const result = await removeFromWatchlist(coinId);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ ok: true });
}
