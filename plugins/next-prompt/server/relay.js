// Serialized into a standalone CommonJS file by the daemon-side entry.
// Keep all dependencies inside this function. Never log the wire stream.
export function relay(createAdapter) {
  const { spawn } = require("node:child_process");
  const { connect } = require("node:net");
  const { basename } = require("node:path");
  const { randomUUID } = require("node:crypto");
  const { createInterface } = require("node:readline");
  const [socket, key, command, ...args] = process.argv.slice(2);
  let epoch = 0;
  const adapter = createAdapter({
    randomUUID,
    write: (frame) => send(child.stdin, JSON.stringify(frame), incoming),
    start() {
      epoch++;
      notify("start");
      return epoch;
    },
    publish,
    recordUsage: (sample) => notify("usage", "", sample),
    requestOptions(resume) {
      // The daemon answers once for this turn. A disconnect never authorizes a fork.
      const channel = connect(socket);
      channel.setTimeout(93000, () => channel.destroy());
      let data = "";
      channel
        .setEncoding("utf8")
        .on("error", () => channel.destroy())
        .on("connect", () =>
          channel.end(JSON.stringify({ key, epoch, kind: "ready", text: "" }))
        )
        .on("data", (chunk) => {
          data += chunk;
          if (data.length > 1024) channel.destroy();
        })
        .on("end", () => {
          let options;
          try {
            options = JSON.parse(data);
          } catch {
            return;
          }
          if (options) resume(options);
        });
    },
    trace: (stage) => notify("trace", stage),
  });
  const match = adapter.matches(basename(command), args);
  // Electron hosts need ELECTRON_RUN_AS_NODE only to start this interpreter.
  if (process.versions.electron && command !== process.execPath)
    delete process.env.ELECTRON_RUN_AS_NODE;
  const child = spawn(command, args, {
    stdio: match ? ["pipe", "pipe", "inherit"] : "inherit",
  });
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"])
    process.on(signal, () => child.kill(signal));
  child.on("error", () => process.exit(127));
  child.on("close", (code) => process.exit(code ?? 1));
  if (!match) return;
  const incoming = createInterface({
    input: process.stdin,
    crlfDelay: Infinity,
  });
  const outgoing = createInterface({
    input: child.stdout,
    crlfDelay: Infinity,
  });
  function send(stream, line, source) {
    if (stream.destroyed || stream.writableEnded) return;
    if (!stream.write(line + "\n")) {
      source.pause();
      stream.once("drain", () => source.resume());
    }
  }
  child.stdin.on("error", () => {});
  process.stdout.on("error", () => child.kill());
  incoming.on("close", () => child.stdin.end());
  function notify(kind, text = "", sample) {
    const frame = JSON.stringify({ key, kind, epoch, text, sample });
    const c = connect(socket);
    c.on("error", () => c.destroy());
    c.setTimeout(1500, () => c.destroy());
    c.on("connect", () => c.end(frame));
  }
  function publish(value) {
    if (!epoch) return;
    if (typeof value !== "string") return;
    const text = value.trim().replace(/\s+/gu, " ");
    if (text && text.length <= 400 && !/[\x00-\x1f\x7f]/.test(text))
      notify("hint", text);
  }
  // Undefined forwards the original line. A replacement object rewrites one
  // frame. False consumes private provider traffic without forwarding it.
  function route(source, destination, transform) {
    source.on("line", (line) => {
      let changed;
      try {
        const frame = JSON.parse(line);
        if (frame && typeof frame === "object") changed = transform(frame);
      } catch {
        /* Non-protocol output must pass through unchanged. */
      }
      if (changed !== false)
        send(
          destination,
          changed === undefined ? line : JSON.stringify(changed),
          source
        );
    });
  }
  route(incoming, child.stdin, adapter.input);
  route(outgoing, process.stdout, adapter.output);
}
