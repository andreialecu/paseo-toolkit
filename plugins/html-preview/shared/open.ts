import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

// Hand the file to the daemon host's own apps: its default browser, or its file manager.
export const openOnHostRpc = defineRpc({
  name: "html-preview.open",
  input: z.object({
    path: z.string().min(1),
    action: z.enum(["browser", "reveal"]),
  }),
  output: z.object({ ok: z.literal(true) }),
});
