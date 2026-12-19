import { useEffect, useRef, useState } from "react";
import type { Project } from "./model";
import UnoWorker from "./uno.worker?worker";

export function useUno() {
  const sim = useRef<Worker | null>(null);
  const worker = useRef<Worker | null>(null);
  const [active, setActive] = useState(false);
  const [status, setStatus] = useState("Uno ready");
  const [brightness, light] = useState<Record<string, number>>({});
  const [serial, print] = useState("");
  const [diagnostics, report] = useState("");
  const limit = useRef(0);
  useEffect(
    () => () => {
      worker.current?.terminate();
      worker.current = null;
      sim.current = null;
      clearTimeout(limit.current);
    },
    [],
  );
  function stop() {
    worker.current?.terminate();
    worker.current = null;
    sim.current = null;
    clearTimeout(limit.current);
    setActive(false);
    light({});
    setStatus("Stopped");
  }
  function fail(message: string) {
    stop();
    report(message.slice(0, 6000));
    setStatus(message.split("\n")[0].slice(0, 120));
  }
  function watch(w: Worker) {
    worker.current = w;
    w.onerror = (e) => {
      if (worker.current === w)
        fail(
          e.message || "Worker could not load. Check the connection and retry.",
        );
    };
  }
  function run({ code, parts, wires, libraries }: Project) {
    stop();
    print("");
    report("");
    if (parts.filter((p) => p.kind === "uno").length !== 1) {
      fail("Place exactly one Arduino Uno R3 to run.");
      return;
    }
    const unsupported = libraries
      .split(/\r?\n/)
      .map((line) => line.split("#")[0].trim())
      .filter(
        (name) =>
          name &&
          ![
            "dht sensor library",
            "adafruit unified sensor",
            "wire",
            "spi",
          ].includes(name.toLowerCase()),
      );
    const note = unsupported.length
      ? "Not bundled: " + unsupported.join(", ")
      : "";
    report(note);
    setStatus("Compiling locally • AVR GCC");
    setActive(true);
    try {
      const compiler = new Worker(
        import.meta.env.BASE_URL + "avr/compiler.mjs?v=dht1",
        { type: "module" },
      );
      watch(compiler);
      limit.current = window.setTimeout(
        () => fail("Compiler timed out. Retry or check your sketch."),
        90000,
      );
      compiler.onmessage = ({ data }) => {
        if (worker.current !== compiler) return;
        clearTimeout(limit.current);
        compiler.terminate();
        if (data.error) {
          fail("Compilation error: " + data.error);
          return;
        }
        try {
          const runtime = new UnoWorker();
          watch(runtime);
          sim.current = runtime;
          setStatus("Uno running • 16 MHz");
          runtime.onmessage = ({ data }) => {
            if (worker.current !== runtime) return;
            if (data.error) {
              fail(data.error);
              return;
            }
            light(data.brightness);
            const warnings = data.warnings.join("\n");
            report([note, warnings].filter(Boolean).join("\n"));
            setStatus(data.warnings[0] || "Uno running • 16 MHz");
            if (data.serial) print((s) => (s + data.serial).slice(-8192));
          };
          runtime.postMessage({ hex: data.hex, circuit: { parts, wires } });
        } catch (e) {
          fail(String(e));
        }
      };
      compiler.postMessage(code);
    } catch (e) {
      fail(String(e));
    }
  }
  return {
    active,
    run,
    stop,
    status,
    brightness,
    monitor: [diagnostics, serial].filter(Boolean).join("\n"),
    press: (pressed: string[]) => {
      sim.current?.postMessage({ pressed });
    },
  };
}
