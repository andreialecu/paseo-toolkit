import type { PluginServerContext } from "@getpaseo/plugin/server";
import { preview, githubUrl, type Details } from "./shared/preview";
import { read } from "./server/read";

export default function contribute(server: PluginServerContext) {
  const cache = new Map<string, { expires: number; value: Promise<Details | null> }>();
  server.handle(preview, async ({ url }) => {
    if (githubUrl(url) !== url) return null;
    const key = url.toLowerCase();
    const existing = cache.get(key);
    if (existing && existing.expires > Date.now()) return existing.value;
    if (cache.size >= 80) cache.delete(cache.keys().next().value!);
    const value = read(url).catch((error: unknown) => {
      console.warn("GitHub preview unavailable", error instanceof Error ? error.name : "Error");
      cache.delete(key);
      return null;
    });
    cache.set(key, { expires: Date.now() + 60000, value });
    return value;
  });
  return () => {
    cache.clear();
  };
}
