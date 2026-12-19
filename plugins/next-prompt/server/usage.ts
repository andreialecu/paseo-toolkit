import type { Sample, Period, Odometer } from "../shared/usage";
type Snapshot = Odometer & { saved: boolean };
type Store = {
  load: () => Odometer | undefined;
  save: (value: Odometer) => boolean;
};
type Listener = (value: Snapshot) => void;

function empty(since: number): Period {
  const zero = { turns: 0, input: 0, cached: 0, output: 0 };
  return { since, conversation: zero, prediction: zero };
}
function add(period: Period, sample: Sample): Period {
  const { kind, input, cached, output } = sample;
  const previous = period[kind];
  return {
    ...period,
    [kind]: {
      turns: previous.turns + 1,
      input: previous.input + input,
      cached: previous.cached + cached,
      output: previous.output + output,
    },
  };
}

export function createUsage(store: Store, now = Date.now) {
  const first = empty(now());
  let value = store.load() ?? { trip: first, lifetime: first };
  let saved = true;
  const listeners = new Set<Listener>();
  function commit(next: Odometer) {
    value = next;
    saved = store.save(next);
    listeners.forEach((fn) => fn({ ...value, saved }));
  }
  return {
    record(sample: Sample) {
      if (sample.cached > sample.input) return;
      // A delayed prediction belongs to the same period as its parent.
      const trip =
        sample.startedAt < value.trip.since
          ? value.trip
          : add(value.trip, sample);
      commit({ trip, lifetime: add(value.lifetime, sample) });
    },
    reset(since: number) {
      if (value.trip.since !== since) return false;
      commit({ ...value, trip: empty(Math.max(since + 1, now())) });
      return true;
    },
    listen(fn: Listener) {
      listeners.add(fn);
      fn({ ...value, saved });
      return () => {
        listeners.delete(fn);
      };
    },
  };
}
