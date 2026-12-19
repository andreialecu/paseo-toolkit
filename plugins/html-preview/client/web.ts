import { createElement, useEffect, useState, type ReactElement } from "react";
import { Platform } from "react-native";
import { PROLOGUE, withoutBom } from "../shared/document";

// This plugin typechecks without the DOM library. Declare only what this module uses.
declare const Blob: new (parts: (string | Uint8Array)[], options: { type: string }) => unknown;
declare const URL: {
  createObjectURL(blob: unknown): string;
  revokeObjectURL(url: string): void;
};

export const canFrame = Platform.OS === "web";

// The built-in preview passes the page through a data: URL, which Electron caps
// at 2 MiB. A blob: URL has no such cap, and the bytes are never decoded or
// copied into a JavaScript string.
//
// "allow-scripts" without "allow-same-origin" gives the page an opaque origin:
// its scripts run, but cannot reach the Paseo app, its storage or the top window.
export function HtmlFrame({ bytes }: { bytes: Uint8Array }): ReactElement | null {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!canFrame) return;
    const blob = new Blob([PROLOGUE, withoutBom(bytes)], { type: "text/html;charset=utf-8" });
    const created = URL.createObjectURL(blob);
    setUrl(created);
    return () => URL.revokeObjectURL(created);
  }, [bytes]);

  if (!canFrame || !url) return null;
  return createElement("iframe", {
    title: "HTML preview",
    src: url,
    sandbox: "allow-scripts",
    referrerPolicy: "no-referrer",
    style: { flex: 1, minHeight: 0, width: "100%", height: "100%", border: "none", backgroundColor: "white" },
  });
}
