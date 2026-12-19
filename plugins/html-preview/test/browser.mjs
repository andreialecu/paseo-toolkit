import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { chromium } from "playwright-core";

// Load documents the way the panel does: prologue plus file bytes in a blob: URL,
// shown in an iframe sandboxed with allow-scripts only.
let browser, script;
before(async () => {
  const bundle = await build({
    entryPoints: ["shared/document.ts"],
    bundle: true,
    format: "iife",
    globalName: "doc",
    write: false,
  });
  script = bundle.outputFiles[0].text;
  browser = await chromium.launch({ channel: "chrome" });
});
after(async () => browser?.close());

async function open(t, html, { repeat = 0 } = {}) {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.addScriptTag({ content: script });
  return page.evaluate(
    ({ html, repeat }) =>
      new Promise((resolve, reject) => {
        // Pad with table rows to reach the size of a generated report.
        const rows = `<tr><td>${"x".repeat(80)}</td></tr>\n`.repeat(repeat);
        const report = `<script>Promise.resolve(window.__result).then((r) => parent.postMessage(r, "*"))</script>`;
        const bytes = new TextEncoder().encode(html + rows + "</table>" + report);
        const parts = [doc.PROLOGUE, doc.withoutBom(bytes)];
        const url = URL.createObjectURL(new Blob(parts, { type: "text/html;charset=utf-8" }));
        const frame = document.createElement("iframe");
        frame.sandbox = "allow-scripts";
        frame.src = url;
        addEventListener("message", (event) => resolve(event.data), { once: true });
        setTimeout(() => reject(new Error("The document did not report back")), 60000);
        document.body.append(frame);
      }),
    { html, repeat },
  );
}

test("renders a document far above the 2 MiB data: URL cap, with scripts", async (t) => {
  const result = await open(
    t,
    `<!DOCTYPE html><title>Report</title>
     <script>window.__result = new Promise((done) => addEventListener("DOMContentLoaded",
       () => done(document.querySelectorAll("tr").length)))</script><table>`,
    { repeat: 300_000 },
  );
  assert.equal(result, 300_000);
});

test("runs inline scripts in standards mode and keeps storage in memory", async (t) => {
  const result = await open(
    t,
    `﻿<!DOCTYPE html><h1>Report</h1><script>
      localStorage.setItem("seen", "1");
      window.__result = {
        mode: document.compatMode,
        storage: localStorage.getItem("seen"),
        bom: document.body.firstChild.nodeName,
        cookie: (() => { try { return document.cookie, "readable" } catch { return "blocked" } })(),
      };
    </script>`,
  );
  assert.deepEqual(result, { mode: "CSS1Compat", storage: "1", bom: "H1", cookie: "blocked" });
});

test("blocks network requests and remote resources", async (t) => {
  const result = await open(
    t,
    `<script>
      const violations = [];
      document.addEventListener("securitypolicyviolation", (e) => violations.push(e.effectiveDirective));
      window.__result = (async () => {
        const fetched = await fetch("https://example.com/").then(() => "allowed", () => "blocked");
        const image = await new Promise((done) => {
          const img = new Image();
          img.onload = () => done("allowed");
          img.onerror = () => done("blocked");
          img.src = "https://example.com/pixel.png";
        });
        await new Promise((done) => setTimeout(done, 50));
        const parentAccess = (() => { try { return parent.document && "reachable" } catch { return "blocked" } })();
        return { fetched, image, parentAccess, violations: [...new Set(violations)].sort() };
      })();
    </script><table>`,
  );
  assert.deepEqual(result, {
    fetched: "blocked",
    image: "blocked",
    parentAccess: "blocked",
    violations: ["connect-src", "img-src"],
  });
});
