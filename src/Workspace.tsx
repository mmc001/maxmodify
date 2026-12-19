import {
  lazy,
  Component,
  type ReactNode,
  useMemo,
  Suspense,
  useState,
  useEffect,
  useRef,
  type PointerEvent as PE,
} from "react";
import {
  FilePlus2,
  FolderOpen,
  Save,
  Play,
  Square,
  Plus,
  Undo2,
  Redo2,
  Camera,
  Video,
  Maximize,
  RotateCw,
  Trash2,
  Minus,
  Scan,
  X,
  Grid3X3,
  ChevronLeft,
  Code2,
  MousePointer2,
} from "lucide-react";
import {
  blank,
  catalog,
  terminals,
  validate,
  type Mode,
  type Circuit,
  type Part,
  type Project,
  type Point,
} from "./model";
import { store, download } from "./storage";
import { capture } from "./capture";
import { off, solve } from "./engine";
import { router } from "./routing";
import { useUno } from "./useUno";
import Art from "./Art";
import "./workspace.css";
const Editor = lazy(() => import("./Editor"));
class EditorBoundary extends Component<{
  children: ReactNode;
  monitor: string;
  code: string;
  edit: (code: string) => void;
}> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="source">
        <p style={{ padding: 12 }}>
          Monaco could not load. Basic sketch editing is available.
        </p>
        <textarea
          style={{ flex: 1, padding: 12, fontFamily: "monospace" }}
          aria-label="sketch.ino"
          value={this.props.code}
          onChange={(e) => this.props.edit(e.target.value)}
        />
        <div className="monitor" style={{ height: 155 }}>
          <div>Serial Monitor</div>
          <code>{this.props.monitor}</code>
        </div>
      </div>
    );
  }
}
const controls = [
  "button",
  "no",
  "nc",
  "estop",
  "select",
  "cb1",
  "cb2",
  "cb3",
  "ol",
];
const palette = [
  "#15865e",
  "#e13e46",
  "#2462ef",
  "#17253e",
  "#ed8b15",
  "#9148df",
];
function bounds(parts: Part[], bends: Point[]) {
  const all = [
    ...bends,
    ...parts.flatMap((p) => {
      const { w, h } = catalog[p.kind],
        r = p.angle % 180 !== 0;
      const dx = (r ? h : w) / 2,
        dy = (r ? w : h) / 2;
      return [-1, 1].map((s) => ({
        x: p.x + w / 2 + s * dx,
        y: p.y + h / 2 + s * dy,
      }));
    }),
  ];
  const xs = all.map((p) => p.x),
    ys = all.map((p) => p.y);
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  };
}

export default function Workspace({ mode }: { mode: Mode }) {
  const iot = mode === "iot";
  const [project, setProject] = useState(() => blank(mode));
  const { parts, wires } = project;
  const [ready, enable] = useState(false);
  const [saveStatus, saved] = useState("Loading…");
  const [version, resetEditor] = useState(0);
  const [split, resize] = useState(40);
  const [code, showCode] = useState(innerWidth > 720);
  const [library, showLibrary] = useState(false);
  const [query, search] = useState("");
  const [chosen, select] = useState("");
  const part = parts.find((p) => p.id === chosen);
  const wire = wires.find((w) => w.id === chosen);
  const [color, paint] = useState(palette[0]);
  const [draft, draw] = useState<{ a: string; bends: Point[] } | null>(null);
  const [cursor, move] = useState({ x: 0, y: 0 });
  const [view, pan] = useState({ x: 0, y: 0, z: 1 });
  const [grid, toggle] = useState(true);
  const [menu, context] = useState<Point | null>(null);
  const [notice, tell] = useState("");
  const [confirm, ask] = useState(false);
  const [recording, record] = useState(false);
  const [dc, start] = useState(false);
  const uno = useUno();
  const run = iot ? uno.active : dc;
  const [pressed, push] = useState<string[]>([]);
  const [state, power] = useState(off);
  const [available, setAvailable] = useState([false, false]);
  const past = useRef<Circuit[]>([]),
    future = useRef<Circuit[]>([]);
  const stage = useRef<SVGSVGElement>(null),
    scene = useRef<SVGGElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const drag = useRef<{
    origin: Point;
    part?: Part;
    before: Circuit;
    pan: Point;
    button?: string;
  } | null>(null);
  const pins = useMemo(() => terminals(parts), [parts]);
  const { paths, preview } = useMemo(() => {
    const preview = router(parts, pins);
    const paths = wires.map((w) => preview(w, pins.get(w.b)!, w.b));
    return { paths, preview };
  }, [parts, pins, wires]);
  function fit(data: Circuit = project) {
    const svg = stage.current;
    if (!svg || !data.parts.length) {
      pan({ x: 0, y: 0, z: 1 });
      return;
    }
    const { left, right, top, bottom } = bounds(
      data.parts,
      data.wires.flatMap((w) => w.bends),
    );
    const z = Math.min(
      1.3,
      svg.clientWidth / (right - left + 130),
      svg.clientHeight / (bottom - top + 170),
    );
    pan({
      x: (svg.clientWidth - (left + right) * z) / 2,
      y: (svg.clientHeight - (top + bottom) * z) / 2,
      z,
    });
  }
  useEffect(() => {
    let active = true;
    store(mode)
      .then((d) => {
        if (active && d) {
          validate(d, mode);
          setProject(d);
          requestAnimationFrame(() => fit(d));
        }
      })
      .catch(() => saved("Storage unavailable"))
      .finally(() => {
        if (active) enable(true);
      });
    return () => {
      active = false;
    };
  }, [mode]);
  useEffect(() => {
    if (!ready) return;
    let active = true;
    store(mode, project)
      .then(() => {
        if (active) saved("Saved locally");
      })
      .catch(() => saved("Autosave failed"));
    return () => {
      active = false;
    };
  }, [project, mode, ready]);
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => tell(""), 4200);
      return () => clearTimeout(t);
    }
  }, [notice]);
  function remember(data: Circuit) {
    past.current.push({ parts: data.parts, wires: data.wires });
    if (past.current.length > 100) past.current.shift();
    future.current = [];
    setAvailable([past.current.length > 0, false]);
  }
  function change(data: Circuit) {
    remember(project);
    setProject({ ...project, ...data });
  }
  function cancel() {
    draw(null);
    select("");
    context(null);
    ask(false);
    showLibrary(false);
  }
  function history(back: boolean) {
    if (run) return;
    const [from, to] = back ? [past, future] : [future, past];
    const entry = from.current.pop();
    if (entry) {
      to.current.push({ parts, wires });
      setAvailable([past.current.length > 0, future.current.length > 0]);
      setProject({ ...project, ...entry });
      cancel();
    }
  }
  function replace(p: Part) {
    change({ parts: parts.map((old) => (old.id === p.id ? p : old)), wires });
  }
  function remove() {
    if (run || !chosen) return;
    change({
      parts: parts.filter((p) => p.id !== chosen),
      wires: wires.filter(
        (w) =>
          w.id !== chosen &&
          ![w.a, w.b].some((s) => s.startsWith(chosen + ".")),
      ),
    });
    cancel();
  }
  function rotate() {
    if (part && !run) replace({ ...part, angle: (part.angle + 90) % 360 });
  }
  function load(d: Project) {
    setProject(d);
    past.current = [];
    future.current = [];
    setAvailable([past.current.length > 0, false]);
    resetEditor((v) => v + 1);
    cancel();
    fit(d);
  }
  function save() {
    download(
      new Blob([JSON.stringify(project, null, 2)], {
        type: "application/json",
      }),
      "MaxModify-" + mode + ".json",
    );
  }
  function add(kind: string) {
    const { w, h, value } = catalog[kind];
    const width = stage.current!.clientWidth;
    let n = 1;
    while (parts.some((p) => p.id === kind + n)) n++;
    const id = kind + n;
    const span = Math.max(width / view.z, 650);
    let x = (50 - view.x) / view.z,
      y = (135 - view.y) / view.z;
    for (let i = 0; i <= parts.length; i++) {
      const hits = parts.filter((p) => {
        const b = bounds([p], []);
        return (
          b.right + 58 > x &&
          b.left < x + w + 58 &&
          b.bottom + 60 > y &&
          b.top < y + h + 60
        );
      });
      if (!hits.length) break;
      const b = bounds(hits, []);
      x = b.right + 65;
      if (x + w > span - view.x / view.z - 30) {
        x = (50 - view.x) / view.z;
        y = bounds(parts, []).bottom + 78;
      }
    }
    const next = {
      parts: [
        ...parts,
        {
          kind,
          x,
          y,
          id,
          label: id,
          value,
          color: kind === "led" ? "#ee3446" : "#25c980",
          angle: 0,
        },
      ],
      wires,
    };
    change(next);
    cancel();
    select(id);
    search("");
    if (
      (x + w) * view.z + view.x > width - 30 ||
      (y + h) * view.z + view.y > stage.current!.clientHeight - 65
    )
      fit(next);
  }
  function zoom(
    factor: number,
    x = stage.current!.clientWidth / 2,
    y = stage.current!.clientHeight / 2,
  ) {
    const z = Math.min(4, Math.max(0.04, view.z * factor));
    pan({
      z,
      x: x - ((x - view.x) * z) / view.z,
      y: y - ((y - view.y) * z) / view.z,
    });
  }
  function position(e: PE) {
    const rect = stage.current!.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left - view.x) / view.z,
      y: (e.clientY - rect.top - view.y) / view.z,
    };
  }
  function connect(name: string) {
    if (run) return;
    context(null);
    select("");
    if (!draft) {
      draw({ a: name, bends: [] });
      move(pins.get(name)!);
      return;
    }
    if (name === draft.a) return;
    if (
      wires.some(
        (w) =>
          (w.a === name && w.b === draft.a) ||
          (w.b === name && w.a === draft.a),
      )
    ) {
      tell("These terminals are already linked");
      draw(null);
      return;
    }
    const id = crypto.randomUUID();
    change({ parts, wires: [...wires, { ...draft, b: name, color, id }] });
    draw(null);
    select(id);
  }
  function operate(next: string[]) {
    push(next);
    if (iot) {
      uno.press(next);
      return;
    }
    power((old) => solve(project, next, old.on));
  }
  function down(e: PE<SVGSVGElement>) {
    if (e.button === 2 || !e.isPrimary) return;
    const target = e.target as SVGElement;
    const pin = target.closest("[data-pin]")?.getAttribute("data-pin");
    const id = target.closest("[data-part]")?.getAttribute("data-part");
    const line = target.getAttribute("data-wire");
    context(null);
    if (e.button === 0 && !e.shiftKey) {
      if (pin && !run) {
        connect(pin);
        return;
      }
      if (draft) {
        draw({ ...draft, bends: [...draft.bends, position(e)] });
        return;
      }
      if (line && !run) {
        select(line);
        return;
      }
    }
    const device =
      e.button === 0 && !e.shiftKey
        ? parts.find((p) => p.id === id)
        : undefined;
    if (run && device && ["pot", "sonar"].includes(device.kind)) {
      select(device.id);
      return;
    }
    select(run ? "" : (device?.id ?? ""));
    const origin = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
    const before = { parts, wires };
    if (run && device && controls.includes(device.kind)) {
      operate(
        pressed.includes(device.id)
          ? pressed.filter((s) => s !== device.id)
          : [...pressed, device.id],
      );
      if (["no", "nc", "button"].includes(device.kind))
        drag.current = { origin, pan: view, before, button: device.id };
      return;
    }
    drag.current = {
      origin,
      pan: view,
      before,
      part: run ? undefined : device,
    };
  }
  function motion(e: PE) {
    if (!e.isPrimary) return;
    if (draft) move(position(e));
    const d = drag.current;
    if (!d || d.button) return;
    const dx = e.clientX - d.origin.x,
      dy = e.clientY - d.origin.y;
    const p = d.part;
    if (!p) pan({ ...view, x: d.pan.x + dx, y: d.pan.y + dy });
    else
      setProject((prev) => ({
        ...prev,
        parts: prev.parts.map((item) =>
          item.id === p.id
            ? { ...p, x: p.x + dx / view.z, y: p.y + dy / view.z }
            : item,
        ),
      }));
  }
  function release() {
    const d = drag.current;
    drag.current = null;
    if (d?.button) operate(pressed.filter((id) => id !== d.button));
    if (d?.part && d.before.parts !== parts) remember(d.before);
  }
  function toggleRun() {
    cancel();
    push([]);
    if (iot) {
      if (run) uno.stop();
      else uno.run(project);
      return;
    }
    power(run ? off : solve(project, [], []));
    start(!run);
  }
  function snapshot(video: boolean) {
    record(video);
    capture(scene.current!, video, () => record(false)).catch(() => {
      record(false);
      tell("Capture unavailable in this browser");
    });
  }
  function newProject() {
    cancel();
    ask(true);
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") {
        cancel();
        return;
      }
      const ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && e.key === "s") {
        e.preventDefault();
        save();
        return;
      }
      if (
        (e.target as HTMLElement).closest(
          "input,textarea,.monaco-editor,[contenteditable]",
        ) ||
        run
      )
        return;
      if (ctrl && ["y", "z", "Z"].includes(e.key)) {
        e.preventDefault();
        history(e.key === "z" && !e.shiftKey);
      }
      if (e.key === "Delete" || e.key === "Backspace") remove();
      if (e.key === "r" && !ctrl) rotate();
      if (e.key === "a" && !ctrl) showLibrary(true);
      if (e.key === "f" && !ctrl) fit();
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const wireColor = wire?.color ?? color;
  function changeColor(c: string) {
    paint(c);
    if (wire)
      change({
        parts,
        wires: wires.map((w) => (w.id === chosen ? { ...w, color: c } : w)),
      });
  }
  const tools = (
    <>
      {part && (
        <button title="Rotate (R)" onClick={rotate}>
          <RotateCw />
        </button>
      )}
      <button title="Delete (Del)" onClick={remove}>
        <Trash2 />
      </button>
    </>
  );

  return (
    <div
      className="work"
      onPointerDown={(e) => {
        if (!(e.target as HTMLElement).closest(".context")) context(null);
      }}
    >
      <div className="bar">
        <a href="#" title="Back to MaxModify">
          <ChevronLeft />
          <img src={import.meta.env.BASE_URL + "favicon.svg"} />
          MaxModify
        </a>
        <span className="mode">{iot ? "IoT" : "Electrical"}</span>
        {iot && (
          <button title="Toggle editor" onClick={() => showCode(!code)}>
            <Code2 />
          </button>
        )}
        <button title="New Project" disabled={run} onClick={newProject}>
          <FilePlus2 />
        </button>
        <button
          title="Open Project"
          disabled={run}
          onClick={() => file.current?.click()}
        >
          <FolderOpen />
        </button>
        <input
          hidden
          type="file"
          accept=".json"
          ref={file}
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f)
              try {
                load(validate(JSON.parse(await f.text()), mode));
              } catch {
                tell("Invalid project or wrong workspace");
              }
          }}
        />
        <button title="Save Project (Ctrl+S)" onClick={save}>
          <Save />
        </button>
        <i />
        <button
          className="run"
          title="Run"
          disabled={run || !ready}
          onClick={toggleRun}
        >
          <Play />
          Run
        </button>
        <button title="Stop" disabled={!run} onClick={toggleRun}>
          <Square />
          Stop
        </button>
        <button
          className="add"
          title="Add Component (A)"
          disabled={run}
          onClick={() => {
            showLibrary(!library);
            search("");
            draw(null);
          }}
        >
          <Plus />
          Add Component
        </button>
        <button
          title="Undo (Ctrl+Z)"
          disabled={run || !available[0]}
          onClick={() => history(true)}
        >
          <Undo2 />
        </button>
        <button
          title="Redo (Ctrl+Y)"
          disabled={run || !available[1]}
          onClick={() => history(false)}
        >
          <Redo2 />
        </button>
        <i />
        <button
          title="Capture PNG"
          disabled={!parts.length || recording}
          onClick={() => snapshot(false)}
        >
          <Camera />
        </button>
        <button
          title="Record Video (10 s)"
          disabled={!parts.length || recording}
          onClick={() => snapshot(true)}
        >
          <Video />
          {recording ? "REC" : ""}
        </button>
        <button
          title="Fullscreen"
          onClick={() =>
            document.fullscreenElement
              ? document.exitFullscreen()
              : document.documentElement.requestFullscreen()
          }
        >
          <Maximize />
        </button>
      </div>
      <div className="bench">
        {iot && code && ready && (
          <>
            <div className="editor" style={{ width: split + "%" }}>
              <EditorBoundary
                monitor={uno.monitor}
                code={project.code}
                edit={(code) => setProject({ ...project, code })}
              >
                <Suspense fallback="Loading editor…">
                  <Editor
                    key={version}
                    monitor={uno.monitor}
                    running={run}
                    project={project}
                    update={(p) => {
                      if (p.parts !== parts) {
                        change(p);
                        cancel();
                      } else setProject(p);
                    }}
                  />
                </Suspense>
              </EditorBoundary>
            </div>
            <div
              className="split"
              onPointerDown={(e) =>
                e.currentTarget.setPointerCapture(e.pointerId)
              }
              onPointerMove={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId))
                  resize(
                    Math.max(18, Math.min(78, (100 * e.clientX) / innerWidth)),
                  );
              }}
            />
          </>
        )}
        <div className="canvas">
          <svg
            ref={stage}
            aria-label="Circuit workspace"
            className={draft ? "drawing" : ""}
            style={
              grid
                ? {
                    backgroundImage:
                      "radial-gradient(#ccd5e2 1px, transparent 1px)",
                    backgroundSize:
                      Math.max(8, 20 * view.z) +
                      "px " +
                      Math.max(8, 20 * view.z) +
                      "px",
                    backgroundPosition: view.x + "px " + view.y + "px",
                  }
                : {}
            }
            onPointerDown={down}
            onPointerMove={motion}
            onPointerUp={(e) => {
              if (e.isPrimary) release();
            }}
            onPointerCancel={release}
            onLostPointerCapture={() => {
              if (drag.current) release();
            }}
            onWheel={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              zoom(
                e.deltaY > 0 ? 0.88 : 1 / 0.88,
                e.clientX - r.left,
                e.clientY - r.top,
              );
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              if (run) return;
              if (draft) {
                draw(null);
                return;
              }
              const t = (e.target as Element).closest(
                "[data-part],[data-wire]",
              );
              select(
                t?.getAttribute("data-part") ||
                  t?.getAttribute("data-wire") ||
                  "",
              );
              context({
                x: Math.min(e.clientX, innerWidth - 180),
                y: Math.min(e.clientY, innerHeight - 116),
              });
            }}
          >
            <g
              ref={scene}
              transform={`translate(${view.x} ${view.y}) scale(${view.z})`}
            >
              {parts.map((p) => {
                const { w, h, name } = catalog[p.kind];
                const on = iot
                    ? Boolean(uno.brightness[p.id])
                    : state.on.includes(p.id),
                  active = pressed.includes(p.id);
                return (
                  <g
                    key={p.id}
                    data-part={p.id}
                    data-on={on}
                    data-brightness={uno.brightness[p.id] ?? 0}
                    transform={`translate(${p.x} ${p.y}) rotate(${p.angle} ${w / 2} ${h / 2})`}
                    style={{
                      cursor: run
                        ? controls.includes(p.kind)
                          ? "pointer"
                          : "default"
                        : "move",
                    }}
                  >
                    <title>
                      {name} • {p.id}
                    </title>
                    <rect width={w} height={h} fill="transparent" />
                    {(p.id === chosen || on) && (
                      <rect
                        data-ignore={on ? undefined : true}
                        x="-8"
                        y="-9"
                        width={w + 16}
                        height={h + 18}
                        rx="7"
                        fill="none"
                        stroke={on ? "#00b372" : "#2462ef"}
                        strokeWidth="2"
                        strokeDasharray={on ? "" : "5 3"}
                      />
                    )}
                    <Art
                      p={p}
                      on={on}
                      readout={uno.displays[p.id]}
                      brightness={uno.brightness[p.id]}
                      down={active}
                    />
                  </g>
                );
              })}
              {wires.map((w, i) => {
                const d = paths[i];
                return (
                  <g
                    key={w.id}
                    fill="none"
                    strokeLinejoin="round"
                    pointerEvents={run ? "none" : "stroke"}
                  >
                    <path
                      d={d}
                      stroke={chosen === w.id ? "#88baff" : "white"}
                      strokeWidth={chosen === w.id ? 8 : 5}
                    />
                    <path
                      d={d}
                      stroke={w.color}
                      strokeWidth="3"
                      data-link={w.id}
                    />
                    <path
                      d={d}
                      data-wire={w.id}
                      stroke="transparent"
                      strokeWidth="11"
                      style={{ cursor: "pointer" }}
                    >
                      <title>
                        {w.a} → {w.b}
                      </title>
                    </path>
                  </g>
                );
              })}
              {draft && pins.has(draft.a) && (
                <path
                  data-ignore
                  d={preview(draft, cursor)}
                  fill="none"
                  stroke={color}
                  strokeWidth="3"
                  strokeDasharray="6 3"
                  pointerEvents="none"
                />
              )}
              {parts.map((p) => {
                const { w, h } = catalog[p.kind];
                const on = iot
                  ? Boolean(uno.brightness[p.id])
                  : state.on.includes(p.id);
                return (
                  <g
                    key={p.id}
                    pointerEvents="none"
                    transform={`translate(${p.x} ${p.y}) rotate(${p.angle} ${w / 2} ${h / 2})`}
                  >
                    {" "}
                    <text
                      x={w / 2}
                      paintOrder="stroke"
                      stroke="white"
                      strokeWidth="3"
                      strokeLinejoin="round"
                      y="-15"
                      fontSize="12"
                      fontWeight="bold"
                      fontFamily="Arial"
                      textAnchor="middle"
                      fill="#253552"
                    >
                      {p.label}{" "}
                      {["dht11", "dht22"].includes(p.kind)
                        ? (p.temperature ?? 25) +
                          " °C / " +
                          (p.humidity ?? 60) +
                          "%"
                        : p.kind === "servo"
                          ? (uno.displays[p.id]?.angle ?? 0) + "°"
                          : p.kind === "sonar"
                            ? (p.setting ?? 100) + " cm"
                            : p.kind === "pot"
                              ? (p.setting ?? 50) + "%"
                              : p.value}{" "}
                      {on ? "• ON" : ""}
                    </text>
                  </g>
                );
              })}
              {[...pins].map(([id, q]) => (
                <g
                  key={id}
                  data-pin={id}
                  transform={`translate(${q.x} ${q.y})`}
                  pointerEvents={run ? "none" : "all"}
                >
                  <circle
                    r={id.startsWith("bread") ? 3 : 5}
                    fill={draft?.a === id ? color : "#233347"}
                    stroke="#efbd62"
                    strokeWidth="1.8"
                  />
                  <circle r={id.startsWith("bread") ? 6 : 8} fill="transparent">
                    <title>{id}</title>
                  </circle>
                </g>
              ))}
            </g>
          </svg>
          {!parts.length && !library && (
            <div className="empty">
              <MousePointer2 />
              <b>{iot ? "IoT" : "Electrical control"} workspace</b>
              <span>Place components, then click two pins to wire them.</span>
              <button className="add" onClick={() => showLibrary(true)}>
                <Plus />
                Add your first component
              </button>
            </div>
          )}
          {!run && (
            <div className="floater colors">
              {palette.map((c) => (
                <button
                  key={c}
                  aria-label={"Wire " + c}
                  style={{ background: c }}
                  className={wireColor === c ? "picked" : ""}
                  onClick={() => changeColor(c)}
                />
              ))}
              <input
                title="Wire color"
                type="color"
                value={wireColor}
                onChange={(e) => changeColor(e.target.value)}
              />
            </div>
          )}
          <div className="floater zoom">
            <button title="Toggle grid" onClick={() => toggle(!grid)}>
              <Grid3X3 />
            </button>
            <button title="Zoom out" onClick={() => zoom(0.8)}>
              <Minus />
            </button>
            <button title="Fit circuit (F)" onClick={() => fit()}>
              <Scan />
              {Math.round(view.z * 100)}%
            </button>
            <button title="Zoom in" onClick={() => zoom(1.25)}>
              <Plus />
            </button>
          </div>
          {run && part && ["pot", "sonar"].includes(part.kind) && (
            <div className="floater inspector">
              {part.label}
              <input
                type="range"
                aria-label="Adjust input"
                min={part.kind === "pot" ? 0 : 2}
                max={part.kind === "pot" ? 100 : 400}
                value={part.setting ?? (part.kind === "pot" ? 50 : 100)}
                onChange={(e) => {
                  const setting = +e.target.value;
                  setProject({
                    ...project,
                    parts: parts.map((p) =>
                      p.id === part.id ? { ...part, setting } : p,
                    ),
                  });
                  uno.adjust(part.id, setting);
                }}
              />
              {part.setting ?? (part.kind === "pot" ? 50 : 100)}
              {part.kind === "pot" ? "%" : " cm"}
              <button onClick={() => select("")}>
                <X />
              </button>
            </div>
          )}
          {chosen && !library && !run && (
            <div className="floater inspector">
              {part ? (
                <>
                  <b>{part.id}</b>
                  <input
                    title="Label"
                    value={part.label}
                    onChange={(e) =>
                      replace({ ...part, label: e.target.value })
                    }
                  />
                  {part.kind === "module" ? (
                    <select
                      title="Relay trigger"
                      value={part.value || "high"}
                      onChange={(e) =>
                        replace({ ...part, value: e.target.value })
                      }
                    >
                      <option value="high">Active HIGH</option>
                      <option value="low">Active LOW</option>
                    </select>
                  ) : part.kind === "pot" || part.kind === "sonar" ? (
                    <span>
                      <input
                        type="range"
                        title={part.kind === "pot" ? "Position" : "Distance"}
                        min={part.kind === "pot" ? 0 : 2}
                        max={part.kind === "pot" ? 100 : 400}
                        value={part.setting ?? (part.kind === "pot" ? 50 : 100)}
                        onChange={(e) =>
                          replace({ ...part, setting: +e.target.value })
                        }
                      />
                      {part.setting ?? (part.kind === "pot" ? 50 : 100)}
                      {part.kind === "pot" ? "%" : " cm"}
                    </span>
                  ) : part.kind === "dht11" || part.kind === "dht22" ? (
                    <span key={part.id}>
                      <input
                        type="number"
                        title="Temperature (C)"
                        step="0.1"
                        min={part.kind === "dht11" ? 0 : -40}
                        max={part.kind === "dht11" ? 50 : 80}
                        defaultValue={part.temperature ?? 25}
                        onBlur={(e) => {
                          const input = e.target;
                          if (input.validity.valid && input.value !== "")
                            replace({
                              ...part,
                              temperature: input.valueAsNumber,
                            });
                          else input.value = String(part.temperature ?? 25);
                        }}
                      />{" "}
                      °C
                      <input
                        type="number"
                        title="Humidity (%)"
                        step="0.1"
                        min={0}
                        max={100}
                        defaultValue={part.humidity ?? 60}
                        onBlur={(e) => {
                          const input = e.target;
                          if (input.validity.valid && input.value !== "")
                            replace({ ...part, humidity: input.valueAsNumber });
                          else input.value = String(part.humidity ?? 60);
                        }}
                      />{" "}
                      %
                    </span>
                  ) : (
                    <input
                      title={part.kind === "aux" ? "Linked relay ID" : "Value"}
                      placeholder={part.kind === "aux" ? "Relay ID" : "Value"}
                      value={part.value}
                      onChange={(e) =>
                        replace({ ...part, value: e.target.value })
                      }
                    />
                  )}{" "}
                  {["lamp", "led"].includes(part.kind) && (
                    <input
                      type="color"
                      title="Device color"
                      value={part.color}
                      onChange={(e) =>
                        replace({ ...part, color: e.target.value })
                      }
                    />
                  )}
                </>
              ) : (
                <span>
                  {wire?.a} → {wire?.b}
                </span>
              )}
              {tools}
              <button title="Close properties" onClick={() => select("")}>
                <X />
              </button>
            </div>
          )}
        </div>
        {library && (
          <aside className="library">
            <div>
              <b>Components</b>
              <button title="Close library" onClick={() => showLibrary(false)}>
                <X />
              </button>
            </div>
            <input
              autoFocus
              placeholder="Search components"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <section>
              {Object.entries(catalog)
                .filter(
                  ([k, s]) =>
                    s.mode === mode &&
                    (s.name + " " + k)
                      .toLowerCase()
                      .includes(query.toLowerCase()),
                )
                .map(([k, s]) => (
                  <button key={k} data-add={k} onClick={() => add(k)}>
                    <svg
                      width="60"
                      height="52"
                      viewBox={`-14 -4 ${s.w + 20} ${s.h + 8}`}
                    >
                      <Art
                        p={{
                          kind: k,
                          value: s.value,
                          id: k,
                          label: k,
                          x: 0,
                          y: 0,
                          angle: 0,
                          color: "#ed3747",
                        }}
                      />
                    </svg>
                    {s.name}
                  </button>
                ))}
            </section>
          </aside>
        )}
      </div>
      <div className="status">
        <span>
          {notice ||
            state.error ||
            (draft
              ? "Click a pin to finish • Click canvas to bend • Esc cancels"
              : iot
                ? !run &&
                  uno.status === "Ready" &&
                  parts.some((p) => p.kind === "esp")
                  ? "ESP32 Arduino API / AVR compatibility"
                  : uno.status
                : run
                  ? "DC live • Hold buttons or toggle switches"
                  : "24 V DC simulation • AC equipment is wiring only")}
        </span>
        <span>
          {parts.length} parts · {wires.length} wires
        </span>
        <span>{saveStatus}</span>
      </div>
      {menu && (
        <div
          className="floater context"
          style={{ left: menu.x, top: menu.y }}
          onClick={() => context(null)}
        >
          {chosen ? (
            tools
          ) : (
            <button onClick={() => showLibrary(true)}>
              <Plus />
              Add Component
            </button>
          )}
          <button onClick={() => fit()}>Fit</button>
        </div>
      )}
      {confirm && (
        <div className="floater confirm">
          Replace the current autosave?
          <button onClick={save}>Export first</button>
          <button onClick={() => load(blank(mode))}>Start blank</button>
          <button onClick={() => ask(false)}>Cancel</button>
        </div>
      )}
      {!ready && <div className="loading">Loading project…</div>}
    </div>
  );
}
