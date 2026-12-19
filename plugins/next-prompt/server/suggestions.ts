import { usageStore } from "./usage-store";
import { createUsage } from "./usage";
import {
  predictionSettings,
  type Opportunity,
  type PredictionSettings,
} from "../shared/codex";
import type { Decide } from "./bridge";
import { randomUUID } from "node:crypto";
import { createBridge } from "./bridge";
import type { NativeProvider } from "./providers";
type Source = NativeProvider | "local";
type Session = {
  key: string;
  source: Source;
  epoch: number;
  turnId: string | null;
  complete: boolean;
  options: PredictionSettings;
  waiting?: { id: string; decide: Decide };
  text: string;
  expires?: NodeJS.Timeout;
  trace: (stage: string) => void;
};
type Listener = (
  text: string,
  turnId: string | null,
  offer?: Opportunity
) => void;
export function createSuggestions() {
  const meter = createUsage(usageStore());
  const sessions = new Map<string, Session>();
  const agents = new Map<string, string>();
  const watchers = new Map<string, Set<Listener>>();
  function emit(id: string, only?: Listener) {
    const s = sessions.get(id);
    const text = s?.complete && s.turnId ? s.text : "";
    const listeners = watchers.get(id);
    if (s && text) s.trace(listeners?.size ? "published" : "no-subscriber");
    const request = s?.complete && s.turnId && s.waiting;
    if (request && s.options.mode === "always") {
      generate(id, request.id);
      return;
    }
    const offer = request
      ? { id: request.id, manual: s.options.mode === "manual" }
      : undefined;
    const send = (fn: Listener) => fn(text, s?.turnId ?? null, offer);
    if (only) send(only);
    else listeners?.forEach(send);
  }
  function generate(id: string, requestId: string) {
    const s = sessions.get(id);
    if (!s?.complete || !s.turnId || !s.waiting || s.waiting.id !== requestId)
      return false;
    const { decide } = s.waiting;
    s.waiting = undefined;
    clearTimeout(s.expires);
    decide(s.options);
    emit(id);
    return true;
  }
  function clear(s: Session) {
    s.waiting?.decide();
    s.waiting = undefined;
    clearTimeout(s.expires);
    s.text = "";
  }
  function expire(id: string, s: Session) {
    s.expires = setTimeout(() => {
      clear(s);
      emit(id);
    }, 90000);
    s.expires.unref();
  }
  function publish(id: string, s: Session, text: string) {
    clear(s);
    s.text = text;
    emit(id);
  }
  const bridge = createBridge(({ key, epoch, kind, text, sample }, decide) => {
    const id = agents.get(key);
    if (!id) return decide();
    const s = sessions.get(id);
    if (kind === "usage") {
      if (s?.source === "codex" && sample) meter.record(sample);
      return;
    }
    if (!s || epoch < s.epoch) return decide();
    if (kind === "ready") {
      if (s.source !== "codex" || s.waiting || epoch !== s.epoch)
        return decide();
      s.waiting = { id: randomUUID(), decide };
      expire(id, s);
      emit(id);
      return;
    }
    if (kind === "trace") {
      if (text === "request" || text === "fork-error") s.trace(text);
      return;
    }
    if (kind === "start") {
      s.epoch = epoch;
      clear(s);
      emit(id);
      s.trace("started");
    } else if (epoch === s.epoch && text) publish(id, s, text);
  });
  function forget(id: string) {
    const s = sessions.get(id);
    if (!s) return;
    clear(s);
    agents.delete(s.key);
    sessions.delete(id);
    emit(id);
  }
  return {
    forget,
    generate,
    meter,
    dismiss(id: string, turnId: string) {
      const s = sessions.get(id);
      if (!s?.text || s.turnId !== turnId) return false;
      clear(s);
      emit(id);
      return true;
    },
    listen(id: string, fn: Listener) {
      const set = watchers.get(id) ?? new Set();
      set.add(fn);
      watchers.set(id, set);
      // Remounts and late subscribers see the same hint without a new provider call.
      emit(id, fn);
      return () => {
        set.delete(fn);
        if (!set.size) watchers.delete(id);
      };
    },
    async open(
      id: string,
      source: Source,
      debug: boolean,
      options: PredictionSettings = predictionSettings.parse({})
    ) {
      const key = randomUUID();
      const wrap =
        source === "local" ? undefined : await bridge.launch(source, key);
      const trace = (stage: string) => {
        if (debug) console.log("Next Prompt", source, stage);
      };
      sessions.set(id, {
        key,
        options,
        source,
        epoch: 0,
        turnId: null,
        complete: false,
        text: "",
        trace,
      });
      agents.set(key, id);
      trace("ready");
      return wrap;
    },
    begin(id: string, turnId: string | null) {
      const s = sessions.get(id);
      if (!s) return;
      clear(s);
      s.complete = false;
      s.turnId = turnId;
      emit(id);
    },
    async finish(
      id: string,
      turnId: string,
      completed: boolean,
      extract: () => Promise<string>
    ) {
      const s = sessions.get(id);
      if (!s || s.turnId !== turnId) return;
      s.complete = completed;
      if (!completed) clear(s);
      if (completed && s.source === "local") {
        const text = await extract();
        if (sessions.get(id) === s && s.turnId === turnId && s.complete && text)
          publish(id, s, text);
      } else emit(id);
    },
    async dispose() {
      for (const s of sessions.values()) clear(s);
      await bridge.dispose();
    },
  };
}
