import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
const root = "node_modules/@silinx/avr-gcc";
const out = "public/avr";
await mkdir(out, { recursive: true });
await cp(root + "/src", out + "/src", { recursive: true });
await cp(root + "/dist/LICENSES", out + "/LICENSES", { recursive: true });
await cp("node_modules/avr8js/LICENSE", out + "/LICENSES/avr8js.txt");
await cp("compiler.mjs", out + "/compiler.mjs");
// One compressed download instead of a request per header. Only C++ input.
const manifest = await readFile(root + "/dist/manifest.json");
const files = [
  "manifest.json",
  ...JSON.parse(manifest).files.filter(
    (p) => !p.startsWith("tools/ar.") && !p.startsWith("tools/cc1."),
  ),
];
const buffers = await Promise.all(
  files.map((p) => readFile(root + "/dist/" + p)),
);
const index = Buffer.from(
  JSON.stringify(files.map((p, i) => [p, buffers[i].length])) + "\n",
);
const packed = gzipSync(Buffer.concat([index, ...buffers]));
await writeFile(out + "/uno-0.1.0.bin", packed);
console.log("AVR toolchain bytes:", packed.length);
