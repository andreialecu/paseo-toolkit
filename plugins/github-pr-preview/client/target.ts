import type { PluginClientContext } from "@getpaseo/plugin/client";
import { githubUrl, preview } from "../shared/preview";

export function resolver(client: PluginClientContext) {
  let host: string | undefined;
  return async (href: string, row: string, number: string) => {
    let url = githubUrl(href);
    if (row) {
      host ??= (await client.paseo.hosts.list()).self.serverId;
      const prefix = "sidebar-workspace-row-" + host + ":";
      if (!row.startsWith(prefix)) return null;
      const workspace = client.paseo.workspaces.ref(row.slice(prefix.length));
      const snapshot = workspace.current() ?? (await workspace.refresh());
      url = githubUrl(snapshot?.githubRuntime?.pullRequest?.url ?? "");
      if (!url?.endsWith("/pull/" + number)) return null;
    }
    return url ? client.rpc(preview, { url }) : null;
  };
}
