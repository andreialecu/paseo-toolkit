import type { Details } from "../shared/preview";

type Result = Promise<Details | null>;

// Keep concurrent requests for the same item on one gh process. Expire
// private data even if no further requests arrive on this host.
export function previewCache(load: (url: string) => Result) {
  const entries = new Map<string, { value: Result; timer: NodeJS.Timeout }>();
  function remove(key: string) {
    const entry = entries.get(key);
    if (entry) clearTimeout(entry.timer);
    entries.delete(key);
  }

  function get(url: string) {
    const key = url.toLowerCase();
    const existing = entries.get(key);
    if (existing) return existing.value;
    if (entries.size >= 80) remove(entries.keys().next().value!);
    const value = load(url).catch((error: unknown) => {
      // gh errors can include private repository details. Log the type only.
      console.warn("GitHub preview unavailable", error instanceof Error ? error.name : "Error");
      return null;
    });
    const timer = setTimeout(() => remove(key), 60_000);
    timer.unref();
    entries.set(key, { value, timer });
    void value.then((item) => {
      if (!item && entries.get(key)?.value === value) remove(key);
    });
    return value;
  }

  return {
    get,
    clear() {
      for (const key of entries.keys()) remove(key);
    },
  };
}
