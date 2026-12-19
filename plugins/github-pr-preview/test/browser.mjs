import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { chromium } from "playwright-core";

// Exercise the production client entry. Only the Paseo host and RPC data are fixtures.
let browser, script;
before(async () => {
  const bundle = await build({
    entryPoints: ["index.client.tsx"],
    bundle: true,
    format: "iife",
    globalName: "previewPlugin",
    write: false,
    plugins: [
      {
        name: "web-platform",
        setup(build) {
          build.onResolve({ filter: /^react-native$/ }, () => ({
            path: "platform",
            namespace: "mock",
          }));
          build.onLoad({ filter: /.*/, namespace: "mock" }, () => ({
            contents: 'export const Platform = { OS: "web" }',
          }));
        },
      },
    ],
  });
  script = bundle.outputFiles[0].text;
  browser = await chromium.launch({ channel: "chrome" });
});
after(async () => browser?.close());

async function fixture(t) {
  const page = await browser.newPage({ viewport: { width: 320, height: 480 } });
  t.after(() => page.close());
  page.setDefaultTimeout(4000);
  await page.setContent(`<!doctype html>
    <style>:root{--colors-popover:#272a29;--colors-foreground:#fff}</style>
    <a id="issue" href="https://github.com/orbit/very-long-repository-name/issues/123456#event">Issue</a>
    <a id="other" href="https://example.com/a/b/pull/42">Other</a>
    <div data-testid="sidebar-workspace-row-test:ws">
      <span role="link" style="color:black"><span style="color:white">42 Merged</span></span>
    </div>
    <div id="unrelated" role="tooltip">Keep me visible</div>
    <div id="native" role="tooltip">https://github.com/orbit/very-long-repository-name/issues/123456#event</div>
    <div data-testid="workspace-hover-card"><span role="link">42</span></div>`);
  await page.addScriptTag({ content: script });
  await page.evaluate(() => {
    window.requests = [];
    window.dispose = previewPlugin.default({
      paseo: {
        hosts: { list: async () => ({ self: { serverId: "test" } }) },
        workspaces: {
          ref: (id) => ({
            current: () =>
              id === "ws" && {
                githubRuntime: { pullRequest: { url: "https://github.com/orbit/app/pull/42" } },
              },
          }),
        },
      },
      rpc: (_, { url }) =>
        new Promise((resolve) => {
          const pr = url.endsWith("/pull/42");
          window.requests.push(() =>
            resolve({
              url,
              kind: pr ? "pr" : "issue",
              state: pr ? "MERGED" : "OPEN",
              title: "<i>Untrusted title</i>",
              labels: [],
              body: "Summary",
              comments: 2,
              headRefName: "topic",
              baseRefName: "main",
              additions: 63,
              deletions: 8,
              changedFiles: 2,
            }),
          );
        }),
    });
  });
  return { page, card: page.locator("[data-github-pr-preview]") };
}

test("first hover survives unrelated scroll, keeps the full number and isolates tooltips", async (t) => {
  const { page, card } = await fixture(t);
  await page.hover("#issue");
  await page.waitForSelector("[aria-busy=true]");
  assert(await page.isVisible("#unrelated"));
  assert(!(await page.isVisible("#native")));
  await page.evaluate(() => {
    document.querySelector("#other").dispatchEvent(new Event("scroll"));
    window.requests[0]();
  });
  await page.waitForSelector("[data-github-pr-preview]:not([aria-busy])");
  assert.match(await card.innerText(), /Issue #123456/);
  assert.equal(await card.locator("i").count(), 0);
  const badge = card.getByText("Open", { exact: true });
  assert(
    await badge.evaluate((node) => node.clientHeight < 26 && node.scrollWidth === node.clientWidth),
  );
  await page.keyboard.press("Escape");
  assert.equal(await card.count(), 0);
  assert(await page.isVisible("#native"));
});

test("sidebar uses the active theme and stays in sync when it changes", async (t) => {
  const { page, card } = await fixture(t);
  await page.hover('[data-testid^="sidebar-workspace-row"] [role=link]');
  await page.waitForFunction(() => window.requests.length === 1);
  assert.equal(
    await card.evaluate((node) => getComputedStyle(node).backgroundColor),
    "rgb(39, 42, 41)",
  );
  await page.evaluate(() => window.requests[0]());
  await card.getByText("Merged").waitFor();
  assert.match(await card.innerText(), /PR #42/);
  await page.evaluate(() => document.documentElement.style.setProperty("--colors-popover", "#fff"));
  assert.equal(
    await card.evaluate((node) => getComputedStyle(node).backgroundColor),
    "rgb(255, 255, 255)",
  );
  await page.evaluate(() => window.dispose());
  assert.equal(await card.count(), 0);
});

test("a late response cannot reopen a dismissed card or leak into another link", async (t) => {
  const { page, card } = await fixture(t);
  await page.focus("#issue");
  await page.waitForFunction(() => window.requests.length === 1);
  await page.focus("#other");
  await page.evaluate(() => window.requests[0]());
  await page.waitForTimeout(300);
  assert.equal(await card.count(), 0);
  assert.equal(await page.evaluate(() => window.requests.length), 1);
});
