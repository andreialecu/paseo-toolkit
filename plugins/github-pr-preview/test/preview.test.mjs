import assert from "node:assert/strict";
import test from "node:test";
import { githubUrl, preview } from "../shared/preview.ts";

test("canonicalizes deep links without losing repository identity", () => {
  for (const [link, expected] of [
    ["https://github.com/orbit/app/pull/42/files#diff", "https://github.com/orbit/app/pull/42"],
    [
      "https://github.com/orbit/api/issues/42?x=1#issuecomment-1",
      "https://github.com/orbit/api/issues/42",
    ],
    ["https://github.com/org-name/app.v2/pull/7/", "https://github.com/org-name/app.v2/pull/7"],
  ])
    assert.equal(githubUrl(link), expected);
});

test("rejects unrelated hosts, non-item paths and invalid numbers", () => {
  for (const url of [
    "https://github.com.example.org/org/app/pull/2",
    "https://github.com@other.example/org/app/issues/2",
    "https://github.com/org/../pull/2",
    "https://github.com/org/app/issues/0",
    "https://github.com/org/app/pull/42abc",
    "https://github.com/org/app/discussions/42",
    "http://github.com/org/app/pull/42",
  ])
    assert.equal(githubUrl(url), null, url);
});

test("issue previews have a comment count and PR previews require diff details", () => {
  const issue = {
    kind: "issue",
    url: "https://github.com/orbit/app/issues/2",
    title: "Reminder",
    state: "OPEN",
    body: "",
    author: null,
    labels: [],
    comments: 2,
    reason: null,
  };
  assert.deepEqual(preview.output.parse(issue), issue);
  assert.equal(preview.output.safeParse({ ...issue, kind: "pr" }).success, false);
  assert.equal(preview.output.parse(null), null);
});
