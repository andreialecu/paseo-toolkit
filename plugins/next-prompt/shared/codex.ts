import { z } from "zod";
import { defineRpc } from "@getpaseo/plugin";

export const generation = z.enum(["visible", "manual", "always"]);
export const models = z.enum(["session", "gpt-6.1-terra", "gpt-6-luna"]);
export const efforts = z.enum(["low", "medium", "session"]);
export const predictionSettings = z.object({
  mode: generation.default("visible"),
  model: models.default("session"),
  effort: efforts.default("low"),
});
export type PredictionSettings = z.infer<typeof predictionSettings>;
export const opportunity = z.object({ id: z.string(), manual: z.boolean() });
export type Opportunity = z.infer<typeof opportunity>;
export const generate = defineRpc({
  name: "next.generate",
  input: z.object({ agentId: z.string(), id: z.string() }),
  output: z.boolean(),
});
