# Light Wars — Browser Game

Light Wars is a browser-based 3D laser-tag game. Open the website in a modern browser; no APK, Android project, or native installation is required.

## Website features

- 3D arena and solo drone mode.
- Online multiplayer rooms (FFA and teams) using a WebSocket match server.
- Equipment customization and Shaka Pass progression.
- Camera, touch, pointer, keyboard, and device-orientation browser APIs where supported by the browser and device.
- Player progress is stored in the browser's local storage.

## Live website

The GitHub Pages workflow publishes the site from the `main` branch:

https://ossamasal2012.github.io/Light_Wars/

Every push to `main` rebuilds and deploys the website automatically. The first deployment may take a few minutes to become available.

## Multiplayer server

The multiplayer server is a separate Node.js WebSocket service. The repository includes a Render Blueprint in `render.yaml` that deploys it in the Frankfurt region and exposes the health endpoint at `/api/health`.

### First-time server setup

1. Sign in to Render and choose **New → Blueprint**.
2. Connect this public repository: `ossamasal2012/Light_Wars`.
3. Review the service named `light-wars-ossama-match-server` and deploy it.
4. Its WebSocket address is `wss://light-wars-ossama-match-server.onrender.com/ws`.

The GitHub Pages build now uses this address by default. To use another host, add or change the repository Actions variable `VITE_WS_URL` to a `wss://.../ws` address.

The free Render instance can sleep after 15 minutes without incoming traffic and may take about a minute to wake. Its in-memory rooms are temporary and are cleared when the server restarts. Use a paid always-on instance and shared storage for a production service that needs consistent availability.

## Run locally

Requires Node.js 24 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000. The local Express server also exposes the WebSocket endpoint at `ws://localhost:3000/ws`.

## Build static website files

```bash
npm install
npm run build
npm run preview
```

The production website is generated in `dist/`.
