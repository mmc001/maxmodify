// Standalone compiler worker. Sketch text is a file in GCC's in-memory filesystem.
import { createAvrGcc } from "./src/index.js";
self.onmessage = async ({ data }) => {
  try {
    const response = await fetch(
      new URL("./uno-0.1.0-dht.bin", import.meta.url),
    );
    if (!response.ok)
      throw Error("Compiler download failed: " + response.status);
    const bytes = new Uint8Array(
      await new Response(
        response.body.pipeThrough(new DecompressionStream("gzip")),
      ).arrayBuffer(),
    );
    let offset = bytes.indexOf(10) + 1;
    const files = new Map();
    for (const [name, length] of JSON.parse(
      new TextDecoder().decode(bytes.subarray(0, offset)),
    )) {
      files.set(name, bytes.subarray(offset, offset + length));
      offset += length;
    }
    const gcc = await createAvrGcc({ read: (name) => files.get(name) });
    const { hex, ok, log } = await gcc.buildSketch({
      files: { "sketch.ino": data },
    });
    self.postMessage(ok ? { hex } : { error: log || "AVR compilation failed" });
  } catch (e) {
    self.postMessage({ error: String(e) });
  }
};
