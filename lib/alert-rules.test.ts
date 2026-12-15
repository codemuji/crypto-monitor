import assert from "node:assert/strict";
import { test } from "node:test";
import { shouldTrigger } from "./alert-rules.ts";

test("above fires on an upward crossing", () => {
  assert.equal(shouldTrigger(99, 101, "above", 100), true);
});

test("above does not fire while already above", () => {
  assert.equal(shouldTrigger(101, 102, "above", 100), false);
});

test("below fires on a downward crossing", () => {
  assert.equal(shouldTrigger(101, 99, "below", 100), true);
});

test("below does not fire while already below", () => {
  assert.equal(shouldTrigger(99, 98, "below", 100), false);
});

test("no crossing without a previous price", () => {
  assert.equal(shouldTrigger(null, 101, "above", 100), false);
});

test("touching the target exactly counts as a crossing", () => {
  assert.equal(shouldTrigger(99, 100, "above", 100), true);
  assert.equal(shouldTrigger(101, 100, "below", 100), true);
});

test("an unchanged price never fires", () => {
  assert.equal(shouldTrigger(100, 100, "above", 100), false);
});
