import { AVRTWI, twiConfig, PinState, type CPU, type AVRIOPort } from "avr8js";
import type { Displays } from "./boards";
import type { unoNet } from "./uno-net";
type State = ReturnType<ReturnType<typeof unoNet>>;
class Display {
  chars = Array<string>(80).fill(" ");
  cursor = 0;
  enabled = true;
  shift = 0;
  last = 0;
  high = -1;
  initialized = false;
  constructor(privateView: Displays, id: string) {
    this.view = privateView[id] = { rows: ["", ""], lit: false } as {
      rows: string[];
      lit: boolean;
    };
  }
  view: { rows: string[]; lit: boolean };
  write(byte: number) {
    this.view.lit = !!(byte & 8);
    const strobe = this.last & 4 && !(byte & 4);
    this.last = byte;
    if (!strobe) return;
    const nibble = byte >> 4;
    if (!this.initialized) {
      if (nibble === 2) this.initialized = true;
      return;
    }
    if (this.high < 0) {
      this.high = nibble;
      return;
    }
    const value = this.high * 16 + nibble;
    this.high = -1;
    if (byte & 1) {
      const index = this.cursor >= 64 ? 40 + this.cursor - 64 : this.cursor;
      if (index < 80)
        this.chars[index] = value === 223 ? "°" : String.fromCharCode(value);
      this.cursor++;
    } else if (value & 128) this.cursor = value & 127;
    else if (value === 1 || value === 2) {
      if (value === 1) this.chars.fill(" ");
      this.shift = this.cursor = 0;
    } else if ((value & 248) === 8) this.enabled = !!(value & 4);
    else if ((value & 248) === 24)
      this.shift = (this.shift + (value & 4 ? 39 : 1)) % 40;
    this.view.rows = [0, 40].map((offset) =>
      this.enabled
        ? Array.from(
            { length: 16 },
            (_, i) => this.chars[offset + ((this.shift + i) % 40)],
          ).join("")
        : "",
    );
  }
}
export function peripherals(
  cpu: CPU,
  pins: { port: AVRIOPort; index: number }[],
  changed: () => void,
) {
  const displays: Displays = {};
  const screens = new Map<string, Display>();
  const twi = new AVRTWI(cpu, twiConfig, 16000000);
  let selected: Display | undefined;
  let addresses: State["screens"] = [];
  twi.eventHandler = {
    start() {
      twi.completeStart();
    },
    stop() {
      selected = undefined;
      twi.completeStop();
    },
    connectToSlave(address, write) {
      const target = addresses.find((s) => s.address === address);
      selected = target && write ? screens.get(target.id) : undefined;
      twi.completeConnect(!!selected);
    },
    writeByte(value) {
      selected?.write(value);
      changed();
      twi.completeWrite(!!selected);
    },
    readByte() {
      twi.completeRead(255);
    },
  };
  const rise = new Map<string, number>();
  const echoing = new Set<number>();
  function update(state: State, gpio: PinState[]) {
    addresses = state.screens;
    for (const { id } of addresses)
      if (!screens.has(id)) screens.set(id, new Display(displays, id));
    for (const { id, pin, echo, distance } of state.pulsed) {
      if (gpio[pin] === PinState.High) {
        if (!rise.has(id)) rise.set(id, cpu.cycles);
      } else if (rise.has(id)) {
        const width = (cpu.cycles - rise.get(id)!) / 16;
        rise.delete(id);
        if (echo === undefined) {
          if (width > 400 && width < 2700)
            displays[id] = {
              angle: Math.max(
                0,
                Math.min(180, Math.round(((width - 544) * 180) / 1856)),
              ),
            };
        } else if (width >= 9 && !echoing.has(echo)) {
          const channel = pins[echo];
          cpu.addClockEvent(() => {
            echoing.add(echo);
            channel.port.setPin(channel.index, true);
            cpu.addClockEvent(
              () => {
                echoing.delete(echo);
                channel.port.setPin(channel.index, false);
              },
              distance * 58 * 16,
            );
          }, 200 * 16);
        }
      }
    }
    for (const pin of echoing) state.levels[pin] = true;
  }
  return { update, displays };
}
