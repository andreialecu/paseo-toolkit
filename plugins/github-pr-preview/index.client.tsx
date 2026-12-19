import type { PluginClientContext } from "@getpaseo/plugin/client";
import { resolver } from "./client/target";
import { install } from "./client/web";

export default function contribute(client: PluginClientContext) {
  return install(resolver(client));
}
