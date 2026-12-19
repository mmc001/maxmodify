# MaxModify

[Open the simulation lab](https://mmc001.github.io/maxmodify/)

Two browser-only teaching demos built with React, TypeScript and Vite.

- **IoT Simulator** compares the sensor temperature with a configurable fan threshold.
- **Electrical Control Simulator** models start, stop, overload and manual reset in a motor holding circuit.

These simplified examples do not connect to hardware. All state stays in memory and resets when you close a demo.

## Local development

Use Node.js 24 and npm. Run `npm ci` and `npm run dev`. Open the printed URL including `/maxmodify/`.

Run `npm run lint` and `npm run build`. Run `node smoke.mjs` to test the production build with Microsoft Edge, or set BROWSER_CHANNEL to chrome for Google Chrome. Add `--live` to test the published site.

## Deployment

GitHub Actions builds on each push to main and publishes dist to GitHub Pages. The workflow also supports manual runs. The Vite base path matches the repository name.
