import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

export function githubUrl(value: string) {
  const match =
    /^https:\/\/github\.com\/([a-z0-9-]+\/(?!\.{1,2}\/)[a-z0-9._-]+)\/(pull|issues)\/([1-9]\d{0,9})(?:[/?#]|$)/i.exec(
      value,
    );
  return match
    ? "https://github.com/" + match[1] + "/" + match[2].toLowerCase() + "/" + match[3]
    : null;
}
const common = z.object({
  url: z.string(),
  title: z.string(),
  state: z.string(),

  author: z.object({ login: z.string() }).nullable(),
  body: z.string(),
  labels: z.array(z.object({ name: z.string() })),
});
export const prFields = common.extend({
  isDraft: z.boolean(),
  headRefName: z.string(),
  baseRefName: z.string(),

  additions: z.number(),
  deletions: z.number(),
  changedFiles: z.number(),
  reviewDecision: z.string().nullable(),
});
export const details = z.discriminatedUnion("kind", [
  prFields.extend({ kind: z.literal("pr") }),
  common.extend({ kind: z.literal("issue"), comments: z.number(), reason: z.string().nullable() }),
]);
export type Details = z.infer<typeof details>;
export const preview = defineRpc({
  name: "github.preview",
  input: z.object({ url: z.string().max(512) }),
  output: details.nullable(),
});
