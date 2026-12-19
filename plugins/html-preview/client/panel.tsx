import {
  type PluginFilePanelProps,
  useFileBytes,
  useFileUrl,
} from "@getpaseo/plugin/client";
import { DocumentFrame, Loading } from "@getpaseo/plugin/client/ui";
import { Text, View } from "react-native";
import { HtmlFrame, canFrame } from "./web";

type Theme = PluginFilePanelProps["theme"];

function Message({ theme, text, danger }: { theme: Theme; text: string; danger?: boolean }) {
  return (
    <View style={{ flex: 1, padding: 24, backgroundColor: theme.colors.surface0 }}>
      <Text
        style={{
          color: danger ? theme.colors.statusDanger : theme.colors.foregroundMuted,
          fontSize: theme.fontSize?.base ?? 14,
        }}
      >
        {text}
      </Text>
    </View>
  );
}

// Desktop and web: the page with its scripts, in a sandboxed blob: frame.
function WebPanel({ file, theme }: PluginFilePanelProps) {
  const state = useFileBytes(file);
  if (state.status === "loading") return <Loading />;
  if (state.status === "error") return <Message theme={theme} text={state.error.message} danger />;
  return (
    <View style={{ flex: 1, minHeight: 0, backgroundColor: "white" }}>
      <HtmlFrame bytes={state.bytes} />
    </View>
  );
}

// iOS and Android: Paseo's DocumentFrame shows the file in a WebView with
// JavaScript turned off, and plugins cannot turn it on. The page renders as
// static HTML, so say so above it.
function NativePanel({ file, theme }: PluginFilePanelProps) {
  const state = useFileUrl(file);
  if (state.status === "loading") return <Loading />;
  if (state.status === "error") return <Message theme={theme} text={state.error.message} danger />;
  return (
    <View style={{ flex: 1, minHeight: 0, backgroundColor: theme.colors.surface0 }}>
      <Text
        style={{
          color: theme.colors.foregroundMuted,
          fontSize: theme.fontSize?.sm ?? 12,
          paddingHorizontal: 12,
          paddingVertical: 6,
        }}
      >
        Static view: scripts don't run on mobile.
      </Text>
      <View style={{ flex: 1, minHeight: 0, backgroundColor: "white" }}>
        <DocumentFrame url={state.url} testID="html-preview-native" />
      </View>
    </View>
  );
}

export function HtmlPanel(props: PluginFilePanelProps) {
  return canFrame ? <WebPanel {...props} /> : <NativePanel {...props} />;
}
