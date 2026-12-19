import { useEffect, useRef, useState } from "react";
import * as monaco from "monaco-editor/esm/vs/editor/editor.api";
import "monaco-editor/esm/vs/basic-languages/cpp/cpp.contribution";
import "monaco-editor/esm/vs/editor/contrib/clipboard/browser/clipboard";
import Worker from "monaco-editor/esm/vs/editor/editor.worker?worker";
import type { Project } from "./model";
import { validate } from "./model";
Object.assign(self, { MonacoEnvironment: { getWorker: () => new Worker() } });
function File({
  source,
  language,
  change,
}: {
  source: string;
  language: string;
  change: (s: string) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const update = useRef(change);
  useEffect(() => {
    update.current = change;
  }, [change]);
  const [initial] = useState({ source, language });
  useEffect(() => {
    const instance = monaco.editor.create(host.current!, {
      value: initial.source,
      language: initial.language,
      automaticLayout: true,
      minimap: { enabled: false },
      fontSize: 14,
      tabSize: 2,
      lineNumbersMinChars: 3,
      scrollBeyondLastLine: false,
      padding: { top: 12 },
      wordWrap: "on",
      fontFamily: "JetBrains Mono, monospace",
    });
    const model = instance.getModel()!;
    instance.onDidChangeModelContent(() => update.current(instance.getValue()));
    return () => {
      instance.dispose();
      model.dispose();
    };
  }, [initial]);
  return <div className="monaco-host" ref={host} />;
}
export default function Editor({
  project,
  update,
}: {
  project: Project;
  update: (d: Project) => void;
}) {
  const [tab, setTab] = useState(0);
  const [revision, refresh] = useState(0);
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [height, setHeight] = useState(155);
  const diagram = JSON.stringify(
    { parts: project.parts, wires: project.wires },
    null,
    2,
  );
  function apply() {
    try {
      const { parts, wires } = JSON.parse(draft!);
      update(validate({ ...project, parts, wires }, "iot"));
      setDraft(null);
      refresh((n) => n + 1);
      setError(false);
    } catch {
      setError(true);
    }
  }
  return (
    <aside className="source">
      <div className="tabs">
        {["sketch.ino", "diagram.json", "libraries.txt"].map((s, i) => (
          <button
            key={s}
            className={tab === i ? "current" : ""}
            onClick={() => setTab(i)}
          >
            {s}
          </button>
        ))}
      </div>
      {draft !== null && (
        <div className="tabs">
          {error ? "Invalid circuit" : "Unsaved diagram"}
          <button onClick={apply}>Apply</button>
          <button
            onClick={() => {
              setDraft(null);
              refresh((n) => n + 1);
              setError(false);
            }}
          >
            Discard
          </button>
        </div>
      )}
      <File
        key={tab === 1 ? "json" + revision + diagram : tab}
        source={[project.code, draft ?? diagram, project.libraries][tab]}
        language={["cpp", "json", "plaintext"][tab]}
        change={(text) =>
          tab === 1
            ? setDraft(text)
            : update({ ...project, [tab === 0 ? "code" : "libraries"]: text })
        }
      />
      <div className="monitor" style={{ height }}>
        <div
          onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId))
              setHeight(
                Math.min(
                  innerHeight * 0.5,
                  Math.max(60, innerHeight - e.clientY - 28),
                ),
              );
          }}
        >
          Serial Monitor
        </div>
        <code>Arduino execution unavailable. No serial device connected.</code>
      </div>
    </aside>
  );
}
