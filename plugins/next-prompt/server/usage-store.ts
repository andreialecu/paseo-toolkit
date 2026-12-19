import {
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
  unlinkSync,
} from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { randomUUID } from "node:crypto";
import { odometer, type Odometer } from "../shared/usage";

// Each write is a small, atomic snapshot. A storage failure must not stop an agent.
export function usageStore(
  home = process.env.PASEO_HOME || join(homedir(), ".paseo")
) {
  const dir = join(home, "plugin-data", "next-prompt");
  const file = join(dir, "usage-v1.json");
  return {
    load() {
      try {
        return odometer.parse(JSON.parse(readFileSync(file, "utf8")));
      } catch {
        return undefined;
      }
    },
    save(value: Odometer) {
      const pending = join(dir, randomUUID() + ".tmp");
      try {
        mkdirSync(dir, { recursive: true, mode: 0o700 });
        writeFileSync(pending, JSON.stringify(value), {
          mode: 0o600,
          flag: "wx",
        });
        renameSync(pending, file);
        return true;
      } catch {
        try {
          unlinkSync(pending);
        } catch {
          /* No temporary file was created. */
        }
        return false;
      }
    },
  };
}
