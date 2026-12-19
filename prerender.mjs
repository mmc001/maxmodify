import { readFile, writeFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Home from "./dist-ssr/Home.js";

const path = "dist/index.html";
const html = await readFile(path, "utf8");
const root = '<div id="root"></div>';
if (!html.includes(root)) throw Error("Missing homepage mount point");
const markup = renderToStaticMarkup(createElement(Home));
await writeFile(
  path,
  html.replace(
    root,
    () =>
      '<div id="root"><div data-static-home style="display:contents">' +
      markup +
      "</div></div>",
  ),
);
