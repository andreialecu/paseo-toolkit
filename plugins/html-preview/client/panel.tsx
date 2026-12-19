import {
  type PluginFilePanelProps,
  useFileBytes,
  useFileText,
  useRpc,
} from "@getpaseo/plugin/client";
import { HtmlFrame as PaseoHtmlFrame, Loading } from "@getpaseo/plugin/client/ui";
import { useCallback, useState } from "react";
import { Text, View } from "react-native";
import { openOnHostRpc } from "../shared/open";
import { Toolbar, formatSize } from "./toolbar";
import { HtmlFrame, canFrame } from "./web";

type Theme = PluginFilePanelProps["theme"];

function Message({ theme, text }: { theme: Theme; text: string }) {
  return (
    <View style={{ flex: 1, padding: 24, backgroundColor: theme.colors.surface0 }}>
      <Text style={{ color: theme.colors.statusDanger, fontSize: theme.fontSize?.base ?? 14 }}>
        {text}
      </Text>
    </View>
  );
}

function useReload() {
  const [run, setRun] = useState(0);
  return [run, useCallback(() => setRun((value) => value + 1), [])] as const;
}

// Desktop and web: the page with its scripts, in a sandboxed blob: frame.
function WebPanel({ file, theme }: PluginFilePanelProps) {
  const state = useFileBytes(file);
  const [run, reload] = useReload();
  const [error, setError] = useState<string | null>(null);
  const openOnHost = useRpc(openOnHostRpc);
  const open = (action: "browser" | "reveal") => {
    setError(null);
    openOnHost({ path: file.path, action }).catch((cause: unknown) =>
      setError(cause instanceof Error ? cause.message : String(cause)),
    );
  };

  if (state.status === "error") return <Message theme={theme} text={state.error.message} />;
  return (
    <View style={{ flex: 1, minHeight: 0, backgroundColor: theme.colors.surface0 }}>
      <Toolbar
        theme={theme}
        status={formatSize(file.size)}
        error={error}
        actions={[
          { id: "reload", label: "Reload", icon: "RotateCw", onPress: reload },
          { id: "browser", label: "Open in browser", icon: "ExternalLink", onPress: () => open("browser") },
          { id: "reveal", label: "Show in folder", icon: "FolderOpen", onPress: () => open("reveal") },
        ]}
      />
      <View style={{ flex: 1, minHeight: 0, backgroundColor: "white" }}>
        {state.status === "loading" ? <Loading /> : <HtmlFrame key={run} bytes={state.bytes} />}
      </View>
    </View>
  );
}

// iOS and Android: Paseo's HtmlFrame runs the page's scripts under its own CSP,
// with no network, storage or navigation.
function NativePanel({ file, theme }: PluginFilePanelProps) {
  const state = useFileText(file);
  const [run, reload] = useReload();

  if (state.status === "error") return <Message theme={theme} text={state.error.message} />;
  return (
    <View style={{ flex: 1, minHeight: 0, backgroundColor: theme.colors.surface0 }}>
      <Toolbar
        theme={theme}
        status={formatSize(file.size)}
        actions={[{ id: "reload", label: "Reload", icon: "RotateCw", onPress: reload }]}
      />
      <View style={{ flex: 1, minHeight: 0, backgroundColor: "white" }}>
        {state.status === "loading" ? (
          <Loading />
        ) : (
          <PaseoHtmlFrame key={run} html={state.text} fill testID="html-preview-native" />
        )}
      </View>
    </View>
  );
}

export function HtmlPanel(props: PluginFilePanelProps) {
  return canFrame ? <WebPanel {...props} /> : <NativePanel {...props} />;
}
