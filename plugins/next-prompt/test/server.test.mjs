import { after, test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { once } from "node:events";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { createRequire } from "node:module";
import { spawnProcess } from "@getpaseo/plugin/server";
import { accept, singleDraft } from "../client/accept.ts";
const require = createRequire(import.meta.url);
const result = await build({
  entryPoints: ["index.server.ts"],
  bundle: true,
  format: "cjs",
  platform: "node",
  target: "node20",
  packages: "external",
  write: false,
});
const mod = { exports: {} };
new Function("require", "module", "exports", result.outputFiles[0].text)(
  require,
  mod,
  mod.exports
);
const root = await mkdtemp("/tmp/next-meter-");
after(() => rm(root, { recursive: true, force: true }));
let n = 0;
function host(
  values = { claude: true, codex: true },
  home = join(root, String(++n))
) {
  process.env.PASEO_HOME = home;
  const hooks = {};
  let subscribe, generate, meter, reset, dismiss;
  const cleanup = mod.exports.default({
    registerSettings: () => ({
      read: async () => ({
        status: "ready",
        values,
      }),
    }),
    addHook: (name, f) => (hooks[name] = f),
    handle: (contract, f) => {
      if (contract.name === "next.generate") generate = f;
      else if (contract.name === "next.usage") meter = f;
      else if (contract.name === "next.reset") reset = f;
      else if (contract.name === "next.dismiss") dismiss = f;
      else subscribe = f;
    },
  });
  return {
    home,
    reset,
    dismiss,
    usage: (fn) => meter({}, { push: async (v) => fn(v) }),
    generate: (id) => generate({ agentId: "a", id }),
    open: (options) =>
      hooks["agent.open.before"]({
        request: {
          agentId: "a",
          provider: "claude",
          purpose: "interactive",
          ...options,
        },
      }),
    before: (turnId) =>
      hooks["agent.turn.before"]({ agent: { id: "a" }, turnId }),
    after: (turnId, kind, read) =>
      hooks["agent.turn.after"](
        {
          agent: { id: "a" },
          turnId,
          outcome: { kind },
        },
        { paseo: { agents: { ref: () => ({ timeline: { refetch: read } }) } } }
      ),
    listen: (agentId, fn) =>
      subscribe({ agentId }, { push: async (event) => fn(event) }),
    cleanup,
  };
}
test("does not claim history, helpers, other wraps or unsupported providers", async (t) => {
  const h = host();
  t.after(h.cleanup);
  for (const x of [
    { background: true },
    { purpose: "history" },
    { provider: "other" },
    { wrap: ["/bin/echo"] },
  ])
    assert.equal(await h.open(x), undefined);
});
test("insert only once into an empty agent draft", () => {
  const d = {
    context: "agent",
    prompt: "",
    attachments: [],
    insertText(v) {
      this.prompt += v;
    },
  };
  for (const change of [
    { context: "draft" },
    { prompt: " " },
    { attachments: [{}] },
  ])
    assert.equal(accept({ ...d, ...change }, "hint"), false);
  assert.equal(accept(singleDraft([d, { ...d }]), "wrong pane"), false);
  assert.equal(d.prompt, "");
  assert.ok(accept(singleDraft([d]), "hint"));
  assert.equal(accept(d, "hint"), false);
  assert.equal(d.prompt, "hint");
});
const fixture = `#!/usr/bin/env node
const emit=m=>console.log(JSON.stringify(m))
let enabled=false
require("node:readline").createInterface({input:process.stdin}).on("line",line=>{
 const f=JSON.parse(line)
 if(f.type==="control_request")enabled=f.request.promptSuggestions
 else if(f.type==="user"&&enabled){
 emit({type:"result",subtype:"success",session_id:"s"})
 emit({type:"prompt_suggestion",session_id:"s",suggestion:"  Try tests  "})
 }else if(f.method==="thread/start")emit({id:f.id,result:{thread:{id:"parent"}}})
 else if(f.method==="turn/start"&&f.params.threadId==="parent"){
 const tokens=(inputTokens,cachedInputTokens,outputTokens)=>({inputTokens,cachedInputTokens,outputTokens})
 const update=(last,total)=>emit({method:"thread/tokenUsage/updated",params:{threadId:"parent",tokenUsage:{last,total}}})
 update(tokens(200,100,10),tokens(1200,900,60))
 for(let i=0;i<2;i++)update(tokens(300,200,10),tokens(1500,1100,70))
 emit({method:"turn/completed",params:{threadId:"parent",turn:{status:"completed"}}})
 }
 else if(f.method==="thread/fork"&&f.params.excludeTurns&&f.params.ephemeral&&f.params.experimentalPredictionMode)emit({id:f.id,result:{thread:{id:"fork"}}})
 else if(f.method==="turn/start"&&f.params.threadId==="fork"&&f.params.effort==="low"&&!f.params.model){
 emit({id:f.id,result:{}})
 emit({method:"thread/tokenUsage/updated",params:{threadId:"fork",tokenUsage:{last:{inputTokens:100,cachedInputTokens:90,outputTokens:4}}}})
 emit({method:"item/completed",params:{threadId:"fork",item:{type:"agentMessage",text:"Try tests"}}})
 emit({method:"turn/completed",params:{threadId:"fork",turn:{status:"completed"}}})
 }else if(f.method==="thread/unsubscribe")emit({id:f.id,result:{}})
 else emit(f)
})
`;
for (const [provider, mode] of [
  ["claude", "visible"],
  ["codex", "visible"],
  ["codex", "manual"],
  ["codex", "always"],
])
  test(
    provider + " " + mode + " production wrapper routes hints separately",
    { timeout: 8000 },
    async (t) => {
      const h = host({
        claude: true,
        codex: true,
        prediction: { mode, model: "session", effort: "low" },
      });
      const dir = await mkdtemp("/tmp/next-test-");
      t.after(async () => {
        await h.cleanup();
        await rm(dir, { recursive: true, force: true });
      });
      const file = join(dir, provider);
      await writeFile(file, fixture, { mode: 0o700 });
      const { wrap } = await h.open({ provider });
      const seen = [],
        other = [];
      const ready = Promise.withResolvers();
      const counted = Promise.withResolvers();
      h.usage((v) => {
        if (v.trip.prediction.turns && v.trip.conversation.turns)
          counted.resolve(v);
      });
      h.listen("a", (event) => {
        if (event.offer) {
          assert.notEqual(mode, "always");
          assert.equal(event.offer.manual, mode === "manual");
          assert.equal(h.generate(event.offer.id), true);
          assert.equal(h.generate(event.offer.id), false);
        }
        if (event.text) {
          seen.push(event);
          ready.resolve();
        }
      });
      h.listen("b", (event) => other.push(event));
      const child = spawnProcess(
        file,
        [provider === "claude" ? "stream-json" : "app-server"],
        { wrap, stdio: "pipe" }
      );
      t.after(() => child.kill());
      let output = "";
      child.stdout.on("data", (b) => (output += b));
      child.stderr.pipe(process.stderr, { end: false });
      const write = (f) => child.stdin.write(JSON.stringify(f) + "\n");
      write({ ping: "✓" });
      await h.before("turn");
      if (provider === "claude") {
        write({ type: "control_request", request: { subtype: "initialize" } });
        write({ type: "user" });
      } else {
        write({ method: "thread/start", id: 1 });
        await once(child.stdout, "data");
        while (!output.includes("parent")) await once(child.stdout, "data");
        write({ method: "turn/start", id: 2, params: { threadId: "parent" } });
      }
      await h.after("turn", "completed");
      await ready.promise;
      if (provider === "codex") {
        const snapshot = await counted.promise;
        assert.equal(snapshot.saved, true);
        assert.deepEqual(snapshot.lifetime, snapshot.trip);
        assert.deepEqual(snapshot.trip.conversation, {
          turns: 1,
          input: 500,
          cached: 300,
          output: 20,
        });
        assert.deepEqual(snapshot.trip.prediction, {
          turns: 1,
          input: 100,
          cached: 90,
          output: 4,
        });
        assert.equal(await h.reset({ since: snapshot.trip.since }), true);
        const restarted = host(undefined, h.home);
        let restored;
        restarted.usage((v) => {
          restored = v;
        });
        assert.deepEqual(restored.lifetime, snapshot.lifetime);
        assert.equal(restored.trip.prediction.turns, 0);
        assert.equal(restored.trip.conversation.turns, 0);
        await restarted.cleanup();
      }
      const done = once(child, "close");
      child.stdin.end();
      assert.equal((await done)[0], 0);
      assert.deepEqual(seen, [
        { agentId: "a", turnId: "turn", text: "Try tests", offer: undefined },
      ]);
      assert.deepEqual(other, [
        { agentId: "b", turnId: null, text: "", offer: undefined },
      ]);
      const replayed = [];
      const stop = h.listen("a", (event) => replayed.push(event));
      assert.deepEqual(replayed, seen);
      assert.equal(seen.length, 1);
      assert.equal(await h.dismiss({ agentId: "a", turnId: "turn" }), true);
      assert.equal(replayed.at(-1).text, "");
      stop();
      h.listen("a", (event) => assert.equal(event.text, ""));
      assert.match(output, /✓/);
      assert.doesNotMatch(output, /Try tests|fork|prompt_suggestion/);
    }
  );
test("background hints survive navigation until dismissed and ignore stale actions", async (t) => {
  const h = host({ local: true });
  t.after(h.cleanup);
  assert.equal(await h.open({ provider: "gemini" }), undefined);
  await h.before("1");
  await h.after("1", "completed", async () => ({
    entries: [
      {
        turnId: "1",
        item: {
          type: "assistant_message",
          text: "Next step: Write a unit test",
        },
      },
    ],
  }));
  const seen = [];
  const listen = () =>
    h.listen("a", (event) => {
      if (event.text) seen.push(event.text);
    });
  const stop = listen();
  assert.deepEqual(seen, ["Write a unit test"]);
  const second = listen();
  assert.equal(seen.length, 2); // only the new listener gets the replay
  stop();
  second();
  assert.equal(await h.dismiss({ agentId: "other", turnId: "1" }), false);
  assert.equal(await h.dismiss({ agentId: "a", turnId: "old" }), false);
  const back = listen();
  assert.deepEqual(seen, Array(3).fill("Write a unit test"));
  assert.equal(await h.dismiss({ agentId: "a", turnId: "1" }), true);
  back();
  listen();
  assert.equal(seen.length, 3);
  await h.before("2");
  const read = Promise.withResolvers();
  const old = h.after("2", "completed", () => read.promise);
  await h.before("3");
  read.resolve({
    entries: [
      {
        turnId: "2",
        item: { type: "assistant_message", text: "Next step: stale" },
      },
    ],
  });
  await old;
  await h.after("3", "canceled", assert.fail);
  assert.equal(seen.length, 3);
});
test("a per-agent label can disable a host provider or enable just one local session", async (t) => {
  const h = host({ claude: true, codex: false, local: false });
  t.after(h.cleanup);
  assert.equal(await h.open({ labels: { "next-prompt": "off" } }), undefined);
  assert.equal(await h.open({ provider: "codex" }), undefined);
  const single = await h.open({
    provider: "codex",
    labels: { "next-prompt": "on" },
  });
  assert.ok(single.wrap.length);
});

test("a later turn replaces a background hint and stale dismissal cannot clear it", async (t) => {
  const h = host({ local: true });
  t.after(h.cleanup);
  await h.open({ provider: "other" });
  for (const turnId of ["first", "second"]) {
    await h.before(turnId);
    await h.after(turnId, "completed", async () => ({
      entries: [
        {
          turnId,
          item: { type: "assistant_message", text: "Next step: " + turnId },
        },
      ],
    }));
  }
  assert.equal(await h.dismiss({ agentId: "a", turnId: "first" }), false);
  const values = [];
  h.listen("a", (e) => values.push(e.text));
  assert.deepEqual(values, ["second"]);
  await h.before("third");
  assert.deepEqual(values, ["second", ""]);
});
