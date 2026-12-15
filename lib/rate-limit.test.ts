import assert from "node:assert/strict";
import { test } from "node:test";
import { rateLimit } from "./rate-limit.ts";

test("allows requests under the limit", () => {
  const key = `test-under-${Date.now()}`;
  for (let i = 0; i < 10; i++) {
    assert.equal(rateLimit(key).ok, true);
  }
});

test("blocks the request over the limit with a retry hint", () => {
  const key = `test-over-${Date.now()}`;
  for (let i = 0; i < 10; i++) rateLimit(key);
  const result = rateLimit(key);
  assert.equal(result.ok, false);
  assert.ok(result.retryAfterSec > 0);
});

test("keys are independent", () => {
  const a = `test-a-${Date.now()}`;
  const b = `test-b-${Date.now()}`;
  for (let i = 0; i < 10; i++) rateLimit(a);
  assert.equal(rateLimit(a).ok, false);
  assert.equal(rateLimit(b).ok, true);
});
