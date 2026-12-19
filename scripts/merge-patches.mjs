import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { isDeepStrictEqual as equal } from "node:util";

function patch(from, to) {
  const match = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
  const a = match.exec(from);
  const b = match.exec(to);
  return (
    a && b && a[1] === b[1] && a[2] === b[2] && Number(b[3]) > Number(a[3])
  );
}

export function eligible(before, after, oldLock, newLock) {
  const { devDependencies: oldDev, ...oldPkg } = before;
  const { devDependencies: newDev, ...newPkg } = after;
  if (
    !equal(oldPkg, newPkg) ||
    !equal(Object.keys(oldDev), Object.keys(newDev))
  )
    return false;
  const changed = [];
  for (const name of Object.keys(oldDev)) {
    const key = "node_modules/" + name;
    const from = oldLock.packages[key]?.version;
    const to = newLock.packages[key]?.version;
    if (from === to && oldDev[name] === newDev[name]) continue;
    if (
      !["@types/node", "typescript", "esbuild", "playwright-core"].includes(
        name
      )
    )
      return false;
    if (!patch(from, to)) return false;
    if (oldDev[name] !== newDev[name]) {
      const prefix = oldDev[name].match(/^[~^]?/)[0];
      if (
        newDev[name] !== prefix + to ||
        !patch(oldDev[name].slice(prefix.length), to)
      )
        return false;
    }
    changed.push(name);
  }
  return changed.length > 0;
}

function main() {
  const { workflow_run: run, repository } = JSON.parse(
    readFileSync(process.env.GITHUB_EVENT_PATH)
  );
  const repo = repository.full_name;
  const git = (...args) =>
    execFileSync("git", args, { encoding: "utf8" }).trim();
  const api = (path, ...args) =>
    JSON.parse(execFileSync("gh", ["api", "repos/" + repo + path, ...args]));
  const [pr] = api(
    "/pulls?base=main&state=open&head=" +
      encodeURIComponent(repository.owner.login + ":" + run.head_branch)
  );
  if (
    !pr ||
    pr.draft ||
    pr.user.login !== "dependabot[bot]" ||
    pr.head.repo.full_name !== repo ||
    pr.head.sha !== run.head_sha ||
    pr.base.sha !== git("rev-parse", "HEAD")
  )
    return;
  const path = "/pulls/" + pr.number;
  const commits = api(path + "/commits");
  if (
    commits.length !== 1 ||
    commits[0].author?.login !== "dependabot[bot]" ||
    !commits[0].commit.verification.verified ||
    commits[0].sha !== run.head_sha ||
    commits[0].parents.length !== 1 ||
    commits[0].parents[0].sha !== pr.base.sha
  )
    return;

  git("fetch", "--no-tags", "origin", "refs/pull/" + pr.number + "/head");
  if (git("rev-parse", "FETCH_HEAD") !== run.head_sha) return;
  const files = git("diff", "--name-only", "HEAD", "FETCH_HEAD").split("\n");
  const dir = "plugins/github-pr-preview/";
  if (
    !files.includes(dir + "package-lock.json") ||
    files.some(
      (file) =>
        ![dir + "package.json", dir + "package-lock.json"].includes(file)
    )
  )
    return;
  const read = (ref, file) => JSON.parse(git("show", ref + ":" + dir + file));
  if (
    !eligible(
      read("HEAD", "package.json"),
      read("FETCH_HEAD", "package.json"),
      read("HEAD", "package-lock.json"),
      read("FETCH_HEAD", "package-lock.json")
    )
  )
    return;
  const result = api(
    path + "/merge",
    "-X",
    "PUT",
    "-f",
    "merge_method=squash",
    "-f",
    "sha=" + run.head_sha
  );
  if (!result.merged) throw new Error(result.message);
  console.log("Merged #" + pr.number);
}

if (import.meta.main) main();
