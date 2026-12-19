import { sample } from "../shared/usage";
import { type PredictionSettings } from "../shared/codex";
import { once } from "node:events";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { join } from "node:path";
import type { PluginLaunchWrap } from "@getpaseo/plugin/server";
import { adapters, type NativeProvider } from "./providers";
import { relay } from "./relay.js";
import { z } from "zod";

const frame = z.object({
  key: z.string(),
  epoch: z.number().int().positive(),
  kind: z.enum(["start", "hint", "trace", "ready", "usage"]),
  text: z.string().max(400),
  sample: sample.optional(),
});
type Message = z.infer<typeof frame>;
export type Decide = (options?: PredictionSettings) => void;
export function createBridge(
  receive: (event: Message, decide: Decide) => void
) {
  const server = createServer({ allowHalfOpen: true }, (socket) => {
    socket.setTimeout(2000, () => socket.destroy());
    let buf = "";
    socket
      .setEncoding("utf8")
      .on("error", () => socket.destroy())
      .on("data", (chunk) => {
        buf += chunk;
        if (buf.length > 4096) socket.destroy();
      })
      .on("end", () => {
        let value: unknown;
        try {
          value = JSON.parse(buf);
        } catch {
          return;
        }
        const parsed = frame.safeParse(value);
        if (!parsed.success) {
          socket.destroy();
          return;
        }
        if (parsed.data.kind === "ready") socket.setTimeout(92000);
        else socket.end();
        receive(parsed.data, (options) => {
          if (!socket.destroyed && !socket.writableEnded)
            socket.end(JSON.stringify(options ?? null));
        });
      });
  });
  async function start() {
    const dir = await mkdtemp("/tmp/next-prompt-");
    const socket = join(dir, "events");
    try {
      for (const [name, adapter] of Object.entries(adapters)) {
        // Paseo bundles server imports. Materialize only the selected protocol per executable.
        await writeFile(
          join(dir, name + ".cjs"),
          "(" + relay.toString() + ")(" + adapter.toString() + ")",
          { mode: 0o600 }
        );
      }
      server.listen(socket);
      await once(server, "listening");
      return { dir, socket };
    } catch (error) {
      await rm(dir, { recursive: true, force: true });
      throw error;
    }
  }
  let ready: ReturnType<typeof start> | undefined;
  return {
    async launch(
      provider: NativeProvider,
      key: string
    ): Promise<PluginLaunchWrap> {
      const { dir, socket } = await (ready ??= start());
      const args = [join(dir, provider + ".cjs"), socket, key];
      return process.versions.electron
        ? ["/usr/bin/env", "ELECTRON_RUN_AS_NODE=1", process.execPath, ...args]
        : [process.execPath, ...args];
    },
    async dispose() {
      const paths = await ready?.catch(() => null);
      if (!paths) return;
      server.close();
      await rm(paths.dir, { recursive: true, force: true });
    },
  };
}
