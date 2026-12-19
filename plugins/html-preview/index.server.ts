import type { PluginServerContext } from "@getpaseo/plugin/server";
import { openOnHost } from "./server/open";
import { openOnHostRpc } from "./shared/open";

export default function contribute(server: PluginServerContext) {
  server.handle(openOnHostRpc, openOnHost);
  return () => {};
}
