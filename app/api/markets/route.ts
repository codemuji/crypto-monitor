import { getMarkets } from "@/lib/market-catalog";

export async function GET() {
  try {
    const markets = await getMarkets();
    return Response.json(markets);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load markets";
    return Response.json({ error: message }, { status: 502 });
  }
}
