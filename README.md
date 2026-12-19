# MaxModify

[IoT workspace](https://mmc001.github.io/maxmodify/#/iot) · [Electrical control workspace](https://mmc001.github.io/maxmodify/#/electrical)

MaxModify is a static React, TypeScript and Vite application. Circuit edits, Arduino compilation, AVR execution, DC calculations, source files and captures stay in the browser.

## Wiring

1. Choose **Add Component** or press **A**. Search by device name and select a result. Drag its body to position it.
2. Choose a color, click a terminal, then click the destination terminal. Click empty space along the way to set routing points. Escape cancels a pending wire. Only connections at named terminals join electrically. Crossing lines are independent.
3. Click a wire to recolor or delete it. Select a device to edit its label and value, or to set its LED or lamp color. Press **R** to rotate and **Delete** to remove. Removing a device also removes its wires.
4. Drag empty space to pan. Shift-drag also pans over devices. Scroll to zoom around the pointer. **F** fits the circuit. Right-click for contextual tools. Use **Ctrl+Z** and **Ctrl+Y** for circuit history.

Wire endpoints use stable component IDs and terminal names. Labels are independent of IDs. The renderer computes orthogonal paths around equipment when possible. Crowded layouts may need manual waypoints or more space.

## Electrical control

Press **Run** after wiring. Hold a momentary button, or click a selector, breaker, emergency stop or overload to toggle it. **Stop** clears operating states and unlocks editing.

The solver groups connected terminals into electrical nets. It tests each coil and lamp against the positive and return nets of the same DC supply and updates contacts until stable. Coil inputs are A1 and A2. Lamp inputs are X1 and X2. Use the positive supply on the first input. Set a separate auxiliary contact's value to the controlling device ID, for example `km1`. Terminal blocks pair 1–5, 2–6, 3–7 and 4–8.

### Try a holding circuit

Place a DC supply, an NC button, an NO button, a magnetic contactor and a pilot lamp. Connect these terminals in the editor.

| From | To |
| --- | --- |
| dc1.+24V | nc1.21 |
| nc1.22 | no1.13 |
| no1.14 | km1.A1 |
| km1.A2 | dc1.0V |
| km1.13 | no1.13 |
| km1.14 | no1.14 |
| lamp1.X1 | km1.A1 |
| lamp1.X2 | dc1.0V |

Run, press the NO button and release. The contactor's 13–14 contact keeps the coil energized and the lamp illuminated. Press the NC button to break the holding circuit.

This is an idealized DC continuity model. AC sources, motors and timer relays support placement and wiring only. Overload trips are manual. The engine does not calculate currents, thermal behavior, timing, component ratings or motor physics. Use the workspace for learning only.

## IoT and code

Drag the split bar to resize Monaco or the Serial Monitor header to adjust its height. On narrow screens the code panel starts collapsed. Use the code icon to open it. Edit the Arduino C++ sketch and library list directly. For diagram JSON changes, choose **Apply** to validate and commit the graph before saving or leaving the editor.

### Choose one board per project

The board on the canvas selects the execution mode. Stop before rewiring. Existing project files remain editable.

- **Arduino Uno R3** uses AVR GCC and AVR8js.
- **ESP32 DevKit V1** uses an Arduino API compatibility layer. The same AVR toolchain executes the sketch with virtual channels assigned to the wired ESP32 GPIO numbers. Use 23 or D23 for GPIO23. Up to 20 GPIOs can be connected at once. GPIO34, 35, VP (36) and VN (39) are input-only. Unwired GPIOs have no external effect. The underlying CPU, integer sizes, timer allocation, memory limits and timing remain AVR. Native Xtensa firmware, ESP-IDF, networking, Bluetooth, FreeRTOS and ESP-specific PWM APIs are outside this mode.

| Component | How to use it in MaxModify |
| --- | --- |
| LED, resistor | Wire a series branch. Use digitalWrite or analogWrite. Fast digital pulses are averaged over display frames. PWM uses the available AVR timer channels. |
| Breadboard, button | Rows A-E and F-J are separate at each index. Rails run lengthwise. Use INPUT_PULLUP and hold a push button to close it. |
| Potentiometer | OUT to Uno A0-A5 or ESP32 GPIO32-35, VP or VN. Use analogRead. ESP mode rescales the 10-bit reading to 0-4095. |
| DHT11, DHT22 | Use DHT.h or DHT_U.h as described below. |
| HC-SR04 | Connect TRIG and ECHO to separate pins. Send a 10 microsecond trigger and measure ECHO with pulseIn or use Ultrasonic.h and sensor.read(). |
| LCD 16x2 I2C | Use LiquidCrystal_I2C.h at 0x27 by default. SDA/SCL connect to Uno SDA/SCL or A4/A5, ESP GPIO21/22. Supports init, backlight, clear, setCursor, and print. |
| Servo | Use Servo.h or ESP32Servo.h and attach/write. The displayed angle follows the measured control pulse. |
| Relay module | IN controls COM-NC and COM-NO. Select active HIGH or LOW in properties. |

Select a potentiometer or HC-SR04 during Run to adjust its input. The model treats the board supply pins as a common logical source and does not simulate voltage compatibility. These are simulation instructions only.

The build includes the AVR implementation of [Servo 1.3.0](https://github.com/arduino-libraries/Servo/tree/1.3.0) with its license. The headers under devices provide small local implementations of the listed LCD, ultrasonic, and ESP Arduino APIs. They cover the operations above, not every function of third-party libraries.

### Run an Uno sketch

Place **one Arduino Uno R3**. Wire D3 to terminal 1 of a 220 ohm resistor, terminal 2 to LED A, and LED K to GND3. Enter this sketch and choose **Run**. Use **Stop** to terminate the worker and clear the outputs. Edits to the sketch take effect on the next run.

```cpp
const int LED_PIN = 3;
void setup() {
  Serial.begin(9600);
  pinMode(LED_PIN, OUTPUT);
}
void loop() {
  digitalWrite(LED_PIN, HIGH);
  Serial.println(millis());
  delay(1000);
  digitalWrite(LED_PIN, LOW);
  delay(1000);
}
```

The first run downloads about 6 MB of static compiler files. A Web Worker runs AVR GCC 7.3.0 in WebAssembly with Arduino AVR core 1.8.8 and passes the resulting Intel HEX to a separate [AVR8js](https://github.com/wokwi/avr8js) worker. The browser executes ATmega328P instructions with a 16 MHz target clock. Timing can lag on slower devices and in background tabs. No sketch is sent to a server. A modern browser with module workers, WebAssembly and gzip DecompressionStream is required.

- The compiler supports Arduino C++ sketches with setup, loop, functions, constants, arithmetic, branches, loops, millis, delay and digital I/O. Serial.begin, print and println use the emulated USART. The monitor keeps the latest 8192 characters. There is no serial input.
- GPIO D0 through D13, the 5V rail, GND, GND2 and GND3, resistors, LEDs, push buttons and breadboard strips participate in the digital model. Buttons join pins 1 and 3 on one side and 2 and 4 on the other. Press to connect both sides. Floating inputs default low. Internal pull-ups are modeled as weak sources.
- The solver uses the lowest series resistance path to each rail and estimates relative brightness for individual LED branches. It suppresses unprotected LEDs and stops on direct opposing outputs. This is an approximation for digital circuits. It does not solve analog networks, parallel current sharing, LED chains, arbitrary analog electronics or device physics.
- Only one sketch file is compiled. The bundled DHT libraries are always available. libraries.txt is optional and does not install arbitrary packages. Compilation and link errors appear in the monitor. Successful compilation alone does not imply support for every hardware peripheral.

### DHT11 and DHT22

Add a DHT11 or DHT22, connect VCC to the simulated board supply and GND to board ground and DAT to one digital pin. Leave NC open. Select the sensor before running to set temperature and humidity (defaults are 25 C and 60%). The simulated module includes a pull-up. Match the pin number and sensor type in the sketch to the wiring.

```cpp
#include <DHT.h>
DHT sensor(2, DHT22);
void setup() {
  Serial.begin(9600);
  sensor.begin();
}
void loop() {
  Serial.println(sensor.readTemperature());
  Serial.println(sensor.readHumidity());
  delay(2100);
}
```

No libraries.txt entries are needed. The build compiles the vendored sources of [Adafruit DHT sensor library 1.4.7](https://github.com/adafruit/DHT-sensor-library/tree/1.4.7) and [Adafruit Unified Sensor 1.2.0](https://github.com/adafruit/Adafruit_Sensor/tree/1.2.0) into the AVR archive. Their original license files are included in vendor and published under avr/LICENSES. The libraries decode simulated data pulses and checksum on the wired input. Both DHT.h and DHT_U.h are tested with `node uno-test.mjs --dht`.

### Compiler distribution

The build packages [@silinx/avr-gcc 0.1.0](https://www.npmjs.com/package/@silinx/avr-gcc/v/0.1.0) as a separate compiler worker. Unmodified compiler JavaScript sources are published under [avr/src](https://mmc001.github.io/maxmodify/avr/src/index.js) and available in the npm package under [AGPL-3.0-only](https://www.gnu.org/licenses/agpl-3.0.html). See the [toolchain source and license information](https://mmc001.github.io/maxmodify/avr/LICENSES/SOURCES.md) and [AVR8js license](https://mmc001.github.io/maxmodify/avr/LICENSES/avr8js.txt). The compiler loader initializes its own packaged Emscripten tools. User text is exclusively supplied as a sketch file in memory.

## Files and captures

IndexedDB holds one current project per workspace in this browser. **Save Project** or **Ctrl+S** exports a JSON copy. Export before creating or opening another project. Open JSON files in the matching workspace. PNG captures the entire circuit. Record Video captures the circuit for up to ten seconds in WebM on supported browsers. Keep the tab active while recording.

## Development

Use Node.js 24 and npm. Run `npm ci`, then `npm run dev` and open the printed URL including `/maxmodify/`.

Run `npm run lint`, `npm run build`, `node smoke.mjs --video`, `node uno-test.mjs`, and `node board-test.mjs`. Add `--live` to the Uno test for the deployed build. The tests launch Microsoft Edge through Playwright by default. Set BROWSER_CHANNEL to chrome to use Google Chrome. Run `node smoke.mjs --live` to verify the deployed version in an isolated browser context.

The GitHub Actions workflow publishes dist to Pages on pushes to main. The hash routes use the same static entry point.
