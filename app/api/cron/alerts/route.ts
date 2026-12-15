import { evaluateAlerts } from "@/lib/alert-eval";

/**
 * Alert evaluation endpoint for an external scheduler (Vercel Cron, cron-job.org,
 * GitHub Actions, Supabase pg_cron — anything that can send a GET with the
 * bearer token). Schedule roughly once a minute for useful granularity.
 *
 * Requires CRON_SECRET to be set; without it the route always returns 401.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const summary = await evaluateAlerts();
    return Response.json(summary);
  } catch (err) {
    console.error("[cron/alerts] evaluation failed:", err);
    return Response.json({ error: "Evaluation failed" }, { status: 500 });
  }
}
