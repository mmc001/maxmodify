import { PinState, type CPU, type AVRIOPort } from "avr8js";
import type { Part } from "./model";

// Adafruit's driver measures the actual low/high durations on the AVR PIN register.
function frame(p: Part) {
  const h = Math.round((p.humidity ?? 60) * 10);
  const t = Math.round((p.temperature ?? 25) * 10);
  const a = Math.abs(t);
  const bytes =
    p.kind === "dht11"
      ? [Math.floor(h / 10), h % 10, Math.floor(t / 10), t % 10]
      : [h >> 8, h & 255, (a >> 8) | (t < 0 ? 128 : 0), a & 255];
  bytes.push(bytes.reduce((s, x) => s + x, 0) & 255);
  const pulses = [80, 80];
  for (const byte of bytes)
    for (let bit = 7; bit >= 0; bit--)
      pulses.push(50, byte & (1 << bit) ? 70 : 27);
  pulses.push(50);
  return pulses;
}
export function dhtBus(cpu: CPU, pins: { port: AVRIOPort; index: number }[]) {
  const lowSince = new Map<number, number>();
  const driving = new Map<number, boolean>();
  return (
    devices: { pin: number; part: Part }[],
    gpio: PinState[],
    levels: boolean[],
  ) => {
    for (const { pin, part } of devices) {
      if (gpio[pin] === PinState.Low) {
        if (!lowSince.has(pin)) lowSince.set(pin, cpu.cycles);
        continue;
      }
      const start = lowSince.get(pin);
      lowSince.delete(pin);
      if (gpio[pin] === PinState.High) continue;
      levels[pin] = driving.get(pin) ?? true;
      if (
        start === undefined ||
        driving.has(pin) ||
        cpu.cycles - start < (part.kind === "dht11" ? 18000 : 1000) * 16
      )
        continue;
      const { port, index } = pins[pin];
      const pulse = frame(part);
      let i = 0;
      driving.set(pin, true);
      function edge() {
        const level = i % 2 === 1;
        port.setPin(index, level);
        if (i === pulse.length) {
          driving.delete(pin);
          return;
        }
        driving.set(pin, level);
        cpu.addClockEvent(edge, 16 * pulse[i++]);
      }
      cpu.addClockEvent(edge, 20 * 16);
    }
  };
}
