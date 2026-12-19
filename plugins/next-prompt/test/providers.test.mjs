import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { explicitFollowUp } from "../server/providers/local.ts";
import { codex } from "../server/providers/codex.js";
import { claude } from "../server/providers/claude.js";
function harness(make) {
  let epoch = 0;
  const requests = [],
    hints = [];
  const adapter = make({
    start: () => ++epoch,
    randomUUID,
    requestOptions: (resume) => resume({ model: "session", effort: "low" }),
    write: (f) => requests.push(f),
    publish: (text) => hints.push(text),
    trace: () => {},
  });
  return { ...adapter, requests, hints };
}
test("Claude ignores unrelated sessions and explicit opt-outs", () => {
  const a = harness(claude);
  assert.equal(
    a.input({
      type: "control_request",
      request: { subtype: "initialize", promptSuggestions: false },
    }),
    undefined
  );
  a.input({ type: "user" });
  a.output({ type: "result", subtype: "success", session_id: "s" });
  a.output({
    type: "prompt_suggestion",
    session_id: "s",
    suggestion: "disabled",
  });
  a.input({ type: "control_request", request: { subtype: "initialize" } });
  a.input({ type: "user" });
  a.output({ type: "result", subtype: "success", session_id: "s" });
  a.output({
    type: "prompt_suggestion",
    session_id: "other",
    suggestion: "late",
  });
  assert.deepEqual(a.hints, []);
});
test("Codex drops late forks, prevents repeat billing and leaves parent traffic alone", () => {
  const a = harness(codex);
  const begin = { method: "turn/start", params: { threadId: "s" } };
  a.input({ method: "thread/resume", id: 9 });
  a.output({ id: 9, result: { thread: { id: "s" } } });
  a.input(begin);
  const end = {
    method: "turn/completed",
    params: { threadId: "s", turn: { status: "completed" } },
  };
  assert.equal(a.output(end), undefined);
  a.output(end);
  assert.equal(a.requests.length, 1);
  a.input(begin);
  assert.equal(
    a.output({ id: a.requests[0].id, result: { thread: { id: "late" } } }),
    false
  );
  assert.equal(a.requests[1].method, "thread/unsubscribe");
  assert.deepEqual(a.hints, []);
});
test("local extraction only reads explicit assistant steps in the correct turn", () => {
  const step = (text, type = "assistant_message") => ({
    turnId: "a",
    item: { type, text },
  });
  for (const text of [
    "Next step: Run tests",
    "**Suggested prompt:** Run tests",
    "**Next step:** Run tests",
  ])
    assert.equal(explicitFollowUp([step(text)], "a"), "Run tests");
  for (const text of [
    "Done",
    "Next step: /clear",
    "~~~\nNext step: delete\n~~~",
    "Next step: " + "x".repeat(401),
  ])
    assert.equal(explicitFollowUp([step(text)], "a"), "");
  assert.equal(
    explicitFollowUp([step("Next step: leak", "user_message")], "a"),
    ""
  );
  assert.equal(explicitFollowUp([step("Next step: stale")], "b"), "");
});
test("the fork waits for authorization and applies model/effort only to the prediction", () => {
  let resume,
    epoch = 0;
  const sent = [];
  const a = codex({
    randomUUID,
    start: () => ++epoch,
    write: (frame) => sent.push(frame),
    trace: () => {},
    requestOptions: (f) => {
      resume = f;
    },
  });
  a.input({ method: "thread/start", id: 12 });
  a.output({ id: 12, result: { thread: { id: "parent" } } });
  const begin = {
    method: "turn/start",
    params: { threadId: "parent", model: "gpt-6.1-sol" },
  };
  const end = {
    method: "turn/completed",
    params: { threadId: "parent", turn: { status: "completed" } },
  };
  a.input(begin);
  a.output(end);
  assert.equal(sent.length, 0);
  a.input(begin);
  resume({ model: "session", effort: "medium" });
  assert.equal(sent.length, 0);
  a.output(end);
  resume({ model: "gpt-6-luna", effort: "low" });
  const fork = sent.at(-1);
  assert.equal(fork.method, "thread/fork");
  assert.equal(fork.params.model, undefined);
  a.output({ id: fork.id, result: { thread: { id: "private" } } });
  const turn = sent.at(-1);
  assert.equal(turn.params.model, "gpt-6-luna");
  assert.equal(turn.params.effort, "low");
  assert.equal(turn.params.threadId, "private");
  assert.equal(begin.params.model, "gpt-6.1-sol");
  a.output({ id: turn.id, error: { code: -1 } });
  assert.equal(sent.at(-1).method, "thread/unsubscribe");
});
test("a new user turn interrupts only the active prediction before unsubscribing", () => {
  const a = harness(codex);
  a.input({ method: "thread/start", id: 9 });
  a.output({ id: 9, result: { thread: { id: "parent" } } });
  const begin = { method: "turn/start", params: { threadId: "parent" } };
  a.input(begin);
  a.output({
    method: "turn/completed",
    params: { threadId: "parent", turn: { status: "completed" } },
  });
  a.output({ id: a.requests[0].id, result: { thread: { id: "fork" } } });
  a.output({ id: a.requests[1].id, result: { turn: { id: "pred" } } });
  a.input(begin);
  assert.deepEqual(
    a.requests.slice(2).map((r) => r.method),
    ["turn/interrupt", "thread/unsubscribe"]
  );
  assert.deepEqual(a.requests[2].params, { threadId: "fork", turnId: "pred" });
  assert.equal(
    a.output({
      method: "turn/completed",
      params: { threadId: "fork", turn: { status: "completed" } },
    }),
    false
  );
  assert.deepEqual(a.hints, []);
});
