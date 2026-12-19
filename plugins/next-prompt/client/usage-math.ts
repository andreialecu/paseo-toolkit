import type { Period } from "../shared/usage";

export function tokenCount(t: Period["conversation"], excludeCache = false) {
  return t.input + t.output - (excludeCache ? t.cached : 0);
}
export function overhead(
  { conversation, prediction }: Period,
  excludeCache = false
) {
  const base = tokenCount(conversation, excludeCache);
  if (!base) return "—";
  const percent = (100 * tokenCount(prediction, excludeCache)) / base;
  if (percent > 0 && percent < 0.1) return "<0.1%";
  return percent.toLocaleString(undefined, { maximumFractionDigits: 1 }) + "%";
}
