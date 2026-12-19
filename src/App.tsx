import { useEffect, useState } from "react";
import "@fontsource-variable/manrope";
import "@fontsource/jetbrains-mono/latin-500.css";

import Home from "./Home";
import Workspace from "./Workspace";
export default function App() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    document.getElementById("startup")?.remove();
    const route = () => setHash(location.hash);
    window.addEventListener("hashchange", route);
    return () => window.removeEventListener("hashchange", route);
  }, []);
  if (hash === "#/iot" || hash === "#/electrical")
    return (
      <Workspace key={hash} mode={hash === "#/iot" ? "iot" : "electrical"} />
    );
  return <Home />;
}
