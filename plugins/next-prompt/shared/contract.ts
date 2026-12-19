import { opportunity, predictionSettings } from "./codex";
import {
  defineRpc,
  defineSettings,
  defineSubscription,
} from "@getpaseo/plugin";
import { z } from "zod";
export const options = {
  claude: "Native prompt suggestions",
  codex:
    "Experimental. Each prediction uses an extra model turn. The fork inherits session context and tools.",
  local:
    "Look for “Next step” or “Suggested prompt” in the last reply. No extra model call.",
};

export const preferences = defineSettings({
  id: "providers",
  scope: "host",
  version: 1,
  schema: z.object({
    claude: z.boolean().default(true),
    codex: z.boolean().default(false),
    prediction: predictionSettings.prefault({}),
    local: z.boolean().default(false),
  }),
});
export const hints = defineSubscription({
  name: "next.watch",
  input: z.object({ agentId: z.string() }),
  event: z.object({
    text: z.string(),
    offer: opportunity.optional(),
    agentId: z.string(),
    turnId: z.string().nullable(),
  }),
});

export const dismissHint = defineRpc({
  name: "next.dismiss",
  input: z.object({ agentId: z.string(), turnId: z.string() }),
  output: z.boolean(),
});
