import { cacheLife } from "next/cache";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { generateText, Output } from "ai";
import { z } from "zod";
import { getCoin } from "./market-catalog";
import type { Coin, MarketAnalysis } from "./types";

const MODEL = process.env.OPENROUTER_MODEL ?? "meta/muse-ember-1.1:free";

const analysisSchema = z.object({
  summary: z
    .string()
    .describe("Two or three sentences reading the current market situation."),
  signals: z
    .array(z.object({ label: z.string(), detail: z.string() }))
    .max(3)
    .describe("Concrete observations backed by the provided numbers."),
  risks: z.array(z.string()).max(3),
  suggestedAlerts: z
    .array(
      z.object({
        direction: z.enum(["above", "below"]),
        price: z.number().positive(),
        reason: z.string(),
      }),
    )
    .max(3),
});

function openrouter() {
  const apiKey = process.env.OPENROUTER_KEY ?? process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("OPENROUTER_KEY is not set");

  return createOpenAICompatible({
    name: "openrouter",
    apiKey,
    baseURL: "https://openrouter.ai/api/v1",
    supportsStructuredOutputs: true,
  });
}

function coinPrompt(coin: Coin): string {
  const spark = coin.sparkline7d;
  const first = spark[0];
  const last = spark[spark.length - 1];
  const lines = [
    `Coin: ${coin.name} (${coin.symbol})`,
    `Current price: $${coin.price}`,
    `24h change: ${coin.change24h.toFixed(2)}%`,
    `Market cap: $${Math.round(coin.marketCap)}`,
    `24h volume: $${Math.round(coin.volume24h)}`,
  ];

  if (spark.length > 1 && first && last) {
    const min = Math.min(...spark);
    const max = Math.max(...spark);
    const change7d = ((last - first) / first) * 100;
    lines.push(
      `7d range: low $${min} high $${max}, 7d change ${change7d.toFixed(2)}%`,
    );
  }

  return lines.join("\n");
}

const SYSTEM = `You are a cautious crypto market analyst inside a price-monitoring app.

Rules:
- Analyze only the provided snapshot. You cannot predict prices; never claim certainty about the future.
- Be concrete and reference the numbers you were given.
- Suggested alerts are levels the user could watch: keep them within 15% of the current price,
  use direction "above" only for levels above the current price, "below" only for levels below it.
- Keep it short: at most 3 sentences of summary, 3 signals, 3 risks, 3 alerts.`;

export async function analyzeCoin(coinId: string): Promise<MarketAnalysis | null> {
  "use cache";
  cacheLife({ stale: 120, revalidate: 300, expire: 900 });

  const coin = await getCoin(coinId);
  if (!coin) return null;

  const { output, usage } = await generateText({
    model: openrouter()(MODEL),
    system: SYSTEM,
    prompt: coinPrompt(coin),
    output: Output.object({ schema: analysisSchema }),
    temperature: 0.3,
    // Reasoning models spend most of the budget "thinking" before answering.
    // Low effort halved tokens and latency in measurement.
    providerOptions: { openrouter: { reasoningEffort: "low" } },
    maxOutputTokens: 2000,
  });

  console.log(
    `[analysis] ${coinId}: ${usage.totalTokens} tokens, ${usage.outputTokenDetails.reasoningTokens ?? 0} reasoning, model ${MODEL}`,
  );

  // Deterministic guard: never suggest an alert on the wrong side of the price.
  const suggestedAlerts = output.suggestedAlerts
    .filter((alert) =>
      alert.direction === "above"
        ? alert.price > coin.price
        : alert.price < coin.price,
    )
    .slice(0, 3);

  return {
    summary: output.summary,
    signals: output.signals.slice(0, 3),
    risks: output.risks.slice(0, 3),
    suggestedAlerts,
    generatedAt: new Date().toISOString(),
    model: MODEL,
  };
}
