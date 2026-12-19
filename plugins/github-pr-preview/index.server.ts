import type { PluginServerContext } from "@getpaseo/plugin/server";
import { preview, githubUrl } from "./shared/preview";
import { previewCache } from "./server/cache";
import { read } from "./server/read";

export default function contribute(server: PluginServerContext) {
  const cache = previewCache(read);
  server.handle(preview, async ({ url }) => {
    if (githubUrl(url) !== url) return null;
    return cache.get(url);
  });
  return cache.clear;
}
