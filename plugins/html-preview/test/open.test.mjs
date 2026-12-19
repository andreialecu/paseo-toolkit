import assert from "node:assert/strict";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { hostCommand, openOnHost } from "../server/open.ts";

test("opens with each platform's default app or file manager", () => {
  const path = "/reports/a b.html";
  assert.deepEqual(hostCommand(path, "browser", "darwin"), { command: "open", args: [path] });
  assert.deepEqual(hostCommand(path, "reveal", "darwin"), { command: "open", args: ["-R", path] });
  assert.deepEqual(hostCommand(path, "browser", "linux"), { command: "xdg-open", args: [path] });
  assert.deepEqual(hostCommand(path, "reveal", "linux"), { command: "xdg-open", args: ["/reports"] });
  assert.deepEqual(hostCommand("C:\\r\\a.html", "reveal", "win32"), {
    command: "explorer.exe",
    args: ["/select,C:\\r\\a.html"],
  });
});

test("refuses anything but an existing HTML file", async () => {
  const dir = await mkdtemp(join(tmpdir(), "html-preview-"));
  await writeFile(join(dir, "notes.txt"), "x");
  await assert.rejects(openOnHost({ path: "report.html", action: "browser" }), /absolute/);
  await assert.rejects(openOnHost({ path: join(dir, "notes.txt"), action: "browser" }), /\.html/);
  await assert.rejects(openOnHost({ path: join(dir, "missing.html"), action: "browser" }), /ENOENT/);
  await assert.rejects(openOnHost({ path: join(dir, "folder.html"), action: "reveal" }), /ENOENT/);
});
