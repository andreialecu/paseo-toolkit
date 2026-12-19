import test from "node:test";
import assert from "node:assert/strict";
import { eligible } from "./merge-patches.mjs";

function check(name, to, { next = to, extra = {} } = {}) {
  const pkg = (version) => ({ devDependencies: { [name]: version } });
  const lock = (version) => ({
    packages: { ["node_modules/" + name]: { version } },
  });
  return eligible(
    pkg("^1.2.3"),
    { ...pkg(next), ...extra },
    lock("1.2.3"),
    lock(to)
  );
}

test("permits direct development patches, including lockfile-only bumps", () => {
  assert.ok(check("typescript", "1.2.4", { next: "^1.2.4" }));
  assert.ok(check("@types/node", "1.2.4", { next: "^1.2.3" }));
});

test("rejects other changes even with a patch in the lockfile", () => {
  for (const to of ["1.2.2", "1.2.3", "1.3.0", "2.0.0", "1.2.4-rc.1"]) {
    assert.ok(!check("typescript", to, { next: "^" + to }));
  }
  assert.ok(!check("react", "1.2.4", { next: "^1.2.4" }));
  assert.ok(!check("typescript", "1.2.4", { next: "*" }));
  assert.ok(
    !check("typescript", "1.2.4", { next: "^1.2.4", extra: { scripts: {} } })
  );
});
