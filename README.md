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

GitHub Pages hosts static website files and does not run Node.js or WebSocket servers. The browser client therefore connects to the external WebSocket endpoint configured in `src/services/multiplayerClient.ts`.

To use a different backend, define the GitHub Actions repository variable `VITE_WS_URL` with a secure WebSocket URL ending in `/ws`. The deployment workflow passes this variable into the website build. For self-hosting, deploy `server.ts` to a Node.js host that supports persistent WebSocket connections.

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
