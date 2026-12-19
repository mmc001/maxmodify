# MaxModify

[IoT workspace](https://mmc001.github.io/maxmodify/#/iot) · [Electrical control workspace](https://mmc001.github.io/maxmodify/#/electrical)

MaxModify is a static React, TypeScript and Vite application. Circuit edits, DC calculations, source files and captures stay in the browser.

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

Arduino execution and serial I/O are unavailable. The IoT workspace edits wiring and code only. [AVR8js](https://github.com/wokwi/avr8js) accepts compiled AVR machine code. An entirely local implementation would need an AVR compiler and linker running in the browser, Arduino core and library assets, and an adapter between emulated pins, peripheral models and the net graph. [Arduino CLI](https://github.com/arduino/arduino-cli) is a native development tool. No remote compiler, fake output or server dependency is used.

## Files and captures

IndexedDB holds one current project per workspace in this browser. **Save Project** or **Ctrl+S** exports a JSON copy. Export before creating or opening another project. Open JSON files in the matching workspace. PNG captures the entire circuit. Record Video captures the circuit for up to ten seconds in WebM on supported browsers. Keep the tab active while recording.

## Development

Use Node.js 24 and npm. Run `npm ci`, then `npm run dev` and open the printed URL including `/maxmodify/`.

Run `npm run lint`, `npm run build`, and `node smoke.mjs --video`. The tests launch Microsoft Edge through Playwright by default. Set BROWSER_CHANNEL to chrome to use Google Chrome. Run `node smoke.mjs --live` to verify the deployed version in an isolated browser context.

The GitHub Actions workflow publishes dist to Pages on pushes to main. The hash routes use the same static entry point.
