import { chromium } from "@playwright/test";
import { preview } from "vite";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const live = process.argv.includes("--live");
const server = live
  ? null
  : await preview({
      preview: { host: "127.0.0.1", port: 4173, strictPort: true },
    });
const url = live
  ? "https://mmc001.github.io/maxmodify/"
  : "http://127.0.0.1:4173/maxmodify/";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", (e) => {
  console.log(e.message);
  errors.push(e.message);
});
page.on("response", (r) => {
  if (r.status() >= 400) errors.push(r.url());
});
page.setDefaultTimeout(5000);
const el = (s) => page.locator(s);
const tool = (s) =>
  el('[title^="' + s + '"]')
    .first()
    .click();
const pin = (s) => el('[data-pin="' + s + '"]');
const part = (s) => el('[data-part="' + s + '"]');
const wire = async (a, b) => {
  await pin(a).click();
  await pin(b).click();
};
const count = async (n) => assert.equal(await el("[data-wire]").count(), n);
async function add(...kinds) {
  for (const k of kinds) {
    await tool("Add Component");
    await el('[data-add="' + k + '"]').click();
  }
}
async function launch(name, mode) {
  await page.getByRole("link", { name: "Launch " + name }).click();
  await page.waitForURL(url + "#/" + mode);
  await el(".loading").waitFor({ state: "hidden" });
  assert.equal(await el("dialog").count(), 0);
}
async function center(locator) {
  const b = await locator.boundingBox();
  return [b.x + b.width / 2, b.y + b.height / 2];
}
async function download(toolName) {
  const promise = page.waitForEvent("download", { timeout: 18000 });
  await tool(toolName);
  const d = await promise;
  const bytes = await readFile(await d.path());
  assert(bytes.length > 100);
  return bytes;
}
async function capture(name) {
  if (!live) await page.screenshot({ path: "node_modules/" + name + ".png" });
}
try {
  const plain = await browser.newPage({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  await plain.goto(url);
  await plain.getByRole("heading", { name: "Choose a simulator" }).waitFor();
  assert.equal(await plain.locator("a.launch").count(), 2);
  assert.equal(await plain.locator("svg.art").count(), 2);
  await plain.close();
  const blocked = await browser.newPage();
  blocked.setDefaultTimeout(15000);
  await blocked.route("**/assets/index-*.js", (route) => route.abort());
  await blocked.goto(url);
  await blocked.locator("h1").waitFor();
  await blocked.locator("#retry").waitFor();
  await blocked.unroute("**/assets/index-*.js");
  await blocked.locator("#retry").click();
  await blocked.locator("[data-static-home]").waitFor({ state: "detached" });
  await blocked.locator("h1").waitFor();
  await blocked.close();
  const editor = await browser.newPage();
  await editor.route("**/assets/Editor-*.js", (r) => r.abort());
  await editor.goto(url + "#/iot");
  await editor
    .locator("textarea[aria-label='sketch.ino']")
    .fill("void setup(){}");
  await editor.locator(".bar .add").click();
  await editor.locator("[data-add=uno]").click();
  await editor.locator("[data-part=uno1]").waitFor();
  await editor.close();
  console.log(
    "Static homepage, blocked script retry and basic editor recovery passed",
  );
  const response = await page.goto(url);
  assert.equal(response.status(), 200);
  await launch("IoT Simulator", "iot");
  await add("uno", "res", "led");
  await pin("uno1.D13").click();
  await page.mouse.click(1000, 440);
  await pin("res1.1").click();
  await wire("res1.2", "led1.A");
  await wire("led1.K", "uno1.GND");
  await count(3);
  await pin("uno1.D12").click();
  await page.keyboard.press("Escape");
  await count(3);
  const target = await el("[data-link]")
    .last()
    .evaluate((p) => {
      for (let i = 10; i < p.getTotalLength(); i += 4) {
        const q = p.getPointAtLength(i).matrixTransform(p.getScreenCTM());
        if (
          document.elementFromPoint(q.x, q.y)?.getAttribute("data-wire") ===
          p.getAttribute("data-link")
        )
          return [q.x, q.y];
      }
      throw Error("Wire cannot be selected");
    });
  await page.mouse.click(...target);
  await el('[aria-label="Wire #e13e46"]').click();
  assert.equal(
    await el("[data-link]").last().getAttribute("stroke"),
    "#e13e46",
  );
  await page.keyboard.press("Delete");
  await count(2);
  await tool("Undo");
  await count(3);
  await tool("Redo");
  await count(2);
  await wire("led1.K", "uno1.GND");
  const [x, y] = await center(part("led1"));
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 90, y + 260, { steps: 6 });
  await page.mouse.up();
  await tool("Rotate");
  await tool("Zoom in");
  const [px, py] = await center(pin("led1.K"));
  const [wx, wy] = await el("[data-link]")
    .last()
    .evaluate((p) => {
      const q = p.getPointAtLength(0).matrixTransform(p.getScreenCTM());
      return [q.x, q.y];
    });
  assert(Math.hypot(px - wx, py - wy) < 1);
  assert(py > y + 100);
  await tool("Fit circuit");
  await el(".monaco-editor .view-lines").first().click();
  await page.keyboard.press("Control+a");
  await page.keyboard.insertText(
    "void setup() { pinMode(13, OUTPUT); }\nvoid loop() {}",
  );
  await page.getByText("libraries.txt", { exact: true }).click();
  await el(".monaco-editor .view-lines").first().click();
  await page.keyboard.insertText("Servo");
  await page.getByText("diagram.json", { exact: true }).click();
  await el(".monaco-editor .view-lines").first().click();
  await page.keyboard.press("Control+a");
  await page.keyboard.insertText("invalid");
  await page.getByText("Apply", { exact: true }).click();
  await page.getByText("Invalid circuit").waitFor();
  await page.getByText("Discard", { exact: true }).click();
  await page.getByText("sketch.ino", { exact: true }).click();
  await capture("iot");
  const json = await download("Save Project");
  const data = JSON.parse(json);
  assert.equal(data.libraries, "Servo");
  assert.match(data.code, /pinMode/);
  assert.equal(data.wires[0].bends.length, 1);
  assert.equal(data.parts[2].angle, 90);
  assert.equal((await download("Capture PNG")).toString("ascii", 1, 4), "PNG");
  await page.reload();
  await pin("led1.K").waitFor();
  await count(3);
  await tool("New Project");
  await page.getByText("Start blank").click();
  await count(0);
  await el("input[type=file]").setInputFiles({
    name: "saved.json",
    mimeType: "application/json",
    buffer: json,
  });
  await pin("led1.K").waitFor();
  await count(3);
  assert.deepEqual(JSON.parse(await download("Save Project")), data);
  console.log(
    "IoT wiring, movement, rotation, zoom, history, source, autosave, PNG and JSON passed",
  );
  await tool("Back to MaxModify");
  await launch("Electrical Control Simulator", "electrical");
  assert.equal(await el(".editor").count(), 0);
  await add("dc", "nc", "no", "km", "lamp");
  for (const pair of [
    ["dc1.+24V", "nc1.21"],
    ["nc1.22", "no1.13"],
    ["no1.14", "km1.A1"],
    ["km1.A2", "dc1.0V"],
    ["km1.13", "no1.13"],
    ["km1.14", "no1.14"],
    ["lamp1.X1", "km1.A1"],
    ["lamp1.X2", "dc1.0V"],
  ])
    await wire(...pair);
  await count(8);
  await tool("Run");
  const check = async (v) => {
    for (const id of ["km1", "lamp1"])
      assert.equal(await part(id).getAttribute("data-on"), String(v));
  };
  await check(false);
  await page.mouse.move(...(await center(part("no1"))));
  await page.mouse.down();
  await check(true);
  await page.mouse.up();
  await check(true);
  await capture("electrical");
  await part("nc1").click();
  await check(false);
  await tool("Stop");
  if (process.argv.includes("--video"))
    assert((await download("Record Video")).length > 1000);
  console.log("DC start, hold after release, pilot lamp, NC stop passed");
  await tool("New Project");
  await page.getByText("Start blank").click();
  await add("dc", "select", "relay", "lamp");
  for (const pair of [
    ["dc1.+24V", "select1.13"],
    ["select1.14", "relay1.A1"],
    ["relay1.A2", "dc1.0V"],
    ["dc1.+24V", "relay1.21"],
    ["relay1.22", "lamp1.X1"],
    ["dc1.0V", "lamp1.X2"],
  ])
    await wire(...pair);
  await tool("Run");
  assert.equal(await part("lamp1").getAttribute("data-on"), "true");
  await part("select1").click();
  assert.equal(await part("relay1").getAttribute("data-on"), "true");
  assert.equal(await part("lamp1").getAttribute("data-on"), "false");
  await tool("Stop");
  await tool("Back to MaxModify");
  await page.setViewportSize({ width: 390, height: 844 });
  await launch("IoT Simulator", "iot");
  await tool("Fit circuit");
  await count(3);
  await tool("Add Component");
  await el(".library input").fill("DHT22");
  assert.equal(await el("[data-add]").count(), 1);
  await el("[data-add=dht22]").click();
  await part("dht221").waitFor();
  console.log(
    "Relay NC, selector, mobile search and independent autosaves passed",
  );
  assert.deepEqual(errors, []);
  console.log(url, "verified");
} catch (e) {
  await capture("failed");
  throw e;
} finally {
  await browser.close();
  await server?.close();
}
