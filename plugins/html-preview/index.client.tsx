import type { PluginClientContext } from "@getpaseo/plugin/client";
import { HtmlPanel } from "./client/panel";

export default function contribute(client: PluginClientContext) {
  return client.addFilePanel({
    id: "html",
    title: "Large HTML Preview",
    icon: "Globe",
    files: { extensions: ["html", "htm"] },
    Component: HtmlPanel,
  });
}
