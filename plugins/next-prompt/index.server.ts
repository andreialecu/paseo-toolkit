import { usage, resetTrip } from "./shared/usage";
import { generate } from "./shared/codex";
import type { PluginServerContext } from "@getpaseo/plugin/server";
import { dismissHint, hints, preferences } from "./shared/contract";
import { strategy } from "./server/providers";
import { explicitFollowUp } from "./server/providers/local";
import { createSuggestions } from "./server/suggestions";

export default function contribute(server: PluginServerContext) {
  const settings = server.registerSettings(preferences);
  const suggestions = createSuggestions();
  server.handle(dismissHint, ({ agentId, turnId }) =>
    suggestions.dismiss(agentId, turnId)
  );
  server.handle(resetTrip, ({ since }) => suggestions.meter.reset(since));
  server.handle(usage, (_input, { push }) =>
    suggestions.meter.listen((values) => {
      void push(values).catch(() => {});
    })
  );
  server.handle(generate, ({ agentId, id }) =>
    suggestions.generate(agentId, id)
  );
  server.handle(hints, ({ agentId }, { push }) =>
    suggestions.listen(agentId, (text, turnId, offer) => {
      void push({ agentId, text, turnId, offer }).catch(() => {});
    })
  );
  server.addHook("agent.open.before", async ({ request }) => {
    if (request.purpose !== "interactive" || request.background) return;
    const { agentId, provider, labels } = request;
    suggestions.forget(agentId);
    const source = strategy(provider);
    if (source !== "local" && (request.wrap || process.platform === "win32"))
      return;
    const override = labels?.["next-prompt"];
    if (override === "off") return;
    const config = await settings.read().catch(() => null);
    if (
      config?.status !== "ready" ||
      (!config.values[source] && override !== "on")
    )
      return;
    const wrap = await suggestions
      .open(
        agentId,
        source,
        labels?.["next-prompt-debug"] === "true",
        config.values.prediction
      )
      .catch(() => undefined);
    if (wrap) return { ...request, wrap };
  });
  server.addHook("agent.turn.before", async ({ agent, turnId }) =>
    suggestions.begin(agent.id, turnId)
  );
  server.addHook(
    "agent.turn.after",
    async ({ agent, turnId, outcome }, ctx) => {
      if (!turnId || agent.background) return;
      await suggestions.finish(
        agent.id,
        turnId,
        outcome.kind === "completed",
        async () => {
          const page = await ctx.paseo.agents.ref(agent.id).timeline.refetch({
            direction: "tail",
            limit: 1,
            wholeTurns: true,
          });
          return explicitFollowUp(page.entries, turnId);
        }
      );
    }
  );
  server.addHook("agent.close.after", async ({ agent }) =>
    suggestions.forget(agent.id)
  );
  server.addHook("agent.archive.after", async ({ agent }) =>
    suggestions.forget(agent.id)
  );
  return suggestions.dispose;
}
