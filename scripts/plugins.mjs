// Print the validated CI matrix. Run from the repository root.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";

const json = (file) => JSON.parse(readFileSync(file, "utf8"));
const config = json("release-please-config.json").packages;
const versions = json(".release-please-manifest.json");
const plugins = readdirSync("plugins", { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();
assert(plugins.length, "No plugin directories found");
const paths = plugins.map((id) => "plugins/" + id);
assert.deepEqual(
  Object.keys(config).sort(),
  paths,
  "Register each plugin in release-please-config.json",
);
assert.deepEqual(
  Object.keys(versions).sort(),
  paths,
  "Register each plugin in .release-please-manifest.json",
);
for (const id of plugins) {
  assert.match(id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  const dir = "plugins/" + id;
  const manifest = json(dir + "/paseo-plugin.json");
  const pkg = json(dir + "/package.json");
  const lock = json(dir + "/package-lock.json");
  assert.equal(pkg.license, "MIT", dir + " license");
  assert.equal(
    readFileSync(dir + "/LICENSE", "utf8"),
    readFileSync("LICENSE", "utf8"),
    dir + " license text",
  );
  assert.equal(manifest.id, id, dir + " manifest ID");
  assert.equal(config[dir].component, id, dir + " release component");
  assert.equal(versions[dir], pkg.version, dir + " release version");
  assert.equal(lock.version, pkg.version, dir + " lockfile version");
  assert.equal(lock.packages[""].version, pkg.version, dir + " lockfile package version");
  assert(pkg.scripts?.typecheck, dir + " needs a typecheck script");
  for (const file of ["README.md", "OVERVIEW.md", "CHANGELOG.md", ...(manifest.media ?? [])]) {
    if (!file.startsWith("https://"))
      assert(existsSync(dir + "/" + file), dir + " missing " + file);
  }
}
console.log(JSON.stringify(plugins));
