import type { PluginComposer } from "@getpaseo/plugin/client";
type Draft = Pick<
  PluginComposer,
  "context" | "prompt" | "attachments" | "insertText"
>;
// The SDK filters by agent but does not bind this pill to a particular pane.
export function singleDraft<T>(drafts: readonly T[]) {
  return drafts.length === 1 ? drafts[0] : undefined;
}
export function empty(d?: Draft) {
  return (
    d?.context === "agent" && d.prompt === "" && d.attachments.length === 0
  );
}
export function accept(d: Draft | undefined, text: string) {
  if (!d || !text || !empty(d)) return false;
  d.insertText(text);
  return true;
}
