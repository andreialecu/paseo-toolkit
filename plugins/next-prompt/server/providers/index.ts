import { claude } from "./claude.js";
import { codex } from "./codex.js";
export const adapters = { claude, codex };
export type NativeProvider = keyof typeof adapters;
export function strategy(provider: string): NativeProvider | "local" {
  return Object.hasOwn(adapters, provider)
    ? (provider as NativeProvider)
    : "local";
}
