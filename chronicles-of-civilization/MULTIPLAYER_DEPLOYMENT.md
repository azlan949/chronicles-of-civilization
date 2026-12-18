# War Zone 1v1 Online Warfare — Colyseus Server Deployment Guide

## 1. Local Two-Device / Two-Browser Setup

The authoritative multiplayer server lives in `warzone-server/` (separate from the React/Vite frontend in `chronicles-of-civilization/`).

### Start the Colyseus Server
```powershell
cd warzone-server
cp .env.example .env
npm.cmd install
npm.cmd run build
npm.cmd run dev
```
The server starts on `http://localhost:2567` / `ws://localhost:2567`.
Health check: `GET http://localhost:2567/api/health`

### Start the Frontend
```powershell
cd chronicles-of-civilization
npm.cmd install
npm.cmd run dev -- --port 5173
```

Open **two separate browser windows or separate devices on the LAN**:
1. Player 1 opens **War Zone -> Online Warfare (1v1)** -> sets name & creates a Private Match -> copies the **6-character room code** (e.g. `X7K9P2`).
2. Player 2 opens **War Zone -> Online Warfare (1v1)** (setting the server URL to Player 1's LAN IP if on another device, e.g. `http://192.168.x.x:2567`) -> enters the room code -> clicks **Join Match**.

## 2. Environment Variables

### Server (`warzone-server/.env`)
```env
PORT=2567
ALLOWED_ORIGIN=https://your-frontend-domain.com
NODE_ENV=production
```

### Frontend (`chronicles-of-civilization/.env.production`)
```env
VITE_WARZONE_SERVER_URL=https://warzone-server.your-domain.com
```
> Note: Never commit `.env` files, private API keys, or production credentials to Git. Only commit `.env.example`.

## 3. Security & Privacy Guarantees (Server-Authoritative)

- Unsubmitted deployments, positions, formations, budgets, and commands are stored solely in private server memory (`WarZoneRoom.privateArmies`).
- During the `waiting` / `deployment` phase, Colyseus transmits `'private_army'` only to the owning client socket (`client.send`). No opponent unit data is included in shared state or broadcast messages.
- All unit spawns, moves, costs, eras, terrain obstacles, and West/East deployment zones are validated server-side before acceptance.
- During `combat`, the server computes line-of-sight visibility per side (`fogOfWarEnabled`) and strips unspotted enemy units from `'battle_snapshot'` packets before transmission.

## 4. Production Hosting Instructions

Because browser-only static hosting (GitHub Pages / Vercel static CDN) cannot run stateful WebSocket game rooms, deploy `warzone-server/` to a persistent Node.js host supporting WebSockets (`wss://`):
- Recommended hosts: **Fly.io**, **Railway**, **Render**, or a **VPS + Nginx/Caddy reverse proxy** (`Upgrade: websocket`).
- Configure `ALLOWED_ORIGIN` strictly to your deployed frontend origin (for the GitHub Pages site at `https://azlan949.github.io/chronicles-of-civilization/`, set `ALLOWED_ORIGIN=https://azlan949.github.io` — CORS origins omit the repository subpath).
- Set `VITE_WARZONE_SERVER_URL` to your deployed backend URL (e.g. `https://warzone-server.your-domain.com`) before building the frontend, or enter the server URL directly inside **War Zone → Online Warfare 1v1**. Single-player War Zone modes (**Historical War Archive**, **Historical War Replay**, and **Strategy Sandbox**) operate completely client-side and do not require `warzone-server`.
- Build and run with `npm run build && npm start` (listens on `process.env.PORT`).
