import { stat } from "node:fs/promises";
import { dirname, extname, isAbsolute } from "node:path";
import type { RpcInput } from "@getpaseo/plugin";
import { execCommand } from "@getpaseo/plugin/server";
import type { openOnHostRpc } from "../shared/open";

type Command = { command: string; args: string[] };

export function hostCommand(
  path: string,
  action: "browser" | "reveal",
  platform: NodeJS.Platform = process.platform,
): Command {
  if (platform === "darwin") {
    return { command: "open", args: action === "reveal" ? ["-R", path] : [path] };
  }
  if (platform === "win32") {
    return { command: "explorer.exe", args: action === "reveal" ? [`/select,${path}`] : [path] };
  }
  return { command: "xdg-open", args: [action === "reveal" ? dirname(path) : path] };
}

// The client only names the file its tab already shows. Refuse anything else, so
// the RPC cannot be used to launch arbitrary files on the host.
export async function openOnHost({ path, action }: RpcInput<typeof openOnHostRpc>) {
  if (!isAbsolute(path)) throw new Error("Expected an absolute path.");
  if (![".html", ".htm"].includes(extname(path).toLowerCase())) {
    throw new Error("Only .html and .htm files can be opened.");
  }
  const info = await stat(path);
  if (!info.isFile()) throw new Error("Not a file.");
  const { command, args } = hostCommand(path, action);
  try {
    await execCommand(command, args, { timeout: 10_000 });
  } catch (error) {
    // explorer.exe exits with 1 even when it opened the window.
    if (process.platform !== "win32") throw error;
  }
  return { ok: true as const };
}
