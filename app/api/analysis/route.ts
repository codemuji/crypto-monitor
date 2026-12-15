import { streamCoinAnalysis } from "@/lib/market-analyst";

export async function POST(request: Request) {
  let body: { coinId?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const coinId = typeof body.coinId === "string" ? body.coinId : null;
  if (!coinId) {
    return Response.json({ error: "coinId is required" }, { status: 400 });
  }

  const events = streamCoinAnalysis(coinId);
  const encoder = new TextEncoder();

  // Newline-delimited JSON: one event per line, flushed as the model generates.
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const event of events) {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        }
      } catch (err) {
        console.error("[analysis] error:", err);
        const message = err instanceof Error ? err.message : "Analysis failed";
        controller.enqueue(
          encoder.encode(`${JSON.stringify({ type: "error", message })}\n`),
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson",
      "Cache-Control": "no-store",
    },
  });
}
