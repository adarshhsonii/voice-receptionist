import assert from "node:assert/strict";
import { test } from "node:test";

process.env.VAPI_WEBHOOK_SECRET = "a-long-enough-test-secret";
const { POST } = await import("./route");
const call = (headers: Record<string, string>, body: string) =>
  POST(new Request("http://t/api/vapi/webhook", { method: "POST", headers, body }));

test("rejects missing, wrong and prefix-only secrets", async () => {
  assert.equal((await call({}, "{}")).status, 401);
  assert.equal((await call({ "x-vapi-secret": "wrong" }, "{}")).status, 401);
  assert.equal((await call({ "x-vapi-secret": "a-long-enough" }, "{}")).status, 401);
});

test("accepts header or bearer secret, validates body", async () => {
  const ok = "a-long-enough-test-secret";
  assert.equal((await call({ "x-vapi-secret": ok }, "not json")).status, 400);
  assert.equal((await call({ authorization: `Bearer ${ok}` }, '{"message":{}}')).status, 400);
  assert.equal((await call({ "x-vapi-secret": ok }, '{"message":{"type":"status-update"}}')).status, 200);
});

test("fails closed when the server has no secret configured", async () => {
  const keep = process.env.VAPI_WEBHOOK_SECRET;
  delete process.env.VAPI_WEBHOOK_SECRET;
  assert.equal((await call({ "x-vapi-secret": "" }, "{}")).status, 401);
  process.env.VAPI_WEBHOOK_SECRET = keep;
});
