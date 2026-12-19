import { Platform } from "react-native";
import { githubUrl, type Details } from "../shared/preview";
import type { resolver } from "./target";

// Only this file touches the desktop/web document.
interface NodeBox {
  closest(selector: string): NodeBox | null;
  contains(element: unknown): boolean;
  matches(selector: string): boolean;
  getAttribute(name: string): string | null;
  getBoundingClientRect(): {
    left: number;
    right: number;
    top: number;
    bottom: number;
    width: number;
    height: number;
  };
  isConnected: boolean;
  textContent: string | null;
  style: { cssText: string; visibility: string };
  querySelector(selector: string): NodeBox | null;
  setAttribute(key: string, value: string): void;
  append(...nodes: NodeBox[]): void;
  remove(): void;
}
interface Input {
  target: NodeBox | null;
  relatedTarget?: NodeBox | null;
  pointerType?: string;
  key?: string;
}
declare const document: {
  body: NodeBox;
  querySelectorAll(selector: string): Iterable<NodeBox>;
  createElement(name: string): NodeBox;
  addEventListener(type: string, handler: (e: Input) => void, capture: boolean): void;
  removeEventListener(type: string, handler: (e: Input) => void, capture: boolean): void;
};
declare const window: {
  innerWidth: number;
  innerHeight: number;
  addEventListener(type: string, handler: () => void): void;
  removeEventListener(type: string, handler: () => void): void;
};

function box(text: string, css: string) {
  const node = document.createElement("div");
  node.textContent = text;
  node.style.cssText = css;
  return node;
}
function render(pr: Details | null, anchor: NodeBox, sidebar: boolean, label = "") {
  // The hover overlay lives outside React. Inherit Paseo's live Unistyles
  // variables, including manual themes that differ from the OS preference.
  const fg = "var(--colors-foreground, CanvasText)";
  const muted = "var(--colors-foreground-muted, GrayText)";
  const card = box(
    "",
    `position:fixed;pointer-events:none;z-index:2147483647;box-sizing:border-box;width:min(378px,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow:hidden;overflow-wrap:anywhere;border:1px solid var(--colors-border-accent, var(--colors-border, ButtonBorder));border-radius:13px;background:var(--colors-popover, var(--colors-surface1, Canvas));color:${fg};box-shadow:0 10px 38px #0003;padding:15px 17px;font:13px/1.45 var(--fontFamily-ui, system-ui);text-align:left`,
  );
  card.setAttribute("data-github-pr-preview", "true");
  card.setAttribute("role", "tooltip");
  if (!pr) {
    card.setAttribute("aria-busy", "true");
    card.style.cssText += ";width:fit-content;max-width:calc(100vw - 24px);padding:10px 14px";
    card.append(
      box(label, "font-weight:600"),
      box("Loading from GitHub…", "margin-top:3px;color:" + muted),
    );
  } else {
    const green = "var(--colors-status-success, currentColor)";
    const red = "var(--colors-status-danger, currentColor)";
    const state =
      pr.kind === "pr" && pr.state === "OPEN" && pr.isDraft
        ? "Draft"
        : pr.state.slice(0, 1) + pr.state.slice(1).toLowerCase();
    const accent =
      state === "Merged"
        ? "var(--colors-status-merged, var(--colors-accent, currentColor))"
        : state === "Open"
          ? green
          : state === "Closed"
            ? red
            : muted;
    const clamp = "display:-webkit-box;-webkit-box-orient:vertical;overflow:hidden;";
    const line = "overflow:hidden;white-space:nowrap;text-overflow:ellipsis;";
    const repo = pr.url.split("/").slice(3);
    const fixed = "flex:none;white-space:nowrap;overflow-wrap:normal;";
    const header = box("", "display:flex;align-items:center;gap:8px;font-size:12px;");
    header.append(
      box(
        state,
        fixed +
          `font-weight:650;background:color-mix(in srgb, currentColor 14%, transparent);color:${accent};padding:2px 8px;border-radius:20px`,
      ),
      box((pr.kind === "pr" ? "PR #" : "Issue #") + repo[3], fixed + "font-weight:600;color:" + fg),
      box(repo[0] + "/" + repo[1], line + "min-width:0;color:" + muted),
    );
    card.append(
      header,
      box(
        pr.title,
        clamp +
          "-webkit-line-clamp:3;font-size:16px;line-height:1.32;font-weight:650;margin:10px 0 6px",
      ),
    );
    const review = (pr.kind === "pr" ? pr.reviewDecision : pr.reason)
      ?.replace(/_/g, " ")
      .toLowerCase();
    if (pr.author || review)
      card.append(
        box(
          [pr.author ? "@" + pr.author.login : "", review].filter(Boolean).join("  ·  "),
          line + "color:" + muted,
        ),
      );
    if (pr.kind === "pr")
      card.append(
        box(
          pr.headRefName + " → " + pr.baseRefName,
          line + "font:12px/1.6 var(--fontFamily-mono, monospace);margin-top:4px;color:" + muted,
        ),
      );
    if (pr.body) card.append(box(pr.body, clamp + "-webkit-line-clamp:4;margin-top:9px"));
    const stats = box(
      "",
      "display:flex;gap:10px;align-items:center;border-top:1px solid var(--colors-border, ButtonBorder);padding-top:10px;margin-top:12px;font-weight:600;font-variant-numeric:tabular-nums",
    );
    if (pr.kind === "issue")
      stats.append(
        box(
          pr.comments + (pr.comments === 1 ? " comment" : " comments"),
          "white-space:nowrap;color:" + muted,
        ),
      );
    else
      stats.append(
        box("+" + pr.additions, "white-space:nowrap;color:" + green),
        box("−" + pr.deletions, "white-space:nowrap;color:" + red),
        box(
          pr.changedFiles + (pr.changedFiles === 1 ? " file" : " files"),
          "white-space:nowrap;color:" + muted,
        ),
      );
    if (pr.labels.length)
      stats.append(
        box(
          pr.labels.map((l) => l.name).join(" · "),
          line + "margin-left:auto;color:" + muted + ";font-size:12px",
        ),
      );
    card.append(stats);
  }
  document.body.append(card);
  const r = anchor.getBoundingClientRect(),
    size = card.getBoundingClientRect();
  const x = sidebar ? r.right + 12 : r.left;
  const y = sidebar
    ? r.top - 12
    : r.bottom + size.height + 20 <= window.innerHeight
      ? r.bottom + 9
      : r.top - size.height - 9;
  card.style.cssText +=
    ";left:" +
    Math.max(12, Math.min(x, window.innerWidth - size.width - 12)) +
    "px;top:" +
    Math.max(12, Math.min(y, window.innerHeight - size.height - 12)) +
    "px;";
  return card;
}

// A native tooltip can mount after our loading card. Only suppress a
// duplicate for this target and restore the host's inline style on exit.
function suppressDuplicate(href: string, number: string) {
  const selector = number
    ? '[data-testid="workspace-hover-card"]'
    : '[role="tooltip"]:not([data-github-pr-preview])';
  let hidden: NodeBox | null = null;
  let previous = "";
  function restore() {
    if (hidden && hidden.style.visibility === "hidden") hidden.style.visibility = previous;
    hidden = null;
  }
  function sync() {
    for (const node of document.querySelectorAll(selector)) {
      const match = number
        ? node
            .querySelector('[role="link"]')
            ?.textContent?.trim()
            .match(/^#?(\d+)\b/)?.[1] === number
        : node.textContent?.trim().endsWith(href);
      if (!match) continue;
      if (hidden !== node) {
        restore();
        previous = node.style.visibility;
        hidden = node;
        node.style.visibility = "hidden";
      }
      return;
    }
    restore();
  }
  sync();
  return { sync, restore };
}

export function install(resolve: ReturnType<typeof resolver>) {
  if (Platform.OS !== "web" || typeof document === "undefined") return () => {};
  let active: NodeBox | null = null,
    card: NodeBox | null = null,
    timer: ReturnType<typeof setTimeout> | undefined,
    version = 0;
  let watch: ReturnType<typeof setInterval> | undefined;
  let duplicate: ReturnType<typeof suppressDuplicate> | undefined;
  function clear() {
    duplicate?.restore();
    duplicate = undefined;
    clearInterval(watch);
    version++;
    clearTimeout(timer);
    active = null;
    card?.remove();
    card = null;
  }
  function enter(e: Input) {
    if (e.pointerType === "touch") return;
    const anchor = e.target?.closest?.('a[href],[role="link"]');
    if (!anchor || anchor === active) return;
    clear();
    const href = anchor.getAttribute("href") ?? "";
    const row =
      anchor.closest('[data-testid^="sidebar-workspace-row-"]')?.getAttribute("data-testid") ?? "";
    const number = anchor.textContent?.trim().match(/^#?(\d+)\b/)?.[1] ?? "";
    if (!githubUrl(href) && !(row && number)) return;
    active = anchor;
    const current = version;
    const valid = () =>
      anchor.isConnected &&
      (anchor.getAttribute("href") ?? "") === href &&
      (!row ||
        (anchor.closest('[data-testid^="sidebar-workspace-row-"]')?.getAttribute("data-testid") ===
          row &&
          anchor.textContent?.trim().match(/^#?(\d+)\b/)?.[1] === number));
    timer = setTimeout(async () => {
      if (current !== version) return;
      if (!valid()) return clear();
      const parts = githubUrl(href)?.split("/");
      const label = parts
        ? (parts[5] === "issues" ? "Issue" : "PR") +
          " · " +
          parts[3] +
          "/" +
          parts[4] +
          " #" +
          parts[6]
        : "PR #" + number;
      card = render(null, anchor, !!row, label);
      duplicate = suppressDuplicate(href, row ? number : "");
      watch = setInterval(() => {
        if (!valid()) clear();
        else duplicate?.sync();
      }, 250);
      try {
        const pr = await resolve(href, row, number);
        if (current !== version) return;
        if (!pr || !valid()) {
          clear();
          return;
        }
        card.remove();
        card = render(pr, anchor, !!row);
      } catch {
        if (current === version) clear();
      }
    }, 180);
  }
  function scroll(e: Input) {
    // Chat streams and other panes can scroll independently of this link.
    if (active && e.target?.contains?.(active) && !active.matches(":hover")) clear();
  }
  function leave(e: Input) {
    if (active && active.contains(e.target) && !active.contains(e.relatedTarget ?? null)) clear();
  }
  function key(e: Input) {
    if (e.key === "Escape") clear();
  }
  const handlers: Record<string, (e: Input) => void> = {
    pointerover: enter,
    pointerout: leave,
    focusin: enter,
    focusout: leave,
    keydown: key,
    pointerdown: clear,
    scroll,
  };
  for (const [type, fn] of Object.entries(handlers)) document.addEventListener(type, fn, true);
  window.addEventListener("blur", clear);
  window.addEventListener("resize", clear);
  return () => {
    clear();
    for (const [type, fn] of Object.entries(handlers)) document.removeEventListener(type, fn, true);
    window.removeEventListener("blur", clear);
    window.removeEventListener("resize", clear);
  };
}
