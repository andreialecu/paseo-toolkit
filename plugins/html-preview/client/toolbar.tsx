import type { PluginFilePanelProps } from "@getpaseo/plugin/client";
import { Icon } from "@getpaseo/plugin/client/ui";
import { Pressable, Text, View } from "react-native";

type Theme = PluginFilePanelProps["theme"];

export interface ToolbarAction {
  id: string;
  label: string;
  icon: string;
  onPress(): void;
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)} MB`;
}

export function Toolbar({
  theme,
  status,
  error,
  actions,
}: {
  theme: Theme;
  status: string;
  error?: string | null;
  actions: readonly ToolbarAction[];
}) {
  const fontSize = theme.fontSize?.sm ?? 12;
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 2,
        minHeight: 32,
        paddingLeft: 12,
        paddingRight: 4,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
        backgroundColor: theme.colors.surface0,
      }}
    >
      <Text
        numberOfLines={1}
        style={{
          flex: 1,
          color: error ? theme.colors.statusDanger : theme.colors.foregroundMuted,
          fontSize,
        }}
      >
        {error ?? status}
      </Text>
      {actions.map((action) => (
        <Pressable
          key={action.id}
          accessibilityRole="button"
          accessibilityLabel={action.label}
          onPress={action.onPress}
          style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => ({
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            paddingHorizontal: 8,
            paddingVertical: 5,
            borderRadius: 6,
            backgroundColor: pressed || hovered ? theme.colors.surface2 : "transparent",
          })}
        >
          <Icon name={action.icon} size={14} color={theme.colors.foregroundMuted} />
          <Text style={{ color: theme.colors.foregroundMuted, fontSize }}>{action.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}
