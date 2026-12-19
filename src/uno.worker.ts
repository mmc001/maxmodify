import { dhtBus } from "./dht";
import {
  AVRIOPort,
  AVRTimer,
  AVRUSART,
  CPU,
  avrInstruction,
  portBConfig,
  portCConfig,
  portDConfig,
  timer0Config,
  timer1Config,
  timer2Config,
  usart0Config,
  PinState,
} from "avr8js";
import type { Circuit } from "./model";
import { unoNet } from "./uno-net";

function firmware(hex: string) {
  const flash = new Uint8Array(32768);
  for (const line of hex.trim().split(/\r?\n/)) {
    const bytes = Uint8Array.from(line.slice(1).match(/../g) ?? [], (s) =>
      parseInt(s, 16),
    );
    if (bytes.length !== 5 + bytes[0] || bytes.reduce((a, b) => a + b, 0) % 256)
      throw Error("Invalid firmware record");
    if (bytes[3] === 0)
      flash.set(bytes.subarray(4, 4 + bytes[0]), bytes[1] * 256 + bytes[2]);
  }
  return new Uint16Array(flash.buffer);
}

function fail(e: unknown) {
  self.postMessage({ error: e instanceof Error ? e.message : String(e) });
}
function execute(hex: string, circuit: Circuit) {
  let resolve = unoNet(circuit, []);
  const cpu = new CPU(firmware(hex), 2048);
  for (const timer of [timer0Config, timer1Config, timer2Config])
    new AVRTimer(cpu, timer);
  const b = new AVRIOPort(cpu, portBConfig),
    d = new AVRIOPort(cpu, portDConfig);
  new AVRIOPort(cpu, portCConfig);
  const serial = new AVRUSART(cpu, usart0Config, 16000000);
  const output: number[] = [];
  const decoder = new TextDecoder();
  serial.onByteTransmit = (byte) => {
    if (output.length < 8192) output.push(byte);
  };
  const pins = Array.from({ length: 14 }, (_, i) => ({
    port: i < 8 ? d : b,
    index: i % 8,
  }));
  const dht = dhtBus(cpu, pins);
  let state: ReturnType<typeof resolve>;
  let dirty = false;
  function update() {
    const gpio = pins.map(({ port, index }) => port.pinState(index));
    state = resolve(gpio);
    dht(state.devices, gpio, state.levels);
    pins.forEach(({ port, index }, i) => {
      if (gpio[i] === PinState.Input || gpio[i] === PinState.InputPullUp)
        port.setPin(index, state.levels[i]);
    });
    dirty = true;
  }
  b.addListener(update);
  d.addListener(update);
  update();
  self.onmessage = ({ data }) => {
    try {
      resolve = unoNet(circuit, data.pressed);
      update();
    } catch (e) {
      fail(e);
    }
  };
  let clock = performance.now();
  let last = clock;
  function tick() {
    try {
      const now = performance.now();
      // Pace the 16 MHz clock in bounded slices. Never queue a tab's entire idle time.
      if (now - clock - cpu.cycles / 16000 > 150)
        clock = now - cpu.cycles / 16000 - 20;
      const target = Math.min(
        cpu.cycles + 320000,
        Math.floor((now - clock) * 16000),
      );
      while (cpu.cycles < target) {
        avrInstruction(cpu);
        cpu.tick();
      }
      if ((dirty || output.length) && now - last >= 16) {
        self.postMessage({
          brightness: state.brightness,
          warnings: state.warnings,
          serial: decoder.decode(Uint8Array.from(output), { stream: true }),
        });
        dirty = false;
        output.length = 0;
        last = now;
      }
      setTimeout(tick, Math.max(0, 6 - (performance.now() - now)));
    } catch (e) {
      fail(e);
    }
  }
  tick();
}
self.onmessage = ({ data }) => {
  try {
    execute(data.hex, data.circuit);
  } catch (e) {
    fail(e);
  }
};
