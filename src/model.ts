export type Mode = "iot" | "electrical";
export type Point = { x: number; y: number };
export type Part = Point & {
  id: string;
  kind: string;
  temperature?: number;
  humidity?: number;
  setting?: number;
  angle: number;
  label: string;
  value: string;
  color: string;
};
export type Wire = {
  id: string;
  a: string;
  b: string;
  bends: Point[];
  color: string;
};
export type Circuit = { parts: Part[]; wires: Wire[] };
export type Project = Circuit & { mode: Mode; code: string; libraries: string };
export const blank = (mode: Mode): Project => ({
  mode,
  code: "void setup() {\n  // Initialize hardware\n}\n\nvoid loop() {\n\n}\n",
  libraries: "",
  parts: [],
  wires: [],
});
type Spec = {
  name: string;
  w: number;
  h: number;
  pins: (Point & { name: string })[];
  mode: Mode;
  value: string;
};
export const catalog: Record<string, Spec> = {};
let mode: Mode = "iot";
function device(
  key: string,
  name: string,
  w: number,
  h: number,
  top = "",
  bottom = "",
  value = "",
) {
  const pins: Spec["pins"] = [];
  for (const [row, y] of [
    [top, 0],
    [bottom, h],
  ] as const) {
    if (!row) continue;
    const names = row.split(" ");
    names.forEach((name, i) =>
      pins.push({ name, x: ((i + 0.5) * w) / names.length, y }),
    );
  }
  catalog[key] = { name, w, h, pins, mode, value };
}
device(
  "uno",
  "Arduino Uno R3",
  354,
  236,
  "SCL SDA AREF GND D13 D12 D11 D10 D9 D8 D7 D6 D5 D4 D3 D2 D1 D0",
  "IOREF RST 3V3 5V GND2 GND3 VIN A0 A1 A2 A3 A4 A5",
);
device(
  "esp",
  "ESP32 DevKit V1",
  312,
  158,
  "3V3 GND D15 D2 D4 RX2 TX2 D5 D18 D19 D21 RX0 TX0 D22 D23",
  "VIN GND2 D13 D12 D14 D27 D26 D25 D33 D32 D35 D34 VN VP EN",
);
device("bread", "Breadboard", 462, 250);
for (const [i, row] of Array.from("+-ABCDE FGHIJPN").entries()) {
  if (row === " ") continue;
  for (let n = 1; n <= 30; n++)
    catalog.bread.pins.push({ name: row + n, x: 14.8 * n + 2, y: 20 + i * 15 });
}
device("led", "LED", 58, 87, "", "A K", "5 mm");
device("res", "Resistor", 134, 40, "1 2", "", "220 Ω");
catalog.res.pins = [
  { name: "1", x: 0, y: 20 },
  { name: "2", x: 134, y: 20 },
];
device("button", "Push button", 78, 72, "1 2", "3 4");
device("pot", "Potentiometer", 88, 104, "", "VCC OUT GND", "10 kΩ");
for (const n of [11, 22])
  device("dht" + n, "DHT" + n, 104, 136, "", "VCC DAT NC GND");
device("sonar", "HC-SR04", 202, 94, "", "VCC TRIG ECHO GND");
device("lcd", "LCD 16x2 I2C", 280, 124, "GND VCC SDA SCL", "", "0x27");
device("servo", "Servo motor", 126, 102, "", "GND VCC PWM", "0°");
device("module", "Relay module", 125, 148, "NC COM NO", "IN GND VCC");
mode = "electrical";
device("dc", "24V DC power supply", 148, 142, "", "+24V 0V");
device("ac", "Single-phase AC supply", 132, 122, "", "L N PE");
device("three", "Three-phase AC supply", 165, 122, "", "L1 L2 L3 N PE");
for (let i = 1; i <= 3; i++)
  device(
    "cb" + i,
    "Circuit breaker " + i + "P",
    56 * i,
    145,
    "1 3 5".slice(0, 2 * i - 1),
    "2 4 6".slice(0, 2 * i - 1),
  );
device("no", "Push button NO", 88, 110, "13", "14");
device("nc", "Push button NC", 88, 110, "21", "22");
device("estop", "Emergency stop", 102, 116, "11", "12");
device("select", "Selector switch", 90, 110, "13", "14");
device("lamp", "Pilot lamp", 88, 110, "X1", "X2", "24V");
device("relay", "Electromagnetic relay", 140, 145, "A1 13 21", "A2 14 22");
device(
  "km",
  "Magnetic contactor",
  210,
  180,
  "1L1 3L2 5L3 A1 13 21",
  "2T1 4T2 6T3 A2 14 22",
);
device("aux", "Auxiliary contacts", 92, 122, "13 21", "14 22");
device(
  "ol",
  "Thermal overload relay",
  176,
  132,
  "1L1 3L2 5L3 95 97",
  "2T1 4T2 6T3 96 98",
);
device("timer", "Timer relay", 112, 148, "A1 15", "A2 16 18", "5 s");
device(
  "motor",
  "Three-phase induction motor",
  230,
  164,
  "U1 V1 W1 PE",
  "U2 V2 W2",
);
device("block", "Terminal blocks", 128, 98, "1 2 3 4", "5 6 7 8");
device("rail", "DIN rail", 390, 48);
export function endpoint(p: Part, pin: Point) {
  const { w, h } = catalog[p.kind],
    x = pin.x - w / 2,
    y = pin.y - h / 2;
  const [dx, dy] = [
    [x, y],
    [-y, x],
    [-x, -y],
    [y, -x],
  ][p.angle / 90];
  return { x: p.x + w / 2 + dx, y: p.y + h / 2 + dy };
}
export function terminals(parts: Part[]) {
  const pins = new Map<string, Point>();
  for (const p of parts)
    for (const pin of catalog[p.kind].pins)
      pins.set(p.id + "." + pin.name, endpoint(p, pin));
  return pins;
}
export function validate(data: Project, mode: Mode) {
  const ids = new Set<string>();
  function id(s: string) {
    if (typeof s !== "string" || !/^[-\w]+$/.test(s) || ids.has(s))
      throw Error();
    ids.add(s);
  }
  function point(p: Point) {
    return [p.x, p.y].every((n) => Number.isFinite(n) && Math.abs(n) < 1e6);
  }
  const color = (s: string) =>
    typeof s === "string" && /^#[0-9a-f]{6}$/i.test(s);
  if (
    data.mode !== mode ||
    typeof data.code !== "string" ||
    typeof data.libraries !== "string" ||
    !Array.isArray(data.parts) ||
    !Array.isArray(data.wires)
  )
    throw Error();
  for (const p of data.parts) {
    id(p.id);
    if (
      typeof p.kind !== "string" ||
      catalog[p.kind]?.mode !== mode ||
      !point(p) ||
      ![0, 90, 180, 270].includes(p.angle) ||
      (p.temperature !== undefined &&
        (!Number.isFinite(p.temperature) ||
          p.temperature < (p.kind === "dht11" ? 0 : -40) ||
          p.temperature > (p.kind === "dht11" ? 50 : 80))) ||
      (p.humidity !== undefined &&
        (!Number.isFinite(p.humidity) || p.humidity < 0 || p.humidity > 100)) ||
      (p.setting !== undefined &&
        (!Number.isFinite(p.setting) ||
          p.setting < (p.kind === "sonar" ? 2 : 0) ||
          p.setting > (p.kind === "sonar" ? 400 : 100))) ||
      typeof p.label !== "string" ||
      typeof p.value !== "string" ||
      !color(p.color)
    )
      throw Error();
  }
  const pins = terminals(data.parts);
  for (const w of data.wires) {
    id(w.id);
    if (
      !pins.has(w.a) ||
      !pins.has(w.b) ||
      w.a === w.b ||
      !color(w.color) ||
      !Array.isArray(w.bends) ||
      !w.bends.every(point)
    )
      throw Error();
  }
  return data;
}
