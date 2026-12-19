import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, Cpu, Zap } from "lucide-react";
import Hardware from "./Hardware";
import "@fontsource-variable/manrope";
import "@fontsource/jetbrains-mono/latin-500.css";

const labs = [
  {
    name: "IoT Simulator",
    icon: Cpu,
    description:
      "Write Arduino sketches and wire boards, sensors and electronic components on a shared canvas.",
  },
  {
    name: "Electrical Control Simulator",
    icon: Zap,
    description:
      "Wire industrial equipment and test DC control circuits with switches, relays and contactors.",
  },
];

import Workspace from "./Workspace";
export default function App() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const route = () => setHash(location.hash);
    window.addEventListener("hashchange", route);
    return () => window.removeEventListener("hashchange", route);
  }, []);
  if (hash === "#/iot" || hash === "#/electrical")
    return (
      <Workspace key={hash} mode={hash === "#/iot" ? "iot" : "electrical"} />
    );
  return (
    <>
      <header>
        <nav>
          <strong>
            <img src={import.meta.env.BASE_URL + "favicon.svg"} alt="" />
            MaxModify
          </strong>
          <a href="https://github.com/mmc001/maxmodify">
            Project guide <ArrowUpRight size={16} />
          </a>
        </nav>
      </header>
      <main>
        <div className="intro">
          <span className="eyebrow">Simulation lab</span>
          <h1>Choose a simulator</h1>
          <p>
            Experiment with connected devices and control circuits right in your
            browser.
          </p>
        </div>
        <div className="cards">
          {labs.map(({ name, icon: Icon, description }, i) => (
            <section key={name} className={i ? "amber" : ""}>
              <div className="visual">
                <Hardware iot={!i} />
              </div>
              <div className="body">
                <h2>
                  <Icon size={24} />
                  {name}
                </h2>
                <p>{description}</p>
                <button
                  aria-label={"Launch " + name}
                  onClick={() => (location.hash = i ? "/electrical" : "/iot")}
                >
                  Launch simulator <ArrowRight size={19} />
                </button>
              </div>
            </section>
          ))}
        </div>
      </main>
      <footer>
        © 2026 MaxModify
        <a href="https://github.com/mmc001/maxmodify">
          View on GitHub <ArrowUpRight size={16} />
        </a>
      </footer>
    </>
  );
}
