import { test } from "node:test";
import assert from "node:assert/strict";
import { bundle, html } from "./preview.mjs";
import { chromium } from "playwright-core";
const script = await bundle();
test("Tab, Escape, IME, existing drafts, two panes and both editors", async (t) => {
  const browser = await chromium.launch({ channel: "chrome" });
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.addScriptTag({ content: script });
  for (const rich of [true, false]) {
    await page.evaluate((rich) => {
      const editor = rich
        ? '<div contenteditable="true" data-prompt-editor data-empty aria-placeholder="Ask"></div>'
        : '<textarea data-composer-input placeholder="Ask"></textarea>';
      document.body.innerHTML = ["a", "b"]
        .map(
          (k) =>
            '<section><i data-testid="next-prompt-anchor-' +
            k +
            '"></i>' +
            editor +
            "</section>"
        )
        .join("");
      window.field = document.querySelector("textarea,div");
      window.attr = rich ? "aria-placeholder" : "placeholder";
      window.calls = 0;
      window.show = () =>
        bridge.attach(
          "next-prompt-anchor-a",
          "Test next",
          () => {
            calls++;
            return true;
          },
          () => {},
          () => {}
        );
    }, rich);
    const outcome = await page.evaluate(() => {
      const stop = show();
      const send = (key, opts = {}) =>
        !field.dispatchEvent(
          new KeyboardEvent("keydown", {
            key,
            cancelable: true,
            bubbles: true,
            ...opts,
          })
        );
      field.focus();
      const results = [
        field.getAttribute(attr),
        document
          .querySelector("section:last-child > :last-child")
          .getAttribute(attr),
      ];
      for (const flag of [
        "shiftKey",
        "ctrlKey",
        "metaKey",
        "altKey",
        "repeat",
        "isComposing",
      ])
        results.push(send("Tab", { [flag]: true }));
      results.push(
        send("Enter"),
        send("Tab"),
        send("Tab"),
        calls,
        field.getAttribute(attr)
      );
      stop();
      show();
      results.push(send("Escape"), send("Tab"), calls);
      show();
      field.dispatchEvent(new Event("compositionstart"));
      results.push(send("Tab"));
      if ("value" in field) field.value = "draft";
      else field.textContent = "draft";
      show();
      results.push(send("Tab"), calls);
      return results;
    });
    assert.deepEqual(outcome, [
      "Test next   ⇥ Tab",
      "Ask",
      false,
      false,
      false,
      false,
      false,
      false,
      false,
      true,
      false,
      1,
      "Ask",
      true,
      false,
      1,
      false,
      false,
      1,
    ]);
  }
});
test("keyboard edits only the chosen draft in both themes", async (t) => {
  const browser = await chromium.launch({ channel: "chrome" });
  t.after(() => browser.close());
  for (const colorScheme of ["dark", "light"]) {
    const page = await browser.newPage({ colorScheme });
    await page.setContent(html(script));
    const box = page.locator("textarea");
    assert.equal(await box.inputValue(), "");
    await page.keyboard.press("Tab");
    assert.equal(
      await box.inputValue(),
      "Now add fahrenheitToCelsius in one line"
    );
    await page.locator("#codex").click();
    await page.keyboard.press("Escape");
    assert.equal(await box.getAttribute("placeholder"), "Write a message…");
    await page.locator("#again").click();
    await page.keyboard.type("Keep my draft");
    await page.keyboard.press("Tab");
    assert.equal(await box.inputValue(), "Keep my draft");
    await page.locator("#claude").click();
    assert.equal(
      await box.inputValue(),
      "Now add fahrenheitToCelsius in one line"
    );
    await page.close();
  }
});
test("automatic predictions require a visible empty web editor", async (t) => {
  const browser = await chromium.launch({ channel: "chrome" });
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.setContent(html(script));
  assert.deepEqual(
    await page.evaluate(() => {
      const ready = () => bridge.canAutoPredict("next-prompt-anchor-lab");
      const field = document.querySelector("textarea");
      const results = [ready()];
      field.parentElement.hidden = true;
      results.push(ready());
      field.parentElement.hidden = false;
      field.value = "draft";
      results.push(ready());
      field.value = "";
      Object.defineProperty(document, "visibilityState", { value: "hidden" });
      results.push(ready());
      return results;
    }),
    [true, false, false, false]
  );
});
test("detaching a pane preserves its hint and Escape after return dismisses it once", async (t) => {
  const browser = await chromium.launch({ channel: "chrome" });
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.setContent(
    '<section><i data-testid="next-prompt-anchor-a"></i><textarea data-composer-input placeholder="Ask"></textarea></section>'
  );
  await page.addScriptTag({ content: script });
  const result = await page.evaluate(async () => {
    const pane = document.querySelector("section"),
      field = document.querySelector("textarea");
    let dismissed = 0;
    const mount = () =>
      bridge.attach(
        "next-prompt-anchor-a",
        "Next",
        () => true,
        () => dismissed++,
        () => {}
      );
    const dispose = mount();
    pane.remove();
    field.disabled = true;
    await Promise.resolve();
    dispose();
    const before = dismissed;
    field.disabled = false;
    document.body.append(pane);
    mount();
    field.focus();
    const shown = field.placeholder;
    field.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
        cancelable: true,
      })
    );
    return [before, shown, dismissed, field.placeholder];
  });
  assert.deepEqual(result, [0, "Next   ⇥ Tab", 1, "Ask"]);
});
