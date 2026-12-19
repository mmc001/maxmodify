// Standalone compiler worker. Sketch text is a file in GCC's in-memory filesystem.
import { createAvrGcc } from "./src/index.js";
self.onmessage = async ({ data }) => {
  try {
    const response = await fetch(new URL("./boards-v1.bin", import.meta.url));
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
      files: data.mapping
        ? {
            "sketch.ino":
              '#include <MaxModifyEsp.h>\n#line 1 "sketch.ino"\n' + data.code,
            "pinmap.h":
              "static const uint8_t mmPins[40]={" +
              data.mapping.join(",") +
              "};",
          }
        : { "sketch.ino": data.code },
    });
    self.postMessage(ok ? { hex } : { error: log || "AVR compilation failed" });
  } catch (e) {
    self.postMessage({ error: String(e) });
  }
};
