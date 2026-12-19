import type { Circuit } from "./model";
export type State = { on: string[]; error: string };
export const off: State = { on: [], error: "" };
export function solve(
  { parts, wires }: Circuit,
  pressed: string[],
  previous: string[],
): State {
  let on = new Set(previous);
  const sources = parts.filter((p) => p.kind === "dc");
  for (let pass = 0; pass <= parts.length + 1; pass++) {
    const links = new Map<string, string>();
    function root(a: string) {
      while (links.has(a)) a = links.get(a)!;
      return a;
    }
    function connect(a: string, b: string) {
      const x = root(a),
        y = root(b);
      if (x !== y) links.set(x, y);
    }
    for (const w of wires) connect(w.a, w.b);
    for (const { id, kind: k, value } of parts) {
      const closed = pressed.includes(id);
      const link = (a: string, b: string) =>
        connect(id + "." + a, id + "." + b);
      if ((k === "no" || k === "select") && closed) link("13", "14");
      if (k === "nc" && !closed) link("21", "22");
      if (k === "estop" && !closed) link("11", "12");
      if (k === "block")
        for (let n = 1; n <= 4; n++) link(String(n), String(n + 4));
      if (k.startsWith("cb") && closed)
        for (let i = 0; i < Number(k[2]); i++)
          link(String(2 * i + 1), String(2 * i + 2));
      const active = on.has(k === "aux" ? value : id);
      if (["km", "relay", "aux"].includes(k))
        link(active ? "13" : "21", active ? "14" : "22");
      if (k === "ol") link(closed ? "97" : "95", closed ? "98" : "96");
      if ((k === "km" && active) || (k === "ol" && !closed)) {
        link("1L1", "2T1");
        link("3L2", "4T2");
        link("5L3", "6T3");
      }
    }
    for (const s of sources)
      if (root(s.id + ".+24V") === root(s.id + ".0V"))
        return { on: [], error: "DC short circuit • Stop and check wiring" };
    const next = new Set<string>();
    for (const { id, kind: k } of parts) {
      if (!["km", "relay", "lamp"].includes(k)) continue;
      const pin = id + (k === "lamp" ? ".X" : ".A");
      if (
        sources.some(
          (s) =>
            root(pin + "1") === root(s.id + ".+24V") &&
            root(pin + "2") === root(s.id + ".0V"),
        )
      )
        next.add(id);
    }
    if (next.size === on.size && [...next].every((id) => on.has(id)))
      return { on: [...next], error: "" };
    on = next;
  }
  return { on: [], error: "Unstable relay feedback • Stop and check wiring" };
}
