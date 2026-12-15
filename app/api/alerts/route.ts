import { NextResponse } from "next/server";
import {
  createAlert,
  deleteAlert,
  listAlerts,
  setAlertActive,
} from "@/lib/alerts";
import type { AlertDirection } from "@/lib/types";

function fail(result: { status: number; error: string }) {
  return NextResponse.json({ error: result.error }, { status: result.status });
}

export async function GET() {
  const result = await listAlerts();
  if (!result.ok) return fail(result);
  return NextResponse.json(result.data);
}

export async function POST(request: Request) {
  let body: {
    coinId?: unknown;
    symbol?: unknown;
    direction?: unknown;
    targetPrice?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const coinId = typeof body.coinId === "string" ? body.coinId : null;
  const symbol = typeof body.symbol === "string" ? body.symbol : null;
  const direction: AlertDirection | null =
    body.direction === "above" || body.direction === "below"
      ? body.direction
      : null;
  const targetPrice = Number(body.targetPrice);

  if (!coinId || !symbol || !direction || !Number.isFinite(targetPrice) || targetPrice <= 0) {
    return NextResponse.json(
      { error: "coinId, symbol, direction (above|below) and a positive targetPrice are required" },
      { status: 400 },
    );
  }

  const result = await createAlert({ coinId, symbol, direction, targetPrice });
  if (!result.ok) return fail(result);
  return NextResponse.json(result.data, { status: 201 });
}

export async function PATCH(request: Request) {
  let body: { id?: unknown; active?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const id = typeof body.id === "string" ? body.id : null;
  const active = typeof body.active === "boolean" ? body.active : null;
  if (!id || active === null) {
    return NextResponse.json(
      { error: "id and active (boolean) are required" },
      { status: 400 },
    );
  }

  const result = await setAlertActive(id, active);
  if (!result.ok) return fail(result);
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "id is required" }, { status: 400 });
  }

  const result = await deleteAlert(id);
  if (!result.ok) return fail(result);
  return NextResponse.json({ ok: true });
}
