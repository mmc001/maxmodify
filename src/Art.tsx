import type { Readout } from "./boards";
import { catalog, type Part } from "./model";
const seq = (n: number) => Array.from({ length: n }, (_, i) => i);
const dark = "#233044",
  steel = "#96a5b6",
  white = "#f4f7fa",
  gold = "#f4bc57";
const box = (
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  r = 3,
) => <rect x={x} y={y} width={w} height={h} rx={r} fill={fill} />;
const disc = (cx: number, cy: number, r: number, fill: string) => (
  <circle {...{ cx, cy, r, fill }} />
);
const txt = (x: number, y: number, s: string, size = 11, fill = dark) => (
  <text
    x={x}
    y={y}
    textAnchor="middle"
    fontFamily="Arial"
    fontWeight="bold"
    fontSize={size}
    fill={fill}
  >
    {s}
  </text>
);
function screw(x: number, y: number) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {disc(0, 0, 6, dark)}
      {disc(0, 0, 4.6, "#cdd5dc")}
      <path d="M-3 2L3 -2" stroke={dark} strokeWidth="1.8" />
    </g>
  );
}
function chip(x: number, y: number, n: number) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {seq(n).map((i) => (
        <g key={i}>{box(i * 10, 0, 5, 46, steel, 1)}</g>
      ))}
      {box(-4, 6, n * 10 + 2, 34, "#19212e")}
      {disc(4, 14, 3, "#555f6e")}
      {txt(n * 5, 26, n === 14 ? "ATMEGA328P" : "IC", 10, steel)}
    </g>
  );
}
function Electronic({
  readout,
  p,
  down,
  brightness,
}: {
  p: Part;
  down: boolean;
  brightness: number;
  readout?: Readout;
}) {
  const { kind: k, color } = p,
    { w, h } = catalog[k],
    c = w / 2;
  const board = (fill: string) => (
    <>
      {box(0, 0, w, h, fill, 8)}
      {[12, w - 12].map((x) => (
        <g key={x}>
          {[30, h - 30].map((y) => (
            <g key={y}>
              {disc(x, y, 6, gold)}
              {disc(x, y, 4, white)}
            </g>
          ))}
        </g>
      ))}
    </>
  );
  switch (k) {
    case "uno":
      return (
        <>
          {board("#05758a")}
          {seq(12).map((i) => (
            <path
              key={i}
              d={`M${110 + i * 18} 15v${24 + i * 4}l-42 42v96`}
              stroke="#3d9eaa"
              strokeWidth="2"
              fill="none"
            />
          ))}
          {box(4, 0, w - 8, 11, dark)}
          {box(6, h - 11, w - 12, 11, dark)}
          {box(-12, 51, 75, 58, steel)}
          {box(-10, 53, 67, 51, "#d7dfe5")}
          {box(-12, 57, 9, 44, dark)}
          {box(-6, 161, 70, 42, "#101823")}
          {box(-6, 167, 47, 30, dark)}
          {box(42, 33, 26, 16, steel)}
          {disc(55, 41, 7, "#db3849")}
          {chip(169, 139, 14)}
          {chip(85, 65, 4)}
          {txt(233, 82, "UNO", 32, white)}
          {txt(233, 102, "R3   •   ATmega", 12, white)}
          {[85, 116].map((x) => (
            <g key={x}>
              {disc(x, 181, 15, dark)}
              {disc(x, 179, 12, steel)}
              {disc(x, 177, 10, white)}
            </g>
          ))}
          {seq(6).map((i) => (
            <g key={i}>
              {box(
                316 + (i % 2) * 10,
                78 + Math.floor(i / 2) * 12,
                8,
                10,
                dark,
              )}
              {box(318 + (i % 2) * 10, 81 + Math.floor(i / 2) * 12, 4, 4, gold)}
            </g>
          ))}
          {box(137, 134, 11, 24, "#c6d1d8", 5)}
          {box(272, 44, 12, 6, "#8fff90")}
        </>
      );
    case "esp":
      return (
        <>
          {board("#202d38")}
          {box(-5, 57, 42, 44, steel)}
          {box(-4, 62, 8, 34, dark)}
          {chip(69, 56, 4)}
          {box(134, 29, 119, 99, "#afbec5")}
          {box(138, 32, 111, 90, "#dce2e6")}
          {txt(194, 76, "ESP32", 21)}
          {txt(194, 96, "DEVKIT V1")}
          <path
            stroke={gold}
            strokeWidth="5"
            fill="none"
            d="M255 45h35v15h-25v13h25v13h-25v14h25v13h-35"
          />
          {[43, 115].map((y) => (
            <g key={y}>
              {box(39, y - 10, 22, 20, steel)}
              {disc(50, y, 7, dark)}
            </g>
          ))}
        </>
      );
    case "bread":
      return (
        <>
          {box(0, 0, w, h, "#e9ecf0", 6)}
          {box(0, 118, w, 14, "#cbd3db")}
          {[8, 45, 205, 242].map((y, i) => (
            <g key={y}>{box(5, y, w - 10, 2, i % 2 ? "#2887ee" : "#d33746")}</g>
          ))}
          {Array.from("+-ABCDE FGHIJPN").map((s, i) => (
            <g key={s}>{txt(6, 23 + i * 15, s, 9)}</g>
          ))}
          {seq(30).map((i) => (
            <g key={i}>{txt(17 + i * 14.8, 128, String(i + 1), 9)}</g>
          ))}
        </>
      );
    case "res":
      return (
        <>
          {box(0, 18, w, 4, steel)}
          <path
            fill="#ebc489"
            stroke="#a18662"
            d="M26 6h14l5 4h44l5-4h14v28H94l-5-4H45l-5 4H26Z"
          />
          {["#c53030", "#c53030", "#864218", "#bd912d"].map((f, i) => (
            <g key={i}>
              {box(
                [34, 50, 65, 94][i],
                i === 0 || i === 3 ? 6 : 10,
                7,
                i === 0 || i === 3 ? 28 : 20,
                f,
                0,
              )}
            </g>
          ))}
          {box(27, 12, 80, 4, "#ffffff55")}
        </>
      );
    case "led":
      return (
        <>
          <path
            d="M14 87V43h30v44"
            stroke={steel}
            fill="none"
            strokeWidth="4"
          />
          {brightness > 0 && (
            <circle
              cx={29}
              cy={30}
              r={48}
              fill={color}
              opacity={0.34 * brightness}
              style={{ filter: "blur(6px)" }}
            />
          )}
          <path
            d="M6 53V26a23 23 0 0 1 46 0v27Z"
            fill={color}
            opacity={0.5 + 0.5 * brightness}
          />
          {brightness > 0 && (
            <circle
              cx="29"
              cy="29"
              r="17"
              fill="#fffbd7"
              opacity={0.94 * Math.sqrt(brightness)}
            />
          )}
          {box(2, 49, 54, 8, color)}
          {box(12, 15, 7, 24, "#ffffff9a", 4)}
        </>
      );
    case "button":
      return (
        <>
          {box(3, 0, 72, 72, dark)}
          {box(6, 4, 66, 64, steel)}
          {disc(39, 36, 27, dark)}
          {disc(39, down ? 36 : 32, 22, down ? "#111827" : "#505864")}
          {disc(12, 15, 4, dark)}
          {disc(66, 57, 4, dark)}
        </>
      );
    case "pot":
      return (
        <>
          {box(8, 52, 72, 43, "#255ecc")}
          {disc(c, 44, 43, steel)}
          {disc(c, 44, 38, dark)}
          {disc(c, 44, 30, "#475466")}
          <g transform={`rotate(${((p.setting ?? 50) - 50) * 2.7} 44 44)`}>
            {box(c - 3, 10, 6, 22, white)}
          </g>
        </>
      );
    case "dht11":
    case "dht22":
      return (
        <>
          {box(0, 0, w, h - 20, k === "dht11" ? "#209ae1" : "#dae0e6", 6)}
          {disc(c, 12, 7, white)}
          {seq(35).map((i) => (
            <g key={i}>
              {box(
                9 + (i % 5) * 18,
                24 + Math.floor(i / 5) * 10,
                13,
                6,
                "#36506a",
              )}
            </g>
          ))}
          {txt(c, 109, k.toUpperCase())}
        </>
      );
    case "sonar":
      return (
        <>
          {board("#2065ad")}
          {[48, 154].map((x) => (
            <g key={x}>
              {disc(x, 38, 36, steel)}
              {disc(x, 38, 32, white)}
              {disc(x, 38, 29, dark)}
              {seq(12).map((i) => (
                <circle
                  key={i}
                  cx={x}
                  cy="38"
                  r={i * 2.3}
                  stroke="#67717b"
                  fill="none"
                />
              ))}
            </g>
          ))}
          {txt(101, 82, "HC-SR04", 11, white)}
        </>
      );
    case "lcd":
      return (
        <>
          {board("#157956")}
          {box(13, 24, 254, 87, dark)}
          {box(23, 35, 234, 64, readout?.lit ? "#2039a3" : "#16224b")}
          {seq(32).map((i) => (
            <g key={i}>
              {box(
                29 + (i % 16) * 14,
                41 + Math.floor(i / 16) * 28,
                12,
                24,
                readout?.lit ? "#334dc2" : "#1f3060",
                0,
              )}
            </g>
          ))}
          {readout?.rows?.map((line, i) => (
            <text
              data-row={i}
              key={i}
              xmlSpace="preserve"
              fontFamily="monospace"
              fontSize="20"
              fill={readout.lit ? "white" : "#98abc8"}
              x={Array.from({ length: 16 }, (_, n) => 31 + n * 14).join(" ")}
              y={60 + i * 28}
            >
              {line}
            </text>
          ))}
        </>
      );
    case "servo":
      return (
        <>
          {box(0, 31, w, 25, "#4482ce")}
          {box(12, 12, 102, 80, "#154cb3")}
          {disc(50, 47, 33, "#336ee1")}
          {disc(50, 47, 18, white)}
          <g
            data-angle={readout?.angle}
            transform={`rotate(${(readout?.angle ?? 0) - 90} 50 47)`}
          >
            {box(2, 40, 96, 14, white, 6)}
            {disc(90, 47, 3, dark)}
          </g>
          {screw(50, 47)}
        </>
      );
    default:
      return (
        <>
          {board("#146aae")}
          {box(6, 0, w - 12, 31, "#5bb598")}
          {box(19, 38, 87, 68, "#2c8ff5")}
          {txt(c, 68, "RELAY", 14, white)}
          {txt(c, 87, brightness ? "COM-NO" : "COM-NC", 11, white)}
          {disc(105, 112, 6, brightness ? "#4eff87" : "#303d41")}
          {chip(35, 103, 4)}
        </>
      );
  }
}
function Industrial({ p, on, down }: { p: Part; on: boolean; down: boolean }) {
  const { kind: k, color } = p,
    { w, h } = catalog[k],
    c = w / 2,
    m = h / 2;
  const face = (title: string) => (
    <>
      {box(0, 0, w, h, "#8391a0", 5)}
      {box(2, 2, w - 6, h - 8, "#e1e6eb", 4)}
      {box(2, 26, w - 6, h - 52, "#f8fafc")}
      {box(4, 27, w - 10, 3, "#277a90")}
      {txt(c, 43, title, 10)}
    </>
  );
  if (k === "rail")
    return (
      <>
        {box(0, 0, w, h, "#9aaabd")}
        {box(0, 5, w, 38, "#e2e8f0")}
        {seq(9).map((i) => (
          <g key={i}>{box(12 + i * 42, 18, 26, 12, white, 6)}</g>
        ))}
      </>
    );
  if (k === "motor")
    return (
      <>
        {box(23, 17, 181, 130, "#50789a", 18)}
        {box(8, 36, 212, 93, "#204768", 13)}
        {seq(14).map((i) => (
          <g key={i}>{box(17 + i * 14, 38, 6, 89, "#6a97bc")}</g>
        ))}
        {box(48, 41, 130, 78, steel)}
        {box(52, 45, 122, 70, "#305e81")}
        {txt(c, 84, "M  3~", 28, white)}
        {txt(c, 104, "INDUCTION", 10, white)}
      </>
    );
  if (k === "block")
    return (
      <>
        {seq(4).map((i) => (
          <g key={i}>
            {box(i * 32, 0, 30, h, i === 3 ? "#67b4db" : "#c4cdd5")}
            {screw(i * 32 + 15, 32)}
            {screw(i * 32 + 15, 66)}
            {box(i * 32 + 4, 43, 22, 12, dark)}
          </g>
        ))}
      </>
    );
  if (k.startsWith("cb"))
    return (
      <>
        {face("C16")}
        {seq(Number(k[2])).map((i) => (
          <g key={i}>
            {box(i * 56 + 10, 50, 36, 49, dark)}
            {box(i * 56 + 17, 104, 22, 8, down ? "#e44337" : "#21a477")}
          </g>
        ))}
        {box(5, down ? 51 : 76, w - 10, 22, "#2665b0")}
        {txt(c, down ? 66 : 91, down ? "I" : "O", 13, white)}
      </>
    );
  if (["dc", "ac", "three"].includes(k))
    return (
      <>
        {face(k === "dc" ? "DC POWER" : k === "ac" ? "AC  1~" : "AC  3~")}
        {box(10, 48, w - 20, 36, dark)}
        {txt(
          c,
          73,
          k === "dc" ? "24 V" : k === "ac" ? "230 V" : "400 V",
          20,
          "#79ebc9",
        )}
        {seq(10).map((i) => (
          <g key={i}>{box(10 + (i * (w - 20)) / 10, 90, 6, h - 117, dark)}</g>
        ))}
      </>
    );
  if (k === "km" || k === "relay" || k === "aux")
    return (
      <>
        {face(k === "km" ? "CONTACTOR" : k === "aux" ? "AUX" : "RELAY")}
        {box(6, 49, w - 12, h - 80, dark)}
        {box(14, 55, w - 28, h - 92, "#455468")}
        {box(
          c - 17,
          down || on ? m - 1 : m - 10,
          34,
          22,
          on ? "#29d692" : "#aab4be",
        )}
        {k === "km" &&
          seq(3).map((i) => (
            <g key={i}>
              {box(20 + i * 60, 123, 48, 14, "#182334")}
              {txt(44 + i * 60, 134, "NO", 10, white)}
            </g>
          ))}
      </>
    );
  if (k === "ol" || k === "timer")
    return (
      <>
        {face(k === "ol" ? "OVERLOAD" : "TIMER")}
        {disc(c - 15, m + 5, 23, dark)}
        {disc(c - 15, m + 5, 18, "#a4bdd3")}
        {box(c - 17, m - 11, 4, 16, dark)}
        {box(c + 15, m - 10, 21, 30, down ? "#dc351f" : "#3563be")}
      </>
    );
  const hue =
    k === "lamp"
      ? color
      : k === "no"
        ? "#159557"
        : k === "select"
          ? dark
          : "#d52f32";
  return (
    <>
      {box(0, 0, w, h, "#c6d0db", 7)}
      {box(2, 2, w - 5, h - 6, "#edf1f6", 6)}
      {disc(c, m, 36, k === "estop" ? "#f8ca21" : steel)}
      {disc(c, m, 31, dark)}
      {disc(c, m, 27, "#161e2c")}
      {disc(c, m + (down ? 3 : -2), k === "estop" ? 31 : 25, hue)}
      {k === "lamp" && disc(c, m - 2, 25, on ? "#ffffff44" : "#101828a8")}
      {k === "lamp" && on && disc(c, m - 2, 15, "#ffffffaa")}
      {k === "select" ? (
        <g transform={`rotate(${down ? 40 : -40} ${c} ${m})`}>
          {box(c - 7, m - 29, 14, 58, "#59687b")}
          {box(c - 2, m - 28, 4, 12, white)}
        </g>
      ) : (
        box(c - 13, m - 18, 25, 6, "#ffffff44")
      )}
    </>
  );
}
export default function Art({
  readout,
  p,
  on = false,
  brightness = 0,
  down = false,
}: {
  p: Part;
  on?: boolean;
  brightness?: number;
  readout?: Readout;
  down?: boolean;
}) {
  const { mode, pins, w, h } = catalog[p.kind];
  return (
    <g>
      {mode === "iot" ? (
        <Electronic
          readout={readout}
          p={p}
          down={down}
          brightness={brightness}
        />
      ) : (
        <Industrial p={p} on={on} down={down} />
      )}
      {p.kind !== "bread" &&
        pins.map(({ x, y, name }) => (
          <g key={name}>
            {mode === "electrical" && box(x - 9, y ? y - 9 : 0, 18, 9, dark)}
            {mode === "iot" &&
              ["led", "dht11", "dht22", "pot", "servo"].includes(p.kind) &&
              box(x - 1, y - 21, 3, 21, steel)}
            {txt(
              p.kind === "res" ? (x === 0 ? 14 : w - 14) : x,
              y === h ? h - 13 : y === 0 ? 21 : 10,
              name,
              mode === "iot" ? 8 : 10,
              [
                "uno",
                "esp",
                "lcd",
                "module",
                "sonar",
                "motor",
                "servo",
                "pot",
                "button",
              ].includes(p.kind)
                ? white
                : dark,
            )}
          </g>
        ))}
    </g>
  );
}
