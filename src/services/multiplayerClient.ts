import type {RoomState} from '../game/types';

export interface PublicRoomSummary {
  code: string;
  mode: 'ffa' | 'teams';
  playerCount: number;
  maxPlayers: number;
  status: 'waiting';
}

export type ServerEvent =
  | {type: 'room:list'; rooms: PublicRoomSummary[]}
  | {type: 'session:welcome'; playerId: string}
  | {type: 'room:state'; room: RoomState}
  | {type: 'room:error'; message: string}
  | {type: 'room:left'}
  | {type: 'match:ended'; room: RoomState}
  | {
      type: 'player:telemetry';
      playerId: string;
      headingDeg: number;
      pitchDeg: number;
      inCover: boolean;
    }
  | {
      type: 'combat:beam';
      shooterId: string;
      beamColorHex: string;
      targetId: string | null;
    }
  | {
      type: 'combat:hit';
      attackerId: string;
      victimId: string;
      damage: number;
      shieldBrokenNow: boolean;
      victimHealth: number;
      victimShield: number;
    }
  | {
      type: 'combat:elim';
      killerId: string;
      killerName: string;
      victimId: string;
      victimName: string;
      isHeadshot: boolean;
    };

export function resolveDefaultWsUrl(): string {
  const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('lw_server_ws') : null;
  const isOldPreviewServer = Boolean(saved?.includes('ais-pre-qkohqd4qik7wmzqpjbviwp-370149822309'));
  if (isOldPreviewServer && typeof localStorage !== 'undefined') {
    localStorage.removeItem('lw_server_ws');
  }
  if (!isOldPreviewServer && saved && (saved.startsWith('ws://') || saved.startsWith('wss://'))) {
    return saved;
  }

  const envUrl = (import.meta as unknown as {env?: Record<string, string>}).env?.VITE_WS_URL;
  if (envUrl) return envUrl;

  if (typeof window !== 'undefined') {
    const {hostname, protocol, host} = window.location;

    // GitHub Pages is static hosting, so multiplayer must use an external server.
    if (hostname.endsWith('github.io')) {
      return 'wss://light-wars-ossama-match-server.onrender.com/ws';
    }

    // Local development serves the WebSocket endpoint from server.ts.
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return `ws://${host}/ws`;
    }

    // A self-hosted website may expose /ws on the same origin.
    const proto = protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${host}/ws`;
  }

  return 'wss://light-wars-ossama-match-server.onrender.com/ws';
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private listeners = new Set<(ev: ServerEvent) => void>();
  private statusListeners = new Set<(connected: boolean) => void>();
  public playerId: string | null = null;
  public connected = false;

  onEvent(cb: (ev: ServerEvent) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  onStatus(cb: (connected: boolean) => void): () => void {
    this.statusListeners.add(cb);
    cb(this.connected);
    return () => this.statusListeners.delete(cb);
  }

  connect(customUrl?: string): Promise<void> {
    const url = customUrl || resolveDefaultWsUrl();
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
      try {
        const ws = new WebSocket(url);
        this.ws = ws;
        let settled = false;

        const timer = window.setTimeout(() => {
          if (!settled) {
            settled = true;
            reject(new Error('Connection timeout'));
          }
        }, 75000);

        ws.onopen = () => {
          window.clearTimeout(timer);
          this.connected = true;
          this.statusListeners.forEach((cb) => cb(true));
          if (!settled) {
            settled = true;
            resolve();
          }
        };

        ws.onmessage = (event) => {
          try {
            const parsed = JSON.parse(String(event.data)) as ServerEvent;
            if (parsed.type === 'session:welcome') {
              this.playerId = parsed.playerId;
            }
            this.listeners.forEach((cb) => cb(parsed));
          } catch {
            // ignore malformed frame
          }
        };

        ws.onerror = () => {
          window.clearTimeout(timer);
          if (!settled) {
            settled = true;
            reject(new Error('WebSocket connection failed'));
          }
        };

        ws.onclose = () => {
          this.connected = false;
          this.statusListeners.forEach((cb) => cb(false));
          this.ws = null;
        };
      } catch (err) {
        reject(err);
      }
    });
  }

  send(payload: Record<string, unknown>) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  disconnect() {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.connected = false;
    this.statusListeners.forEach((cb) => cb(false));
  }
}

export const multiplayerClient = new MultiplayerClient();
