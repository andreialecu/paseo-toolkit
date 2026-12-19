import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  useRpc,
  useSubscription,
  type PluginSurfaceProps,
} from "@getpaseo/plugin/client";
import { SettingsSection } from "@getpaseo/plugin/client/ui";
import { usage, resetTrip, type Odometer } from "../shared/usage";
import { tokenCount, overhead } from "./usage-math";

export function Usage({
  theme: { colors },
}: Pick<PluginSurfaceProps, "theme">) {
  const [snapshot, setSnapshot] = useState<Odometer & { saved: boolean }>();
  const connection = useSubscription(usage, {}, setSnapshot);
  const reset = useRpc(resetTrip);
  const [period, setPeriod] = useState<keyof Odometer>("trip");
  const [confirm, setConfirm] = useState<number>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const color = colors.foreground;
  const muted = { color: colors.foregroundMuted, fontSize: 13 };
  const row = {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  } as const;
  async function clear(since: number) {
    setBusy(true);
    try {
      if (!(await reset({ since })))
        setError("Trip was already reset on another device.");
    } catch {
      setError("Reset failed. Try again.");
    } finally {
      setBusy(false);
      setConfirm(undefined);
    }
  }
  function button(label: string, action: () => void, selected?: boolean) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected, disabled: busy }}
        disabled={busy}
        onPress={action}
        style={{
          paddingHorizontal: 12,
          paddingVertical: 8,
          borderRadius: 8,
          backgroundColor: selected ? colors.accent : colors.surface2,
        }}
      >
        <Text
          style={{
            color: selected ? colors.accentForeground : color,
            fontWeight: "600",
          }}
        >
          {label}
        </Text>
      </Pressable>
    );
  }
  const data = snapshot?.[period];
  return (
    <SettingsSection title="Codex usage">
      {!data || connection.status === "error" ? (
        <Text style={muted}>
          {connection.status === "error"
            ? "Usage unavailable."
            : "Loading counters…"}
        </Text>
      ) : (
        <View style={{ gap: 10 }}>
          <View style={row}>
            {(["trip", "lifetime"] as const).map((key) => (
              <View key={key}>
                {button(
                  key === "trip" ? "Trip" : "Total",
                  () => {
                    setPeriod(key);
                    setConfirm(undefined);
                    setError("");
                  },
                  period === key
                )}
              </View>
            ))}
            <Text style={muted}>
              Since {new Date(data.since).toLocaleString()}
            </Text>
          </View>
          <Text style={{ color, fontSize: 21, fontWeight: "600" }}>
            {overhead(data)} extra tokens
          </Text>
          <Text style={muted}>
            Prediction tokens divided by conversation tokens, including cached
            input. Excluding cached input on both sides gives{" "}
            {overhead(data, true)}.
          </Text>
          {(["conversation", "prediction"] as const).map((key) => (
            <View key={key} style={{ gap: 3 }}>
              <View style={{ ...row, justifyContent: "space-between" }}>
                <Text style={{ color }}>
                  {key === "prediction" ? "Predictions" : "Conversation"}
                </Text>
                <Text style={{ color, fontWeight: "600" }}>
                  {tokenCount(data[key]).toLocaleString()} tokens
                </Text>
              </View>
              <Text style={muted}>
                {data[key].turns.toLocaleString()} turns ·{" "}
                {(data[key].input - data[key].cached).toLocaleString()} new
                input · {data[key].cached.toLocaleString()} cached ·{" "}
                {data[key].output.toLocaleString()} output
              </Text>
            </View>
          ))}
          <Text style={muted}>
            Only measured Codex sessions with Next Prompt on this host. Token
            percentages do not measure quota or cost.
          </Text>
          {period === "trip" &&
            (confirm === undefined ? (
              <View style={row}>
                {button("Reset trip", () => {
                  setError("");
                  setConfirm(data.since);
                })}
              </View>
            ) : (
              <>
                <Text style={{ color }}>
                  Reset Trip for this host? Total stays unchanged.
                </Text>
                <View style={row}>
                  {button("Cancel", () => setConfirm(undefined))}
                  {button("Confirm reset", () => void clear(confirm))}
                </View>
              </>
            ))}
          {!!error && (
            <Text style={{ color: colors.statusWarning }}>{error}</Text>
          )}
          {snapshot?.saved === false && (
            <Text style={{ color: colors.statusWarning }}>
              Counters could not be saved. Changes may be lost on reload.
            </Text>
          )}
        </View>
      )}
    </SettingsSection>
  );
}
