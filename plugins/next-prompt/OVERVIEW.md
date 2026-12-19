# Next Prompt

Get one suggested follow-up in the empty composer after a turn. Press **Tab** to put the suggestion in your draft, edit it and send it yourself. **Escape** dismisses it. Typing takes precedence. Compact layouts offer a button instead.

## What makes it different

- **Claude supplies its own suggestion.** The plugin enables Claude Code’s built-in prediction in the current session. It does not launch a second Claude conversation or assemble a prompt from chat history.
- **Codex can reuse the current thread.** Enable the experimental option to generate one suggestion in a temporary fork. The prediction stays out of the parent conversation. It uses an extra model turn and inherits context and tools.
- **Other providers can reuse a written next step.** An optional local mode extracts explicit follow-ups labeled “Next step” or “Suggested prompt” from the last assistant reply. It makes no extra model request.
- **Each agent keeps its own draft.** Switch tabs and return to the same suggestion, even if it arrived while you were away. The host keeps one hint per open agent in memory until you accept it, dismiss it, edit the draft or start a new turn. The plugin checks the current draft again at acceptance and never sends the suggestion to the main conversation.

## Control Codex usage

Choose automatic predictions for visible tabs with empty drafts, ask with **Suggest**, or predict after every successful turn. The default uses the same model with low reasoning. Pick a separate model or change reasoning for the fork without touching the parent conversation. In **Codex usage**, compare prediction tokens with conversation tokens, with and without cached input. Reset **Trip** to measure a new period. **Total** keeps the host’s aggregate counts across reloads. Token percentages do not measure quota or cost. Usage may still count when no suggestion appears.

## Requirements and limits

Use a macOS or Linux daemon with Paseo 0.21.5 or later and a configured provider. Claude is enabled by default. Codex and local extraction are off by default. Codex suggestions can arrive several seconds later because the prediction starts after the main turn. Change the host settings under Plugins → Next Prompt and reopen provider sessions for changes to take effect. Providers can skip predictions. Inline display depends on the desktop or web editor structure. When the plugin cannot identify a single supported field it offers a button.

## Data and access

For Claude and Codex this trusted plugin uses a launch wrapper. Other providers use only a local read of the completed turn when enabled. It sees provider input and output, including potentially sensitive messages, tool data and initialization options. It writes a temporary relay script and uses a private Unix socket for suggestion events. It stores only aggregate Codex token and turn counts and period start times in the host’s plugin data directory. It does not save transcripts or use a separate prediction service. The CLI communicates with the configured provider using your existing account. Provider processing, retention and usage limits still apply. The plugin does not enforce a tool-free Codex fork. Leave Codex disabled for sensitive sessions.
