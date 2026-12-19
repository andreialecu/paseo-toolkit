import { type PluginFilePanelProps, useFileBytes } from "@getpaseo/plugin/client";
import { Loading } from "@getpaseo/plugin/client/ui";
import { Text, View } from "react-native";
import { HtmlFrame, canFrame } from "./web";

export function HtmlPanel({ file, theme }: PluginFilePanelProps) {
  const state = useFileBytes(file);
  const message = (text: string, color = theme.colors.foregroundMuted) => (
    <View style={{ flex: 1, padding: 24, backgroundColor: theme.colors.surface0 }}>
      <Text style={{ color, fontSize: theme.fontSize?.base ?? 14 }}>{text}</Text>
    </View>
  );

  if (!canFrame) return message("HTML preview needs the desktop or web app.");
  if (state.status === "loading") return <Loading />;
  if (state.status === "error") return message(state.error.message, theme.colors.statusDanger);
  return (
    <View style={{ flex: 1, minHeight: 0, backgroundColor: "white" }}>
      <HtmlFrame bytes={state.bytes} />
    </View>
  );
}
