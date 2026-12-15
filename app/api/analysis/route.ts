import { NextResponse } from "next/server";
import { analyzeCoin } from "@/lib/market-analyst";

export async function POST(request: Request) {
  let body: { coinId?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const coinId = typeof body.coinId === "string" ? body.coinId : null;
  if (!coinId) {
    return NextResponse.json({ error: "coinId is required" }, { status: 400 });
  }

  try {
    const analysis = await analyzeCoin(coinId);
    if (!analysis) {
      return NextResponse.json({ error: "Unknown coin" }, { status: 404 });
    }
    return NextResponse.json(analysis);
  } catch (err) {
    console.error("[analysis] error:", err);
    const message = err instanceof Error ? err.message : "Analysis failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
