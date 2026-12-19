import express from 'express';
import cors from 'cors';
import http from 'node:http';
import { Server, matchMaker } from 'colyseus';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { WarZoneRoom, lookupRoomIdByCode } from './WarZoneRoom';

const PORT = Number(process.env.PORT || 2567);
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || '*';

const app = express();
app.use(cors({ origin: ALLOWED_ORIGIN === '*' ? true : ALLOWED_ORIGIN }));
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'chronicles-warzone-multiplayer',
    port: PORT,
    timestamp: new Date().toISOString(),
  });
});

// Resolve unique 6-character room invite code -> Colyseus roomId cleanly
app.get('/api/rooms/by-code/:code', (req, res) => {
  const code = String(req.params.code || '').toUpperCase().trim();
  const roomId = lookupRoomIdByCode(code);
  if (!roomId) {
    res.status(404).json({ ok: false, error: `No active match found for room code ${code}` });
    return;
  }
  res.json({ ok: true, roomId, code });
});

// List non-private public matchmaking rooms
app.get('/api/rooms/public', async (_req, res) => {
  try {
    const rooms = await matchMaker.query({ name: 'warzone_battle', private: false });
    res.json({ ok: true, rooms });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err) });
  }
});

const httpServer = http.createServer(app);
const gameServer = new Server({
  transport: new WebSocketTransport({ server: httpServer }),
});

gameServer.define('warzone_battle', WarZoneRoom);

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`⚔️ Chronicles War Zone Colyseus server listening on ws://localhost:${PORT}`);
});

