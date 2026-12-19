import { chromium } from "@playwright/test";
import { preview } from "vite";
import assert from "node:assert/strict";
const live = process.argv.includes("--live"),
  dev = process.argv.includes("--dev");
const server =
  live || dev
    ? null
    : await preview({
        preview: { port: 4174, host: "127.0.0.1", strictPort: true },
      });
const url =
  (live
    ? "https://mmc001.github.io/maxmodify/"
    : dev
      ? "http://127.0.0.1:5182/maxmodify/"
      : "http://127.0.0.1:4174/maxmodify/") + "#/iot";
const b = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
});
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
p.setDefaultTimeout(8000);
p.on("pageerror", (e) => console.log("page error", e.message));
p.on("console", (m) => {
  if (m.type() === "error") console.log(m.text());
});
const requests = [];
p.on("request", (r) => {
  if (
    r.url().startsWith("http") &&
    (!r.url().startsWith(new URL(url).origin + "/") || r.method() !== "GET")
  )
    requests.push(r.url());
});
const el = (s) => p.locator(s);
const click = (s) => el(s).click();
const tool = (s) => click('[title^="' + s + '"]');
async function add(k) {
  await tool("Add Component");
  await click('[data-add="' + k + '"]');
}
async function wire(a, b) {
  for (const id of [a, b]) await click('[data-pin="' + id + '"]');
}
async function remove(i) {
  const xy = await el("[data-link]")
    .nth(i)
    .evaluate((line) => {
      for (let i = 11; i < line.getTotalLength(); i += 3) {
        const q = line.getPointAtLength(i).matrixTransform(line.getScreenCTM());
        if (
          document.elementFromPoint(q.x, q.y)?.getAttribute("data-wire") ===
          line.dataset.link
        )
          return [q.x, q.y];
      }
      throw Error("No wire hit");
    });
  await p.mouse.click(...xy);
  await p.keyboard.press("Delete");
}
const blink = (pin, delay) => `const int LED_PIN = ${pin};
void setup() { pinMode(LED_PIN, OUTPUT); }
void loop() {
 digitalWrite(LED_PIN, HIGH);
 delay(${delay});
 digitalWrite(LED_PIN, LOW);
 delay(${delay});
}`;
async function run(code) {
  await el(".monaco-editor .view-lines").first().click();
  await p.keyboard.press("Control+a");
  await p.keyboard.insertText(code);
  await p.evaluate(() => {
    window.samples = {};
    window.watcher?.disconnect();
    window.watcher = new MutationObserver((records) => {
      for (const { target } of records) {
        const name = target.dataset.part;
        if (!name.startsWith("led")) continue;
        (window.samples[name] ??= []).push([
          target.dataset.on,
          performance.now(),
        ]);
      }
    });
    window.watcher.observe(document.querySelector(".canvas"), {
      attributes: true,
      subtree: true,
      attributeFilter: ["data-on"],
    });
  });
  await tool("Run");
  await p.waitForFunction(
    () => !document.querySelector(".status").innerText.includes("Compiling"),
    null,
    { timeout: 90000 },
  );
}
async function edges(name, n, ms) {
  await p.waitForFunction(
    ([name, n]) => window.samples[name]?.length >= n,
    [name, n],
  );
  const samples = await p.evaluate((name) => window.samples[name], name);
  const times = samples
    .slice(1, n)
    .map((v, i) => Math.round(v[1] - samples[i][1]));
  console.log(name, "expected", ms, "ms, measured", times);
  for (const [i, [state]] of samples.slice(0, n).entries())
    assert.equal(state, i % 2 ? "false" : "true");
  for (const t of times) assert(Math.abs(t - ms) < Math.max(85, ms * 0.24));
}
const stop = async () => {
  await tool("Stop");
  assert.equal(await el("[data-on=true]").count(), 0);
};
const dark = async () => {
  await p.waitForTimeout(600);
  assert.equal(await p.evaluate(() => window.samples.led1?.length ?? 0), 0);
  await stop();
};
async function message(text) {
  await el(".monitor code").filter({ hasText: text }).waitFor();
}
try {
  await p.goto(url);
  if (!process.argv.includes("--dht")) {
    for (const k of ["uno", "res", "led"]) await add(k);
    await wire("uno1.D3", "res1.1");
    await wire("res1.2", "led1.A");
    await wire("led1.K", "uno1.GND3");
    await run(blink(3, 1000));
    await edges("led1", 4, 1000);
    await stop();
    await run(blink(3, 200));
    await edges("led1", 5, 200);
    await stop();
    await run(blink(5, 200));
    await dark();
    await remove(0);
    await wire("uno1.D5", "res1.1");
    await run(blink(5, 200));
    await edges("led1", 4, 200);
    await stop();
    await remove(1);
    await run(blink(5, 200));
    await message("disconnected");
    await dark();
    console.log("Pin mismatch, rewiring and ground removal passed");
    await wire("led1.K", "uno1.GND2");
    await add("res");
    await add("led");
    await wire("uno1.D3", "res2.1");
    await wire("res2.2", "led2.A");
    await wire("led2.K", "uno1.GND");
    await run(`unsigned long last=0; bool level=false; int pause=100;
 void setup(){
 Serial.begin(9600);pinMode(3,OUTPUT);pinMode(5,OUTPUT);
 pinMode(7,INPUT_PULLUP);pinMode(6,INPUT);
 int n=0;for(int i=0;i<4;i++){n+=i;} while(n<9){n++;}
 Serial.print("sum=");Serial.println(n);Serial.println(digitalRead(7));
 }
 void loop(){
 if(millis()-last>=300){last=millis();level=!level;digitalWrite(3,level);}
 pulse(5,pause+50);
 }
 void pulse(int pin,int duration){
 if(digitalRead(pin)==LOW)digitalWrite(pin,HIGH);else digitalWrite(pin,LOW);
 delay(duration);
 }`);
    await message("sum=9");
    await message("1");
    await edges("led1", 6, 150);
    await edges("led2", 4, 300);
    await stop();
    await run("void setup(){badCall();} void loop(){}");
    await message("badCall");
    await run("void setup(){while(true){}} void loop(){}");
    await p.waitForTimeout(220);
    await stop();
    await run(blink(3, 200));
    await edges("led2", 3, 200);
    await stop();
    await tool("New Project");
    await p.getByText("Start blank").click();
    for (const k of ["uno", "led"]) await add(k);
    await wire("uno1.D3", "led1.A");
    await wire("led1.K", "uno1.GND");
    await run(blink(3, 200));
    await message("missing current-limiting resistor");
    await dark();
    await remove(1);
    await remove(0);
    await wire("uno1.D3", "led1.K");
    await wire("led1.A", "uno1.GND");
    await run(blink(3, 200));
    await message("reversed LED polarity");
    await dark();
    await wire("uno1.D3", "uno1.GND2");
    await run(blink(3, 200));
    await message("Short circuit");
    await tool("New Project");
    await p.getByText("Start blank").click();
    for (const k of ["uno", "res", "led", "button"]) await add(k);
    await el("[data-part=res1]").click();
    await el('input[title="Value"]').fill("1k");
    await wire("uno1.D3", "res1.1");
    await wire("res1.2", "led1.A");
    await wire("led1.K", "uno1.GND3");
    await wire("button1.1", "uno1.D7");
    await wire("button1.2", "uno1.GND");
    await run(
      "void setup(){pinMode(7,INPUT_PULLUP);pinMode(3,OUTPUT);} void loop(){digitalWrite(3,!digitalRead(7));}",
    );
    const button = el("[data-part=button1]");
    await button.hover();
    await p.mouse.down();
    await el("[data-part=led1][data-on=true]").waitFor();
    assert.equal(
      await el("[data-part=led1]").getAttribute("data-brightness"),
      "0.22",
    );
    await p.mouse.up();
    await el("[data-part=led1][data-on=false]").waitFor();
    await stop();
    console.log(
      "Resistor, polarity, short, pull-up button and brightness tests passed",
    );
  }
  for (const kind of ["dht11", "dht22"]) {
    await tool("New Project");
    await p.getByText("Start blank").click();
    await add("uno");
    await add(kind);
    const id = kind + "1";
    if (kind === "dht22") {
      await el('input[title="Temperature (C)"]').fill("-8.4");
      await el('input[title="Humidity (%)"]').fill("72.3");
      await el('input[title="Humidity (%)"]').blur();
      await p.getByText("libraries.txt", { exact: true }).click();
      await el(".monaco-editor .view-lines").first().click();
      await p.keyboard.insertText(
        "DHT sensor library\nAdafruit Unified Sensor",
      );
      await p.getByText("sketch.ino", { exact: true }).click();
    }
    await wire("uno1.5V", id + ".VCC");
    await wire("uno1.GND3", id + ".GND");
    await wire("uno1.D2", id + ".DAT");
    const sketch = `#include <DHT.h>
 DHT sensor(2,${kind.toUpperCase()});
 void setup(){Serial.begin(9600);sensor.begin();}
 void loop(){
 Serial.print("T=");Serial.println(sensor.readTemperature(),1);
 Serial.print("H=");Serial.println(sensor.readHumidity(),1);
 delay(2100);
 }`;
    await run(sketch);
    await message(kind === "dht11" ? "T=25.0" : "T=-8.4");
    await message(kind === "dht11" ? "H=60.0" : "H=72.3");
    await stop();
    await run(`#include <Adafruit_Sensor.h>
 #include <DHT_U.h>
 DHT_Unified dht(2,${kind.toUpperCase()});
 void setup(){Serial.begin(9600);dht.begin();}
 void loop(){sensors_event_t e;dht.temperature().getEvent(&e);Serial.println(e.temperature,1);delay(2100);}`);
    await message(kind === "dht11" ? "25.0" : "-8.4");
    await stop();
    await remove(2);
    await run(sketch);
    await message("connect DAT");
    await message("T=nan");
    await stop();
    console.log(
      kind,
      "DHT.h, DHT_U.h, sensor values, disconnected data test passed",
    );
  }
  assert.deepEqual(requests, []);
  console.log("Uno tests passed", url);
} catch (e) {
  console.log(
    await el(".status").innerText(),
    await el(".monitor").innerText(),
  );
  throw e;
} finally {
  await b.close();
  await server?.close();
}
