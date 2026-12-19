import { useSettings, type PluginSurfaceProps } from "@getpaseo/plugin/client";
import {
  SettingsSelect,
  SettingsSection,
  SettingsSwitch,
  ScrollView,
} from "@getpaseo/plugin/client/ui";
import { Text } from "react-native";
import { preferences, options } from "../shared/contract";
import type { PredictionSettings } from "../shared/codex";

import { Usage } from "./usage";
export function Settings({ theme }: PluginSurfaceProps) {
  const state = useSettings(preferences);
  const color = theme.colors.foreground;
  if (state.status !== "ready")
    return (
      <Text style={{ color }}>
        {state.status === "loading" ? "Loading…" : "Could not read settings."}
      </Text>
    );
  const { values, saving, revision } = state;
  const prediction = values.prediction;
  const save = (patch: Partial<typeof values>) =>
    void state.save({ ...values, ...patch }, revision);
  const configure = (patch: Partial<PredictionSettings>) =>
    save({ prediction: { ...prediction, ...patch } });
  function toggle(provider: keyof typeof options, label: string) {
    return (
      <SettingsSwitch
        label={label}
        hint={options[provider]}
        value={values[provider]}
        disabled={saving}
        onValueChange={(enabled) => save({ [provider]: enabled })}
      />
    );
  }
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
      <Text style={{ color }}>
        Reopen provider sessions for changes to take effect. Settings apply to
        this host.
      </Text>
      <SettingsSection title="Providers">
        {toggle("claude", "Claude")}
        {toggle("codex", "Codex")}
        {toggle("local", "Other providers")}
      </SettingsSection>
      <SettingsSection title="Codex predictions">
        <SettingsSelect<PredictionSettings["mode"]>
          label="Generate"
          value={prediction.mode}
          disabled={saving}
          onValueChange={(mode) => configure({ mode })}
          options={[
            { label: "Visible tab with empty draft", value: "visible" },
            { label: "On demand", value: "manual" },
            { label: "Every successful turn", value: "always" },
          ]}
          hint="On demand shows a Suggest button. Every turn can use quota even when the tab is closed."
        />
        <SettingsSelect<PredictionSettings["model"]>
          label="Prediction model"
          value={prediction.model}
          disabled={saving}
          onValueChange={(model) => configure({ model })}
          options={[
            { label: "Same as conversation", value: "session" },
            { label: "GPT-6.1 Terra", value: "gpt-6.1-terra" },
            { label: "GPT-6 Luna", value: "gpt-6-luna" },
          ]}
          hint="Only the temporary fork changes. A different model may reuse less cache. Unavailable models are skipped without retrying."
        />
        <SettingsSelect<PredictionSettings["effort"]>
          label="Reasoning"
          value={prediction.effort}
          disabled={saving}
          onValueChange={(effort) => configure({ effort })}
          options={[
            { label: "Low", value: "low" },
            { label: "Medium", value: "medium" },
            { label: "Inherit", value: "session" },
          ]}
        />
      </SettingsSection>
      <Usage theme={theme} />
      {state.saveError && (
        <Text style={{ color }}>
          Could not save. Reload settings and try again.
        </Text>
      )}
    </ScrollView>
  );
}
