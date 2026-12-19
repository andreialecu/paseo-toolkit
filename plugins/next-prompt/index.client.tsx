import { nextPromptIcon } from "./client/icon";
import {
  useAgent,
  useComposers,
  useRpc,
  useSubscription,
  type PluginClientContext,
  type PluginComposerPillItemProps,
} from "@getpaseo/plugin/client";
import { ComposerPill } from "@getpaseo/plugin/client/ui";
import { useState, useRef, useEffect, useId } from "react";
import { View } from "react-native";
import { hints, dismissHint } from "./shared/contract";
import { generate, type Opportunity } from "./shared/codex";
import { Settings } from "./client/settings";
import { empty, accept, singleDraft } from "./client/accept";
import { attach, canAutoPredict } from "./client/web";
export default function contribute(client: PluginClientContext) {
  function Pill({ agentId, layout }: PluginComposerPillItemProps) {
    const draft = singleDraft(useComposers({ agentId }));
    const status = useAgent(agentId, (a) => a.status);
    const marker =
      "next-prompt-anchor-" +
      encodeURIComponent(JSON.stringify([agentId, useId()]));
    const [inline, setInline] = useState(false);
    const [hint, setHint] = useState<{ text: string; turnId: string } | null>(
      null
    );
    const request = useRpc(generate);
    const [offer, setOffer] = useState<Opportunity>();
    const current = useRef(hint);
    const dismiss = useRpc(dismissHint);
    function clear() {
      if (!hint || current.current !== hint) return;
      void dismiss({ agentId, turnId: hint.turnId }).catch(() => {});
      current.current = null;
      setHint(null);
    }
    const sub = useSubscription(hints, { agentId }, (event) => {
      if (event.agentId !== agentId) return;
      setOffer(event.offer);
      current.current =
        event.turnId && event.text
          ? { turnId: event.turnId, text: event.text }
          : null;
      setHint(current.current);
    });
    const available =
      status === "idle" && empty(draft) && sub.status === "live";
    const visible = !!hint && available;
    function predict(id: string) {
      if (!empty(singleDraft(client.composers({ agentId })))) return;
      setOffer(undefined);
      void request({ id, agentId }).catch(() => {});
    }
    useEffect(() => {
      if (!offer) return;
      if (
        (draft && !empty(draft)) ||
        sub.status === "closed" ||
        sub.status === "error"
      ) {
        setOffer(undefined);
        return;
      }
      if (!available || offer.manual) return;
      const timer = setTimeout(() => {
        if (canAutoPredict(marker)) predict(offer.id);
      }, 350);
      return () => clearTimeout(timer);
    }, [available, offer, sub.status, !!draft, empty(draft), marker]);
    function insert() {
      if (!hint || current.current !== hint) return false;
      clear();
      return accept(singleDraft(client.composers({ agentId })), hint.text);
    }
    useEffect(() => {
      // A missing composer during navigation is not a draft edit.
      if (hint && draft && !empty(draft)) clear();
    }, [hint, draft]);
    useEffect(() => {
      if (visible && !layout.compact)
        return attach(marker, hint.text, insert, clear, setInline);
    }, [visible, marker, hint, layout.compact]);
    if (available && offer?.manual)
      return (
        <View testID={marker}>
          <ComposerPill
            icon={nextPromptIcon}
            label="Suggest"
            title="Generate a Codex follow-up using one model turn"
            onPress={() => predict(offer.id)}
          />
        </View>
      );
    if (!visible)
      return layout.platform === "web" ? (
        <View testID={marker} style={{ display: "none" }} />
      ) : null;
    return (
      <View testID={marker}>
        {!inline && (
          <ComposerPill
            icon={nextPromptIcon}
            label={hint.text}
            onPress={() => {
              insert();
            }}
          />
        )}
      </View>
    );
  }
  const pill = client.addComposerPillItem({
    id: "next",
    title: "Next Prompt",
    Component: (p) => (
      <Pill key={JSON.stringify([p.host.id, p.agentId])} {...p} />
    ),
  });
  const settings = client.addSettingsScreen({
    id: "providers",
    title: "Next Prompt",
    icon: nextPromptIcon,
    Component: Settings,
  });
  return () => {
    pill();
    settings();
  };
}
