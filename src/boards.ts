import type { Circuit } from "./model";
export type Readout = { angle?: number; rows?: string[]; lit?: boolean };
export type Displays = Record<string, Readout>;
// The ESP32 mode compiles Arduino calls against virtual channels. Assign channels
// from connected GPIO numbers only, never by inspecting the sketch.
export function prepare(circuit: Circuit) {
  const boards = circuit.parts.filter(
    (p) => p.kind === "uno" || p.kind === "esp",
  );
  if (boards.length !== 1)
    throw Error("Use exactly one Uno or ESP32 per circuit.");
  const board = boards[0],
    esp = board.kind === "esp";
  const prefix = board.id + ".";
  const endpoints = circuit.wires.flatMap((w) => [w.a, w.b]);
  const alias: Record<string, number> = {
    VP: 36,
    VN: 39,
    RX0: 3,
    TX0: 1,
    RX2: 16,
    TX2: 17,
  };
  function gpio(s: string) {
    return s.startsWith("D") ? Number(s.slice(1)) : alias[s];
  }
  const used = [
    ...new Set(
      endpoints
        .filter((s) => s.startsWith(prefix))
        .map((s) => gpio(s.slice(prefix.length)))
        .filter(Number.isInteger),
    ),
  ];
  const mapping: number[] = Array(40).fill(255);
  const occupied = new Set<number>();
  function assign(pin: number, slot: number) {
    mapping[pin] = slot;
    occupied.add(slot);
  }
  if (esp) {
    const analog = [32, 33, 34, 35, 36, 39];
    for (const pin of used.filter((n) => analog.includes(n)))
      assign(pin, 14 + analog.indexOf(pin));
    const order = [
      3, 5, 6, 9, 10, 11, 2, 4, 7, 8, 12, 13, 0, 1, 14, 15, 16, 17, 18, 19,
    ];
    // Prefer PWM channels for user signals, leaving I2C on the standard AVR slots when free.
    if (used.includes(21) && !occupied.has(18)) assign(21, 18);
    if (used.includes(22) && !occupied.has(19)) assign(22, 19);
    for (const pin of used)
      if (mapping[pin] === 255) {
        const slot = order.find((n) => !occupied.has(n));
        if (slot === undefined)
          throw Error(
            "ESP32 compatibility mode supports up to 20 wired GPIOs.",
          );
        assign(pin, slot);
      }
  }
  function adapt(id: string) {
    if (!id.startsWith(prefix)) return id;
    const pin = id.slice(prefix.length);
    if (!esp)
      return pin.startsWith("A") && pin !== "AREF"
        ? prefix + "D" + (14 + Number(pin.slice(1)))
        : id;
    if (pin === "3V3" || pin === "VIN") return prefix + "5V";
    const number = gpio(pin);
    return Number.isInteger(number) ? prefix + "D" + mapping[number] : id;
  }
  const wires = circuit.wires.map((w) => ({
    ...w,
    a: adapt(w.a),
    b: adapt(w.b),
  }));
  for (const [pin, n] of [
    ["SDA", esp ? mapping[21] : 18],
    ["SCL", esp ? mapping[22] : 19],
  ] as const) {
    if (n !== 255)
      wires.push({
        id: pin,
        a: prefix + pin,
        b: prefix + "D" + n,
        bends: [],
        color: "#000000",
      });
  }
  return {
    mapping: esp ? mapping : undefined,
    circuit: { parts: circuit.parts, wires },
  };
}
