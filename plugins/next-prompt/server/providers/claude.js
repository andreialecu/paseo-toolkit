export function claude({ start, publish }) {
  let session = null;
  let disabled = false;
  return {
    matches: (name, args) => name === "claude" && args.includes("stream-json"),
    input(frame) {
      if (frame.type === "user" && !frame.parent_tool_use_id) {
        session = null;
        start();
      }
      if (
        frame.type === "control_request" &&
        frame.request?.subtype === "initialize"
      ) {
        disabled = frame.request.promptSuggestions === false;
        if (frame.request.promptSuggestions !== undefined) return;
        return {
          ...frame,
          request: { ...frame.request, promptSuggestions: true },
        };
      }
    },
    output(frame) {
      if (frame.type === "result")
        session =
          frame.subtype === "success" && !frame.is_error
            ? frame.session_id
            : null;
      if (frame.type !== "prompt_suggestion") return;
      if (disabled) return;
      if (session && session === frame.session_id) publish(frame.suggestion);
      session = null;
      return false;
    },
  };
}
