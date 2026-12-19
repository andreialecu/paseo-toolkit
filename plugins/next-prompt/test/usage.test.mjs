import { test } from "node:test";
import assert from "node:assert/strict";
import { createUsage } from "../server/usage.ts";
import { overhead } from "../client/usage-math.ts";
const conversation = {
  kind: "conversation",
  startedAt: 11,
  input: 90,
  cached: 50,
  output: 10,
};
const prediction = {
  kind: "prediction",
  startedAt: 11,
  input: 140,
  cached: 130,
  output: 10,
};

test("Overhead includes cached tokens once and can exceed 100%", () => {
  assert.equal(overhead({ conversation, prediction }), "150%");
  assert.equal(overhead({ conversation, prediction }, true), "40%");
  assert.equal(
    overhead({ conversation: { input: 0, output: 0 }, prediction }),
    "—"
  );
});
test("A late fork stays with its parent and stale resets cannot erase a new trip", () => {
  let now = 10,
    value;
  const meter = createUsage(
    { load: () => undefined, save: () => false },
    () => now
  );
  meter.listen((v) => {
    value = v;
  });
  meter.record(conversation);
  now = 20;
  assert.equal(meter.reset(10), true);
  meter.record(prediction);
  meter.record({ ...conversation, startedAt: 21 });
  meter.record({ ...prediction, cached: 999, startedAt: 21 });
  assert.equal(meter.reset(10), false);
  assert.equal(value.trip.prediction.turns, 0);
  assert.equal(value.trip.conversation.turns, 1);
  assert.equal(value.lifetime.prediction.turns, 1);
  assert.equal(value.lifetime.conversation.turns, 2);
  assert.equal(value.saved, false);
});
