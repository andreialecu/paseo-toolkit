import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { details, prFields, githubUrl, type Details } from "../shared/preview";
const run = promisify(execFile);
async function gh(args: string[]) {
  const { stdout } = await run("gh", args, {
    timeout: 10000,
    maxBuffer: 1024 * 1024,
    env: { ...process.env, GH_PROMPT_DISABLED: "1", GH_HOST: "github.com" },
  });
  return JSON.parse(stdout);
}

export async function read(url: string): Promise<Details | null> {
  if (githubUrl(url) !== url) return null;
  const [owner, repo, kind, number] = url.split("/").slice(3);
  let item: Details;
  if (kind === "issues") {
    const issue = await gh([
      "api",
      "--hostname",
      "github.com",
      "repos/" + owner + "/" + repo + "/issues/" + number,
    ]);
    // GitHub also resolves /issues/N for pull requests.
    if (issue.pull_request)
      return read("https://github.com/" + owner + "/" + repo + "/pull/" + number);
    item = details.parse({
      kind: "issue",
      url: issue.html_url,
      title: issue.title,
      body: issue.body ?? "",
      state: issue.state.toUpperCase(),
      reason: issue.state_reason ?? null,
      author: issue.user,
      labels: issue.labels,
      comments: issue.comments,
    });
  } else {
    const data = await gh(["pr", "view", url, "--json", Object.keys(prFields.shape).join(",")]);
    item = details.parse({ ...data, kind: "pr" });
  }
  if (item.url.toLowerCase() !== url.toLowerCase()) return null;
  return {
    ...item,
    body: item.body
      .replace(/<!--[\s\S]*?(?:-->|$)/g, "")
      .replace(/^\s*#{1,6}\s+.*$/gm, " ")
      .replace(/^\s*[-*]\s+\[ \].*$/gm, " ")
      .replace(/^\s*[-*]\s+\[[xX]\]\s*/gm, " ")
      .replace(/!?\[([^\]]*)\]\([^)]+\)/g, "$1")
      .replace(/\*\*|~~|`/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 420),
    labels: item.labels.slice(0, 4),
  };
}
