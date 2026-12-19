import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { createAvrGcc } from "@silinx/avr-gcc";
import { gzipSync } from "node:zlib";
const root = "node_modules/@silinx/avr-gcc";
const out = "public/avr";
await mkdir(out, { recursive: true });
await cp(root + "/src", out + "/src", { recursive: true });
await cp(root + "/dist/LICENSES", out + "/LICENSES", { recursive: true });
await cp("node_modules/avr8js/LICENSE", out + "/LICENSES/avr8js.txt");
await cp("compiler.mjs", out + "/compiler.mjs");
// One compressed download instead of a request per header. Only C++ input.
// Compile the bundled libraries once. The linker only extracts referenced objects.
const read = (p) => readFile(root + "/dist/" + p);
const gcc = await createAvrGcc({ read });
const headers = {},
  objects = {};
headers["avr/ServoTimers.h"] = await readFile("vendor/Servo/avr/ServoTimers.h");
for (const name of [
  "LiquidCrystal_I2C.h",
  "Ultrasonic.h",
  "MaxModifyEsp.h",
  "ESP32Servo.h",
])
  headers[name] = await readFile("devices/" + name);
for (const [dir, license, names] of [
  ["Servo", "LICENSE.txt", ["Servo"]],
  ["Adafruit_Sensor", "LICENSE.txt", ["Adafruit_Sensor"]],
  ["DHT-sensor-library", "license.txt", ["DHT", "DHT_U"]],
]) {
  await cp("vendor/" + dir + "/" + license, out + "/LICENSES/" + dir + ".txt");
  for (const name of names) {
    const path = "vendor/" + dir + "/" + name;
    headers[name + ".h"] = await readFile(path + ".h");
    const result = await gcc.compile(
      name + ".cpp",
      name + ".o",
      { ...headers, [name + ".cpp"]: await readFile(path + ".cpp") },
      { extra: ["-I", "/w"] },
    );
    if (!result.ok) throw Error(result.log);
    objects[name + ".o"] = result.work[name + ".o"];
  }
}
const archive = "arduino/lib/core.a";
const ar = await gcc.run("ar", ["rcs", "core.a", ...Object.keys(objects)], {
  "core.a": await read(archive),
  ...objects,
});
if (ar.code !== 0) throw Error(ar.log);
const manifest = JSON.parse(await read("manifest.json"));
const changed = { [archive]: ar.work["core.a"] };
for (const [name, bytes] of Object.entries(headers)) {
  const path = "arduino/core/" + name;
  changed[path] = bytes;
  manifest.files.push(path);
}
const files = [
  "manifest.json",
  ...manifest.files.filter(
    (p) => !p.startsWith("tools/ar.") && !p.startsWith("tools/cc1."),
  ),
];
changed["manifest.json"] = Buffer.from(JSON.stringify(manifest));
const buffers = await Promise.all(files.map((p) => changed[p] ?? read(p)));
const index = Buffer.from(
  JSON.stringify(files.map((p, i) => [p, buffers[i].length])) + "\n",
);
const packed = gzipSync(Buffer.concat([index, ...buffers]));
await writeFile(out + "/boards-v1.bin", packed);
console.log("AVR toolchain bytes:", packed.length);
