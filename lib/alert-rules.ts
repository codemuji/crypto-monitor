import type { AlertDirection } from "./types";

/**
 * Crossing semantics: an alert fires when the price crosses the target,
 * not while it merely sits on the far side. `previous === null` means the
 * first observation, which can never be a crossing.
 */
export function shouldTrigger(
  previous: number | null,
  next: number,
  direction: AlertDirection,
  target: number,
): boolean {
  if (previous === null || previous === next) return false;

  return direction === "above"
    ? previous < target && next >= target
    : previous > target && next <= target;
}
