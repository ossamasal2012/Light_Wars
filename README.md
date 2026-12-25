# Light Wars AR — Laser Tag Party (Android & Web)

Augmented Reality Laser Tag Party game with **Solo Drones**, **Online Multiplayer Rooms (FFA up to 4P / Teams 3v3)**, **Build Your Blaster Gunsmith**, **Shaka Pass**, and **Capacitor Android APK** build support.

## Features
- **AR Camera + Computer Vision Target Lock**: Live rear-camera feed with silhouette & motion detection, plus an interactive 3D Holo Arena fallback.
- **Phone-as-a-Blaster**: Gyroscope & touch/mouse aiming, recoil, reload, Visor Shield cover-recharge mechanic, and Capacitor Haptics vibration.
- **Online Multiplayer Server (`server.ts`)**: Authoritative Express + WebSocket match server supporting private 6-character Room Codes, FFA & Teams 3v3, real-time hit registration, and respawns.
- **Modular Blaster Gunsmith**: 6 Blaster Chassis (`Viper`, `Onyx`, `Condor`, `Piranha`, `Mantis`, `Gepard`), Optics, Emitters, Grips, Lasers, Power Cells, Finishes, and Beam Colors.
- **Shaka Pass & Supply Drops**: Earn XP from every match to unlock tiers and open Supply Drops.

## Build Android APK Automatically via GitHub Actions
1. Push this repository to `https://github.com/ossamasal2012/Light_Wars`.
2. Open the **Actions** tab on GitHub — the **Build Light Wars AR Android APK** workflow runs automatically.
3. Download the compiled `LightWarsAR-debug.apk` artifact directly to your Android phone.

## Run Locally
```bash
npm install
npm run dev
```
Server runs on `http://localhost:3000` with WebSocket endpoint at `/ws`.
