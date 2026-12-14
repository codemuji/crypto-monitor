import { getCandles } from "@/lib/market-catalog";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  const daysParam = Number(searchParams.get("days"));
  const days: 1 | 7 | 30 = daysParam === 7 ? 7 : daysParam === 30 ? 30 : 1;

  if (!id) {
    return Response.json({ error: "id is required" }, { status: 400 });
  }

  try {
    return Response.json(await getCandles(id, days));
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load candles";
    return Response.json({ error: message }, { status: 502 });
  }
}
