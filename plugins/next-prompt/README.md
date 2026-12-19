# Next Prompt

A local preview of editable follow-ups for Paseo. When Claude suggests “Now add fahrenheitToCelsius in one line”, press **Tab** to make it an editable draft. **Escape** hides the suggestion. No action in this plugin sends the draft.

| Claude · light | Codex · dark |
| --- | --- |
| ![Claude suggestion in a light editor](assets/preview-light.png) | ![Codex suggestion in a dark editor](assets/preview-dark.png) |

These synthetic examples use the plugin’s web keyboard handling in a standalone preview.

## Why this approach

Claude Code already predicts a follow-up for some turns. Next Prompt requests that native event on the open session. It never scrapes the timeline to construct a second Claude request. For Codex, an optional temporary fork inherits the loaded conversation and generates a prediction in a separate turn. The original conversation stays unchanged by the prediction.

| Provider | Default | Verified locally |
| --- | --- | --- |
| Claude Code | On | CLI 2.1.340 with Agent SDK 0.3.326 returned a prediction after the second synthetic turn. First turns, plan mode and some usage states can suppress it. |
| Codex | Off | CLI 0.178.0 produced a follow-up with an ephemeral prediction fork. The direct prediction RPC returned “not implemented yet”. A persisted parent thread is required. |
| Other providers | Off | Local extraction of explicit follow-ups labeled “Next step” or “Suggested prompt”. Tested with synthetic timeline fixtures only. |

Both Claude and Codex were verified in Paseo Desktop 0.21.5 on macOS with the plugin installed from this checkout. Codex took about 3.3 seconds from fork request to suggestion publication in one test. Latency varies by model and load. Automated editor tests use Chrome fixtures.

## Codex controls

Codex starts disabled. In **Settings → Plugins → Next Prompt**, enable it and choose when to spend a model turn. Reopen provider sessions for setting changes to apply.

| Generate | Behavior |
| --- | --- |
| Visible tab with empty draft (default) | Waits for the agent’s composer to mount and stay empty for 350 ms. Skips the request if you start typing during the wait. On web, the document must be visible and the editor must have a layout box. Multiple panes may be visible. |
| On demand | Press **Suggest** within 90 seconds to request one prediction. Then press Tab to insert the result. |
| Every successful turn | Starts a prediction even for a closed tab or an existing draft. Draft checks still apply to insertion. |

The prediction uses the conversation model and low reasoning by default. Choose GPT-6.1 Terra or GPT-6 Luna for the fork only, subject to CLI availability. Reasoning can also be medium or inherited. Switching models can reduce cache reuse. A prediction may consume quota even when it returns no suggestion. A new turn or a 30-second timeout requests cancellation when the prediction turn ID is known. Usage can still accrue.

### Codex usage

In Settings → Next Prompt → Codex usage, **Trip** starts at the last confirmed reset and **Total** keeps running across resets and reloads. Both cover Codex sessions opened with this plugin enabled on this host. Reopen sessions after updating. A reset excludes predictions for turns started before the reset from Trip, even if they finish later.

Extra tokens = 100 × prediction tokens / conversation tokens. Each side includes input and output, counting cached input once. A second percentage excludes cached input from both sides. A dash means no denominator is available. These percentages measure token volume only. They cannot tell you how much subscription quota or money you spent. Interrupted turns and missing CLI usage reports can leave gaps.

The meter saves aggregate counts and period start times in `$PASEO_HOME/plugin-data/next-prompt/usage-v1.json` (default home `~/.paseo`). It stores no prompts or identifiers and does not backfill older sessions. If saving fails, the meter continues in memory and shows a warning.

## Other providers

Enable **Other providers** for a provider such as Gemini already configured in Paseo. The plugin reads the completed turn locally and looks for a single explicit line such as “Next step: Add a regression test” or “Suggested prompt: Check the result”. It skips fenced code, ordinary replies and mismatched turns. This mode adds no instructions, wrapper or extra model request. It cannot predict an unstated next step. Gemini CLI was unavailable for a live test.

## Per-agent options

Use the Paseo label `next-prompt=on` or `next-prompt=off` when creating an agent to override its host setting. Enabling Codex this way consumes quota for that agent. The optional label `next-prompt-debug=true` logs only provider and lifecycle stages. The host keeps the latest generated hint in memory for each open agent, including when its tab is hidden. Returning to the tab reuses the hint without another model call. The 90-second limit applies only to pending requests for Codex generation.

## Provider architecture

- The entry registers Paseo hooks and routes each interactive session using `server/providers/index.ts`.
- Protocol adapters expose `matches`, `input` and `output`. Keep each factory self-contained, since the bridge writes it into a standalone Node relay. Return undefined for passthrough, false for a private frame or an object for a replacement. The relay owns process I/O, signals and IPC.
- The suggestion store owns session and turn identity, expiry and subscription delivery. The local extractor uses completed timeline entries directly.
- Add a dedicated adapter to the registry and include its settings in `shared/contract.ts`. Test successful, missing, canceled and delayed events with synthetic fixtures before enabling real sessions.

## Local testing

Use Node.js 24 and Google Chrome. From this plugin directory run

```sh
npm ci --ignore-scripts
npm run typecheck
npm test
npm run test:browser
node test/preview.mjs /tmp/next-prompt.html
```

Open the HTML file locally to try the keyboard behavior. The preview uses synthetic examples, the plugin’s web bridge and a simulated draft. The test suite uses local subprocesses, a Unix socket and Chrome. It requires no API credentials or running daemon.

## Host configuration

Requires Paseo 0.21.5+ on macOS or Linux and a supported CLI signed in on the daemon host. After a trusted local installation, open Settings → Plugins → Next Prompt. Settings are shared across this host and apply when the provider process opens. Close and reopen existing provider sessions after changing an option. A tab switch alone may leave the old process running.

Codex is experimental. Each prediction uses an extra model turn. The “Every successful turn” option also runs in the background. This can consume quota. The fork inherits tools and context. It requests a read-only sandbox and instructs the model to avoid tools, but those instructions cannot guarantee that no tools run. Leave it disabled where that would be unacceptable.

### If suggestions stop after a reload

Reloading the plugin replaces its private socket. A provider process started earlier can keep chatting on its old relay without delivering suggestions. Wait until the affected agent is idle and run `paseo agent reload <id>` to restart just its provider process. This does not replay the previous suggestion. Claude may skip predictions even when connected. Keep one composer open for the agent so the plugin can identify the destination unambiguously.

## How it works

The server registers the public agent-open hook. For supported interactive sessions it places a local Node relay in front of the CLI. The relay forwards the normal protocol, enables Claude suggestions at initialization or requests Codex predictions, and sends short suggestions over a private Unix socket. The plugin associates the launch with the agent and gates display on a successful Paseo turn. No separate API key or third-party prediction endpoint is required.

The client subscribes per visible agent. It uses the placeholder of a recognized empty editor. Only plain Tab and Escape are handled. Composition, modified shortcuts, key repeats and competing menus take priority. Acceptance, dismissal, editing, a new turn or closing the provider session clears the hint. The client calls the public insertText API after reading the draft again. This SDK exposes only attachments belonging to the plugin and has no atomic draft lock. Check the draft before sending.

## Compatibility and privacy

- The relay can see the full provider stream in memory. It does not log the stream or persist predictions. It runs from a private temporary directory on the daemon host. Provider data handling and billing still apply.
- The wrapper also surrounds other commands launched in the session. Unrecognized commands run with inherited streams. Sessions with an earlier launch wrapper, background helpers and history-only opens are skipped. A later plugin requiring a different wrapper can conflict.
- Provider wire formats, experimental Codex behavior and desktop DOM attributes may change. Custom executable names and nonstandard launch arguments may bypass prediction. Claude suggestions carry a session ID but no unique source turn ID. Very late events can be ambiguous.
- A supported mobile or compact client can use the suggestion button. Native mobile layouts and Linux hosts have not been tested on devices.
