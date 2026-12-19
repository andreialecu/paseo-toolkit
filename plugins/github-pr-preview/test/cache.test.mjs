import assert from "node:assert/strict";
import test from "node:test";
import { previewCache } from "../server/cache.ts";

const url = "https://github.com/orbit/app/pull/42";

test("concurrent lookups share a request and expire after a minute", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const load = t.mock.fn(async () => ({ url }));
  const cache = previewCache(load);
  t.after(cache.clear);
  const a = cache.get(url);
  assert.equal(cache.get(url.replace("orbit", "Orbit")), a);
  await a;
  t.mock.timers.tick(59_999);
  assert.equal(cache.get(url), a);
  t.mock.timers.tick(1);
  assert.notEqual(cache.get(url), a);
  assert.equal(load.mock.callCount(), 2);
});

test("missing results retry immediately and unloading discards cached responses", async (t) => {
  let calls = 0;
  const cache = previewCache(async () => (++calls === 1 ? null : { url }));
  t.after(cache.clear);
  assert.equal(await cache.get(url), null);
  assert.deepEqual(await cache.get(url), { url });
  cache.clear();
  await cache.get(url);
  assert.equal(calls, 3);
});
