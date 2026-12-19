import { PinState } from "avr8js";
import type { Circuit } from "./model";

export function unoNet(
  { parts, wires }: Circuit,
  pressed: string[],
  energized: string[] = [],
) {
  const boards = parts.filter((p) => p.kind === "uno" || p.kind === "esp");
  if (boards.length !== 1) throw Error("Use one Uno or ESP32 per circuit.");
  const prefix = boards[0].id + ".";
  const pins = Array.from({ length: 20 }, (_, i) => prefix + "D" + i);
  const ground = prefix + "GND";
  const supply = prefix + "5V";
  const parent = new Map<string, string>();
  function root(id: string) {
    let x = id;
    while (parent.has(x)) x = parent.get(x)!;
    if (x !== id) parent.set(id, x);
    return x;
  }
  function join(a: string, b: string) {
    const x = root(a),
      y = root(b);
    if (x !== y) parent.set(x, y);
  }
  for (const w of wires) join(w.a, w.b);
  join(ground, ground + "2");
  join(ground, ground + "3");
  const warnings = new Set<string>();
  const resistors: [string, string, number][] = [];
  const leds = parts.filter((p) => p.kind === "led");
  for (const p of parts) {
    const k = p.id + ".";
    if (p.kind === "button") {
      join(k + "1", k + "3");
      join(k + "2", k + "4");
      if (pressed.includes(p.id)) join(k + "1", k + "2");
    }
    if (p.kind === "bread") {
      for (let i = 1; i <= 30; i++) {
        for (const bank of ["ABCDE", "FGHIJ"])
          for (const row of bank) join(k + bank[0] + i, k + row + i);
        for (const rail of "+-PN") join(k + rail + i, k + rail + "1");
      }
    }
    if (p.kind === "res") {
      const match = /^(\d*\.?\d+)\s*([kKMm]?)\s*(?:Ω|ohms?|R)?$/i.exec(
        p.value.trim(),
      );
      if (!match) {
        warnings.add(p.id + ": invalid resistance");
        continue;
      }
      const ohms =
        Number(match[1]) *
        ({ k: 1000, m: 1000000 }[match[2].toLowerCase()] ?? 1);
      if (!ohms) join(k + "1", k + "2");
      else resistors.push([k + "1", k + "2", ohms]);
    }
    if (p.kind === "module")
      join(k + "COM", k + (energized.includes(p.id) ? "NO" : "NC"));
  }
  const powered = (id: string) =>
    root(id + ".GND") === root(ground) && root(id + ".VCC") === root(supply);
  function channel(id: string) {
    return pins.findIndex((p) => root(p) === root(id));
  }
  const screens: { address: number; id: string }[] = [];
  const pulsed: { id: string; pin: number; echo?: number; distance: number }[] =
    [];
  const pots: { pin: number; percent: number }[] = [];
  const relays: { id: string; pin: number; activeLow: boolean }[] = [];
  for (const { id, kind, value, setting } of parts) {
    if (!["lcd", "servo", "sonar", "pot", "module"].includes(kind)) continue;
    if (!powered(id)) {
      warnings.add(id + ": check VCC and GND");
      continue;
    }
    if (kind === "lcd") {
      const address = Number(value);
      if (
        root(id + ".SDA") !== root(prefix + "SDA") ||
        root(id + ".SCL") !== root(prefix + "SCL")
      )
        warnings.add(id + ": check SDA and SCL");
      else if (!Number.isInteger(address) || address <= 0 || address > 127)
        warnings.add(id + ": invalid I2C address");
      else screens.push({ id, address });
    } else if (kind === "pot") {
      const pin = channel(id + ".OUT");
      if (pin < 14) warnings.add(id + ": wire OUT to an analog pin");
      else pots.push({ pin, percent: setting ?? 50 });
    } else if (kind === "module") {
      const pin = channel(id + ".IN");
      if (pin < 0) warnings.add(id + ": connect IN to GPIO");
      else relays.push({ id, pin, activeLow: value.toLowerCase() === "low" });
    } else {
      const pin = channel(id + (kind === "servo" ? ".PWM" : ".TRIG"));
      const echo = kind === "sonar" ? channel(id + ".ECHO") : undefined;
      if (pin < 0 || echo === -1 || pin === echo)
        warnings.add(id + ": check signal wiring");
      else pulsed.push({ id, pin, echo, distance: setting ?? 100 });
    }
  }
  // Collapse ideal wiring first, then find series paths to voltage sources.
  const sensors = parts.filter((p) => p.kind === "dht11" || p.kind === "dht22");
  const devices = sensors.flatMap((part) => {
    const line = root(part.id + ".DAT");
    const pin = pins.findIndex((p) => root(p) === line);
    if (
      root(part.id + ".VCC") !== root(supply) ||
      root(part.id + ".GND") !== root(ground)
    ) {
      warnings.add(part.id + ": check VCC and board ground");
      return [];
    }
    if (
      pin < 0 ||
      line === root(supply) ||
      line === root(ground) ||
      sensors.some(
        (other) => other !== part && root(other.id + ".DAT") === line,
      )
    ) {
      warnings.add(part.id + ": connect DAT to a dedicated digital pin");
      return [];
    }
    return [{ part, pin }];
  });
  const sources = [ground, supply, ...pins];
  const nets = [
    ...new Set(
      [
        ...sources,
        ...resistors.flatMap(([a, b]) => [a, b]),
        ...leds.flatMap((p) => [p.id + ".A", p.id + ".K"]),
      ].map(root),
    ),
  ];
  const edges = resistors.map(([a, b, r]) => [
    nets.indexOf(root(a)),
    nets.indexOf(root(b)),
    r,
  ]);
  const distance = sources.map((s) => {
    const d = nets.map((n) => (n === root(s) ? 0 : Infinity));
    for (let i = 0; i < edges.length; i++) {
      let changed = false;
      for (const [a, b, r] of edges) {
        if (d[a] + r < d[b]) {
          d[b] = d[a] + r;
          changed = true;
        }
        if (d[b] + r < d[a]) {
          d[a] = d[b] + r;
          changed = true;
        }
      }
      if (!changed) break;
    }
    return d;
  });
  function paths(id: string) {
    const n = nets.indexOf(root(id));
    return distance.map((d) => d[n]);
  }
  const inputs = pins.map(paths);
  const switched = new Set(
    parts
      .filter((p) => p.kind === "module" || p.kind === "button")
      .flatMap((p) =>
        (p.kind === "module" ? ["COM", "NO", "NC"] : ["1", "2", "3", "4"]).map(
          (pin) => root(p.id + "." + pin),
        ),
      ),
  );
  for (let i = 0; i < resistors.length; i++)
    for (const [a, b] of resistors) {
      if (switched.has(root(a))) switched.add(root(b));
      if (switched.has(root(b))) switched.add(root(a));
    }
  const lights = leds.map(({ id }) => {
    const a = paths(id + ".A"),
      k = paths(id + ".K");
    if (
      (!a.some(Number.isFinite) && !switched.has(root(id + ".A"))) ||
      (!k.some(Number.isFinite) && !switched.has(root(id + ".K")))
    )
      warnings.add(id + ": disconnected wiring (check GPIO and ground)");
    if (root(id + ".A") === root(id + ".K"))
      warnings.add(id + ": shorted LED terminals");
    if (a[0] < Infinity && k[0] === Infinity && k.some(Number.isFinite))
      warnings.add(id + ": reversed LED polarity");
    return { id, a, k };
  });
  for (const p of parts.filter((p) => p.kind === "res")) {
    if (
      ["1", "2"].some(
        (pin) => !wires.some((w) => [w.a, w.b].includes(p.id + "." + pin)),
      )
    )
      warnings.add(p.id + ": disconnected resistor terminal");
  }
  const direct = sources.map(root);
  return (gpio: PinState[]) => {
    const closed = relays
      .filter(
        (r) => gpio[r.pin] === (r.activeLow ? PinState.Low : PinState.High),
      )
      .map((r) => r.id);
    const drives = [PinState.Low, PinState.High, ...gpio];
    const high: number[] = [],
      low: number[] = [],
      pullup: number[] = [];
    drives.forEach((s, i) => {
      if (s === PinState.High) high.push(i);
      if (s === PinState.Low) low.push(i);
      if (s === PinState.InputPullUp) pullup.push(i);
    });
    for (const h of high)
      for (const l of low)
        if (direct[h] === direct[l])
          throw Error("Short circuit: " + sources[h] + " to " + sources[l]);
    const closest = (path: number[], indices: number[]) =>
      indices.reduce((r, i) => Math.min(r, path[i]), Infinity);
    const levels = inputs.map((path) => {
      const h = closest(path, high),
        l = closest(path, low);
      return Math.min(h, closest(path, pullup) + 30000) < l;
    });
    const brightness: Record<string, number> = {};
    for (const { id, a, k } of lights) {
      const r = closest(a, high) + closest(k, low);
      if (closest(k, high) + closest(a, low) < Infinity)
        warnings.add(id + ": reversed LED polarity");
      if (r === 0) warnings.add(id + ": missing current-limiting resistor");
      // A 5V output and nominal 2V LED drop, normalized to a 220 ohm branch.
      if (
        r > 0 &&
        r < Infinity &&
        closest(a, low) > closest(a, high) &&
        closest(k, high) > closest(k, low)
      )
        brightness[id] = Math.min(1, 220 / r);
    }
    const analog: number[] = levels.slice(14).map((v) => (v ? 5 : 0));
    for (const pot of pots) {
      analog[pot.pin - 14] = pot.percent / 20;
      levels[pot.pin] = pot.percent >= 50;
    }
    for (const id of closed) brightness[id] = 1;
    return {
      analog,
      closed,
      pulsed,
      screens,
      brightness,
      levels,
      devices,
      warnings: [...warnings],
    };
  };
}
