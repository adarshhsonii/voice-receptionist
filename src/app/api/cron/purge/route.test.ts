import assert from "node:assert/strict";
import { test } from "node:test";
import { GET } from "./route";

const call = (auth?: string) => GET(new Request("http://x/api/cron/purge", { headers: auth ? { authorization: auth } : {} }));

test("cron purge fails closed without a configured secret", async () => {
  delete process.env.CRON_SECRET;
  assert.equal((await call("Bearer ")).status, 401);
  assert.equal((await call()).status, 401);
});

test("cron purge rejects a wrong secret", async () => {
  process.env.CRON_SECRET = "right-secret";
  assert.equal((await call("Bearer wrong-secret")).status, 401);
  assert.equal((await call()).status, 401);
});
