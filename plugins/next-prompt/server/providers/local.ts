type Entry = { turnId?: string | null; item: { type: string; text?: unknown } };
// Conservative opt-in extraction. Never copy a code sample or an arbitrary last line.
export function explicitFollowUp(entries: readonly Entry[], turnId: string) {
  const last = entries.findLast(
    (e) =>
      e.turnId === turnId &&
      ["assistant_message", "user_message"].includes(e.item.type)
  );
  if (
    last?.item.type !== "assistant_message" ||
    typeof last.item.text !== "string"
  )
    return "";
  let next = "";
  let fenced = false;
  for (const raw of last.item.text.split(/\r?\n/)) {
    const line = raw.trim();
    if (/^(?:```|~~~)/.test(line)) {
      fenced = !fenced;
      continue;
    }
    if (fenced) continue;
    const match =
      /^(?:\*\*)?(?:next step|suggested prompt)(?:\*\*)?\s*:\s*(?:\*\*)?\s*(.+)$/iu.exec(
        line
      );
    if (match) next = match[1].trim();
  }
  return next.length <= 400 && !/^[!/#`]|[\x00-\x1f\x7f]/.test(next)
    ? next
    : "";
}
