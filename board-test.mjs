import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { preview } from "vite";
const live = process.argv.includes("--live");
const server = live
  ? null
  : await preview({
      preview: { port: 4175, host: "127.0.0.1", strictPort: true },
    });
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
});
const p = await browser.newPage({ viewport: { width: 1550, height: 950 } });
p.setDefaultTimeout(10000);
p.on("pageerror", (e) => console.log(e.message));
const el = (s) => p.locator(s);
const monitor = el(".monitor code");
async function load(project) {
  await el("input[type=file]").setInputFiles({
    name: "board.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(project)),
  });
  await el("[data-part=" + project.parts.at(-1).id + "]").waitFor();
  await el("button.run").click();
  await p.waitForFunction(
    () => !document.querySelector(".status").textContent.includes("Compiling"),
    null,
    { timeout: 90000 },
  );
}
const stop = () => el("[title=Stop]").click();
try {
  await p.goto(
    (live
      ? "https://mmc001.github.io/maxmodify/"
      : "http://127.0.0.1:4175/maxmodify/") + "#/iot",
  );
  await monitor.waitFor();
  for (const board of ["uno", "esp"]) {
    const esp = board === "esp";
    const [trig, echo, pwm, relay, pot, data] = esp
      ? [18, 19, 23, 25, 34, 26]
      : [6, 7, 9, 4, "A0", 2];
    const parts = [],
      wires = [];
    const add = (kind, x, y, value = "", setting) =>
      parts.push({
        kind,
        id: kind,
        x,
        y,
        label: kind,
        color: "#ff5522",
        angle: 0,
        value,
        setting,
      });
    function wire(a, b) {
      wires.push({ a, b, id: "w" + wires.length, bends: [], color: "#2768ab" });
    }
    const io = (n) => board + "." + (typeof n === "number" ? "D" + n : n);
    add(board, 0, 0);
    add("lcd", 450, 0, "0x27");
    add("servo", 0, 340);
    add("sonar", 220, 340, "", 64);
    add("pot", 540, 300, "10k", 50);
    add("module", 690, 330);
    add("res", 40, 570, "220");
    add("led", 260, 550);
    const v = board + (esp ? ".3V3" : ".5V"),
      g = board + ".GND";
    for (const k of ["lcd", "servo", "sonar", "pot", "module"]) {
      wire(v, k + ".VCC");
      wire(g, k + ".GND");
    }
    wire(io(esp ? 21 : "SDA"), "lcd.SDA");
    wire(io(esp ? 22 : "SCL"), "lcd.SCL");
    wire(io(trig), "sonar.TRIG");
    wire(io(echo), "sonar.ECHO");
    wire(io(pot), "pot.OUT");
    wire(io(pwm), "servo.PWM");
    wire(io(relay), "module.IN");
    wire(v, "module.COM");
    wire("module.NO", "res.1");
    wire("res.2", "led.A");
    wire("led.K", g);
    const code = `#include <LiquidCrystal_I2C.h>
#include <${esp ? "ESP32Servo" : "Servo"}.h>
#include <Ultrasonic.h>
LiquidCrystal_I2C lcd(0x27,16,2);
Servo arm;
Ultrasonic sensor(${trig},${echo});
void setup(){
 Serial.begin(115200);pinMode(${relay},OUTPUT);
 ${esp ? "Wire.begin(21,22);" : ""} lcd.init();lcd.backlight();lcd.setCursor(0,0);lcd.print("MaxModify");
 lcd.setCursor(0,1);lcd.print("LCD 16x2");
 arm.attach(${pwm});
}
void loop(){
 int a=analogRead(${pot});
 Serial.print("A=");Serial.println(a);
 Serial.print("cm=");Serial.println(sensor.read());
 bool above=a>${esp ? 2800 : 700};
 digitalWrite(${relay},above);arm.write(above?135:45);
 delay(150);
}`;
    await load({ mode: "iot", parts, wires, code, libraries: "" });
    await monitor.filter({ hasText: "cm=64" }).waitFor();
    await el('[data-row="0"]').filter({ hasText: "MaxModify" }).waitFor();
    await el('[data-row="1"]').filter({ hasText: "LCD 16x2" }).waitFor();
    await el('[data-angle="45"]').waitFor();
    assert.equal(await el("[data-part=led]").getAttribute("data-on"), "false");
    assert.match(await monitor.innerText(), esp ? /A=204\d/ : /A=51[12]/);
    await el("[data-part=pot]").click();
    await el('input[aria-label="Adjust input"]').fill("88");
    await el('[data-angle="135"]').waitFor();
    await el("[data-part=led][data-on=true]").waitFor();
    await el("[data-part=sonar]").click();
    await el('input[aria-label="Adjust input"]').fill("147");
    await monitor.filter({ hasText: "cm=147" }).waitFor();
    await stop();
    console.log(board, "LCD, ADC, HC-SR04, Servo, relay NO and LED passed");
    parts.splice(1);
    wires.length = 0;
    for (const kind of ["dht11", "dht22"]) {
      add(kind, 430, 0);
      add("bread", 100, 350);
      wire(v, "bread.+2");
      wire("bread.+10", kind + ".VCC");
      wire(g, kind + ".GND");
      wire(io(data), "bread.A2");
      wire("bread.E2", kind + ".DAT");
      await load({
        mode: "iot",
        parts,
        wires,
        code: `#include <DHT.h>
 DHT sensor(${data},${kind.toUpperCase()});
 void setup(){Serial.begin(9600);sensor.begin();}
 void loop(){Serial.println(sensor.readTemperature());delay(2100);}`,
        libraries: "",
      });
      await monitor.filter({ hasText: "25.00" }).waitFor();
      await stop();
      console.log(board, kind, "via breadboard passed");
      parts.splice(1);
      wires.length = 0;
    }
    add("res", 500, 0, "220");
    add("led", 600, 150);
    add("button", 250, 350);
    const drive = esp ? 23 : 3,
      key = esp ? 27 : 7;
    wire(io(drive), "res.1");
    wire("res.2", "led.A");
    wire("led.K", g);
    wire("button.1", io(key));
    wire("button.2", g);
    await load({
      mode: "iot",
      parts,
      wires,
      code: `void setup(){pinMode(${key},INPUT_PULLUP);pinMode(${drive},OUTPUT);}
 void loop(){if(digitalRead(${key}))analogWrite(${drive},128);else digitalWrite(${drive},LOW);delay(10);}`,
      libraries: "",
    });
    await p.waitForFunction(() => {
      const v = +document.querySelector("[data-part=led]").dataset.brightness;
      return v > 0.4 && v < 0.6;
    });
    await el("[data-part=button]").hover();
    await p.mouse.down();
    await el("[data-part=led][data-on=false]").waitFor();
    await p.mouse.up();
    await el("[data-part=led][data-on=true]").waitFor();
    await stop();
    console.log(board, "button and PWM LED passed");
  }
} catch (e) {
  console.log(
    await el(".status").innerText(),
    (await monitor.innerText()).slice(-600),
  );
  throw e;
} finally {
  await browser.close();
  await server?.close();
}
