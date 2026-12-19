import { defineRpc, defineSubscription } from "@getpaseo/plugin";
import { z } from "zod";

const count = z.number().int().nonnegative();
const tokens = z.object({ input: count, cached: count, output: count });
const totals = tokens.extend({ turns: count });
const period = z.object({
  since: count,
  conversation: totals,
  prediction: totals,
});
export const odometer = z.object({ trip: period, lifetime: period });
export const sample = tokens.extend({
  kind: z.enum(["conversation", "prediction"]),
  startedAt: count,
});
export type Sample = z.infer<typeof sample>;
export type Period = z.infer<typeof period>;
export type Odometer = z.infer<typeof odometer>;
export const usage = defineSubscription({
  name: "next.usage",
  input: z.object({}),
  event: odometer.extend({ saved: z.boolean() }),
});
export const resetTrip = defineRpc({
  name: "next.reset",
  input: z.object({ since: count }),
  output: z.boolean(),
});
