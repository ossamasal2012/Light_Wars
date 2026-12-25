import express from 'express';
import http from 'http';
import path from 'path';
import {fileURLToPath} from 'url';
import {WebSocket, WebSocketServer} from 'ws';
import {applyShieldAndHealthDamage} from './src/game/rules';
import type {MultiplayerPlayer, RoomState, TeamId} from './src/game/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ServerRoom {
  code: string;
  mode: 'ffa' | 'teams';
  maxPlayers: number;
  status: 'waiting' | 'countdown' | 'active' | 'ended';
  countdownSec: number;
  timeRemainingSec: number;
  targetScore: number;
  alphaScore: number;
  bravoScore: number;
  winnerLabel: string | null;
  players: Map<string, MultiplayerPlayer>;
  lastShotAt: Map<string, number>;
  lastHitAt: Map<string, number>;
  respawnAt: Map<string, number>;
}

const rooms = new Map<string, ServerRoom>();
const clientMeta = new Map<WebSocket, {playerId: string; roomCode: string | null}>();

function makeRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'LW';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? makeRoomCode() : code;
}

function serializeRoom(room: ServerRoom): RoomState {
  return {
    code: room.code,
    mode: room.mode,
    maxPlayers: room.maxPlayers,
    status: room.status,
    countdownSec: room.countdownSec,
    timeRemainingSec: room.timeRemainingSec,
    targetScore: room.targetScore,
    alphaScore: room.alphaScore,
    bravoScore: room.bravoScore,
    winnerLabel: room.winnerLabel,
    players: Array.from(room.players.values()),
  };
}

function sendJson(ws: WebSocket, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function getOpenRoomDirectory() {
  return Array.from(rooms.values())
    .filter((room) => room.status === 'waiting' && room.players.size < room.maxPlayers)
    .map((room) => ({
      code: room.code,
      mode: room.mode,
      playerCount: room.players.size,
      maxPlayers: room.maxPlayers,
      status: 'waiting' as const,
    }))
    .sort((a, b) => a.code.localeCompare(b.code));
}

function sendRoomDirectory(ws: WebSocket) {
  sendJson(ws, {type: 'room:list', rooms: getOpenRoomDirectory()});
}

function broadcastRoomDirectory() {
  const payload = {type: 'room:list', rooms: getOpenRoomDirectory()};
  for (const ws of clientMeta.keys()) sendJson(ws, payload);
}

function broadcastToRoom(roomCode: string, payload: unknown, exclude?: WebSocket) {
  const serialized = JSON.stringify(payload);
  for (const [ws, meta] of clientMeta.entries()) {
    if (meta.roomCode === roomCode && ws !== exclude && ws.readyState === WebSocket.OPEN) {
      ws.send(serialized);
    }
  }
}

function pickBalancedTeam(room: ServerRoom): TeamId {
  if (room.mode === 'ffa') return 'none';
  let alpha = 0;
  let bravo = 0;
  for (const p of room.players.values()) {
    if (p.team === 'alpha') alpha++;
    else if (p.team === 'bravo') bravo++;
  }
  return alpha <= bravo ? 'alpha' : 'bravo';
}

function resetPlayersForMatch(room: ServerRoom) {
  room.alphaScore = 0;
  room.bravoScore = 0;
  room.winnerLabel = null;
  room.timeRemainingSec = 180;
  room.targetScore = room.mode === 'ffa' ? 12 : 20;
  for (const player of room.players.values()) {
    player.health = 100;
    player.maxHealth = 100;
    player.shield = 50;
    player.maxShield = 50;
    player.kills = 0;
    player.deaths = 0;
    player.score = 0;
    player.alive = true;
    player.inCover = false;
  }
  room.respawnAt.clear();
  room.lastHitAt.clear();
}

function endMatch(room: ServerRoom, reasonLabel?: string) {
  room.status = 'ended';
  if (reasonLabel) {
    room.winnerLabel = reasonLabel;
  } else if (room.mode === 'teams') {
    if (room.alphaScore > room.bravoScore) room.winnerLabel = 'ALPHA SQUAD VICTORY';
    else if (room.bravoScore > room.alphaScore) room.winnerLabel = 'BRAVO SQUAD VICTORY';
    else room.winnerLabel = 'SQUAD DRAW';
  } else {
    const sorted = Array.from(room.players.values()).sort((a, b) => b.score - a.score);
    room.winnerLabel = sorted[0] ? `${sorted[0].callsign} WINS` : 'MATCH COMPLETE';
  }
  broadcastToRoom(room.code, {type: 'room:state', room: serializeRoom(room)});
  broadcastToRoom(room.code, {type: 'match:ended', room: serializeRoom(room)});
}

function leaveCurrentRoom(ws: WebSocket) {
  const meta = clientMeta.get(ws);
  if (!meta || !meta.roomCode) return;
  const room = rooms.get(meta.roomCode);
  const oldCode = meta.roomCode;
  meta.roomCode = null;
  if (!room) return;

  const leaving = room.players.get(meta.playerId);
  room.players.delete(meta.playerId);
  room.lastHitAt.delete(meta.playerId);
  room.lastShotAt.delete(meta.playerId);
  room.respawnAt.delete(meta.playerId);

  if (room.players.size === 0) {
    rooms.delete(oldCode);
    broadcastRoomDirectory();
    return;
  }

  if (leaving?.isHost) {
    const nextHost = room.players.values().next().value;
    if (nextHost) nextHost.isHost = true;
  }

  broadcastToRoom(oldCode, {type: 'room:state', room: serializeRoom(room)});
  broadcastRoomDirectory();
}

async function startServer() {
  const app = express();
  app.use(express.json());

  // CORS headers so native Android Capacitor WebView or external mobile clients can reach /api
  app.use((_req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ok: true, rooms: rooms.size, uptimeSec: Math.round(process.uptime())});
  });

  app.get('/api/rooms/:code', (req, res) => {
    const code = String(req.params.code || '').toUpperCase().trim();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({error: 'Room not found'});
      return;
    }
    res.json({
      code: room.code,
      mode: room.mode,
      playerCount: room.players.size,
      maxPlayers: room.maxPlayers,
      status: room.status,
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({server, path: '/ws'});

  wss.on('connection', (ws) => {
    const playerId = `p_${Math.random().toString(36).slice(2, 10)}`;
    clientMeta.set(ws, {playerId, roomCode: null});
    sendJson(ws, {type: 'session:welcome', playerId});
    sendRoomDirectory(ws);

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      const meta = clientMeta.get(ws);
      if (!meta) return;
      const type = String(msg.type || '');

      if (type === 'room:list') {
        sendRoomDirectory(ws);
        return;
      }

      if (type === 'room:create') {
        leaveCurrentRoom(ws);
        const mode = msg.mode === 'teams' ? 'teams' : 'ffa';
        const callsign = String(msg.callsign || 'Striker').trim().slice(0, 18) || 'Striker';
        const chassisId = String(msg.chassisId || 'viper');
        const beamColorHex = String(msg.beamColorHex || '#22D3EE');
        const code = makeRoomCode();

        const hostPlayer: MultiplayerPlayer = {
          id: meta.playerId,
          callsign,
          team: mode === 'teams' ? 'alpha' : 'none',
          isHost: true,
          ready: true,
          health: 100,
          maxHealth: 100,
          shield: 50,
          maxShield: 50,
          kills: 0,
          deaths: 0,
          score: 0,
          alive: true,
          inCover: false,
          headingDeg: 0,
          pitchDeg: 0,
          chassisId,
          beamColorHex,
        };

        const room: ServerRoom = {
          code,
          mode,
          maxPlayers: mode === 'teams' ? 6 : 4,
          status: 'waiting',
          countdownSec: 0,
          timeRemainingSec: 180,
          targetScore: mode === 'teams' ? 20 : 12,
          alphaScore: 0,
          bravoScore: 0,
          winnerLabel: null,
          players: new Map([[meta.playerId, hostPlayer]]),
          lastShotAt: new Map(),
          lastHitAt: new Map(),
          respawnAt: new Map(),
        };

        rooms.set(code, room);
        meta.roomCode = code;
        sendJson(ws, {type: 'room:state', room: serializeRoom(room)});
        broadcastRoomDirectory();
        return;
      }

      if (type === 'room:join') {
        const code = String(msg.code || '').toUpperCase().trim();
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, {type: 'room:error', message: 'Room code not found.'});
          return;
        }
        if (room.players.size >= room.maxPlayers && !room.players.has(meta.playerId)) {
          sendJson(ws, {type: 'room:error', message: 'Room is full.'});
          return;
        }
        leaveCurrentRoom(ws);

        const callsign = String(msg.callsign || 'Agent').trim().slice(0, 18) || 'Agent';
        const player: MultiplayerPlayer = {
          id: meta.playerId,
          callsign,
          team: pickBalancedTeam(room),
          isHost: false,
          ready: true,
          health: 100,
          maxHealth: 100,
          shield: 50,
          maxShield: 50,
          kills: 0,
          deaths: 0,
          score: 0,
          alive: true,
          inCover: false,
          headingDeg: 180,
          pitchDeg: 0,
          chassisId: String(msg.chassisId || 'viper'),
          beamColorHex: String(msg.beamColorHex || '#22D3EE'),
        };

        room.players.set(meta.playerId, player);
        meta.roomCode = code;
        broadcastToRoom(code, {type: 'room:state', room: serializeRoom(room)});
        broadcastRoomDirectory();
        return;
      }

      if (type === 'room:leave') {
        leaveCurrentRoom(ws);
        sendJson(ws, {type: 'room:left'});
        return;
      }

      if (!meta.roomCode) return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;
      const player = room.players.get(meta.playerId);
      if (!player) return;

      if (type === 'room:switch_team' && room.mode === 'teams' && room.status === 'waiting') {
        player.team = player.team === 'alpha' ? 'bravo' : 'alpha';
        broadcastToRoom(room.code, {type: 'room:state', room: serializeRoom(room)});
        return;
      }

      if (type === 'room:ready' && room.status === 'waiting') {
        player.ready = Boolean(msg.ready);
        broadcastToRoom(room.code, {type: 'room:state', room: serializeRoom(room)});
        return;
      }

      if (type === 'room:start' && player.isHost) {
        resetPlayersForMatch(room);
        room.status = 'countdown';
        room.countdownSec = 3;
        broadcastToRoom(room.code, {type: 'room:state', room: serializeRoom(room)});
        return;
      }

      if (type === 'player:telemetry') {
        if (typeof msg.headingDeg === 'number') player.headingDeg = msg.headingDeg;
        if (typeof msg.pitchDeg === 'number') player.pitchDeg = msg.pitchDeg;
        if (typeof msg.inCover === 'boolean') player.inCover = msg.inCover;
        if (typeof msg.chassisId === 'string') player.chassisId = msg.chassisId;
        if (typeof msg.beamColorHex === 'string') player.beamColorHex = msg.beamColorHex;
        broadcastToRoom(
          room.code,
          {
            type: 'player:telemetry',
            playerId: player.id,
            headingDeg: player.headingDeg,
            pitchDeg: player.pitchDeg,
            inCover: player.inCover,
          },
          ws,
        );
        return;
      }

      if (type === 'combat:shoot' && room.status === 'active' && player.alive) {
        const now = Date.now();
        const last = room.lastShotAt.get(player.id) ?? 0;
        if (now - last < 75) return; // basic rate guard
        room.lastShotAt.set(player.id, now);

        const targetId = typeof msg.targetPlayerId === 'string' ? msg.targetPlayerId : null;
        const damage = Math.min(85, Math.max(5, Number(msg.damage) || 22));
        const shieldBreakMult = Math.min(2.2, Math.max(0.8, Number(msg.shieldBreakMult) || 1.0));
        const isHeadshot = Boolean(msg.isHeadshot);

        broadcastToRoom(
          room.code,
          {
            type: 'combat:beam',
            shooterId: player.id,
            beamColorHex: player.beamColorHex,
            targetId,
          },
          ws,
        );

        if (targetId && room.players.has(targetId) && targetId !== player.id) {
          const victim = room.players.get(targetId)!;
          if (!victim.alive) return;
          if (room.mode === 'teams' && victim.team === player.team) return;

          const effectiveDamage = isHeadshot ? Math.round(damage * 1.45) : damage;
          const result = applyShieldAndHealthDamage(
            {
              health: victim.health,
              shield: victim.shield,
              maxHealth: victim.maxHealth,
              maxShield: victim.maxShield,
            },
            effectiveDamage,
            shieldBreakMult,
          );

          victim.health = result.health;
          victim.shield = result.shield;
          room.lastHitAt.set(victim.id, now);

          if (result.eliminated) {
            victim.alive = false;
            victim.deaths += 1;
            player.kills += 1;
            player.score += isHeadshot ? 150 : 100;
            room.respawnAt.set(victim.id, now + 3000);

            if (room.mode === 'teams') {
              if (player.team === 'alpha') room.alphaScore += 1;
              else if (player.team === 'bravo') room.bravoScore += 1;
            }

            broadcastToRoom(room.code, {
              type: 'combat:elim',
              killerId: player.id,
              killerName: player.callsign,
              victimId: victim.id,
              victimName: victim.callsign,
              isHeadshot,
            });

            if (room.mode === 'ffa' && player.kills >= room.targetScore) {
              endMatch(room, `${player.callsign} WINS`);
              return;
            }
            if (
              room.mode === 'teams' &&
              (room.alphaScore >= room.targetScore || room.bravoScore >= room.targetScore)
            ) {
              endMatch(room);
              return;
            }
          } else {
            player.score += 15;
            broadcastToRoom(room.code, {
              type: 'combat:hit',
              attackerId: player.id,
              victimId: victim.id,
              damage: effectiveDamage,
              shieldBrokenNow: result.shieldBrokenNow,
              victimHealth: victim.health,
              victimShield: victim.shield,
            });
          }

          broadcastToRoom(room.code, {type: 'room:state', room: serializeRoom(room)});
        }
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom(ws);
      clientMeta.delete(ws);
    });
  });

  // Authoritative 1Hz match ticker (countdown, timer, respawns, cover shield regen)
  setInterval(() => {
    const now = Date.now();
    for (const room of rooms.values()) {
      if (room.status === 'countdown') {
        room.countdownSec -= 1;
        if (room.countdownSec <= 0) {
          room.status = 'active';
          room.countdownSec = 0;
          broadcastRoomDirectory();
        }
        broadcastToRoom(room.code, {type: 'room:state', room: serializeRoom(room)});
        continue;
      }

      if (room.status === 'active') {
        let changed = false;
        room.timeRemainingSec = Math.max(0, room.timeRemainingSec - 1);
        changed = true;

        for (const player of room.players.values()) {
          if (!player.alive) {
            const readyAt = room.respawnAt.get(player.id) ?? 0;
            if (now >= readyAt) {
              player.alive = true;
              player.health = player.maxHealth;
              player.shield = player.maxShield;
              room.respawnAt.delete(player.id);
              changed = true;
            }
          } else {
            const lastHit = room.lastHitAt.get(player.id) ?? 0;
            const elapsedSec = (now - lastHit) / 1000;
            const regenDelay = player.inCover ? 1.2 : 3.5;
            if (elapsedSec >= regenDelay && player.shield < player.maxShield) {
              player.shield = Math.min(
                player.maxShield,
                player.shield + (player.inCover ? 18 : 8),
              );
              changed = true;
            }
          }
        }

        if (room.timeRemainingSec <= 0) {
          endMatch(room);
        } else if (changed) {
          broadcastToRoom(room.code, {type: 'room:state', room: serializeRoom(room)});
        }
      }
    }
  }, 1000);

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Light Wars AR server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Light Wars AR server:', err);
  process.exit(1);
});
