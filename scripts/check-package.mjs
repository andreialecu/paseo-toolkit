// Run in the plugin directory. Check what npm would actually ship, without publishing.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const manifest = JSON.parse(readFileSync("paseo-plugin.json", "utf8"));
const [pack] = JSON.parse(
  execFileSync("npm", ["pack", "--dry-run", "--ignore-scripts", "--json"], { encoding: "utf8" }),
);
const files = new Set(pack.files.map((file) => file.path));
const tracked = execFileSync("git", ["ls-files", "-z", "--", "."], { encoding: "utf8" })
  .split("\0")
  .filter(Boolean);
const required = [
  "package.json",
  "LICENSE",
  "paseo-plugin.json",
  "README.md",
  "OVERVIEW.md",
  "CHANGELOG.md",
];
const entries = tracked.filter((file) => /^index\.(client|server)\.tsx?$/.test(file));
assert(entries.length, "Missing a tracked plugin entry point");
for (const file of tracked) {
  if (/^(client|server|shared)\//.test(file) && !/\.(test|spec)\./.test(file)) required.push(file);
}
for (const file of [...required, ...entries, manifest.icon, ...(manifest.media ?? [])]) {
  if (!file || file.startsWith("https://")) continue;
  assert(files.has(file), "Missing from package: " + file);
  assert(tracked.includes(file), "Missing from Git: " + file);
}
for (const file of files) {
  assert(
    !/(^|\/)(\.env(\..*)?|\.npmrc|.*\.(key|pem))$/i.test(file),
    "Unexpected private file: " + file,
  );
}
console.log(pack.id, files.size, "files,", pack.size, "bytes packed");
