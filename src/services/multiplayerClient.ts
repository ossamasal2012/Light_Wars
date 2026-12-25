import type {RoomState} from '../game/types';

export type ServerEvent =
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
  if (saved && (saved.startsWith('ws://') || saved.startsWith('wss://'))) {
    return saved;
  }

  const envUrl = (import.meta as unknown as {env?: Record<string, string>}).env?.VITE_WS_URL;
  if (envUrl) return envUrl;

  if (typeof window !== 'undefined') {
    const {hostname, protocol, host} = window.location;

    // GitHub Pages serves static files only, so multiplayer uses the configured
    // external WebSocket server rather than trying to open /ws on github.io.
    if (hostname.endsWith('github.io')) {
      return 'wss://ais-pre-qkohqd4qik7wmzqpjbviwp-370149822309.europe-west2.run.app/ws';
    }

    // Local development runs the WebSocket server in server.ts on port 3000.
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return `ws://${host}/ws`;
    }

    // Self-hosted deployments can serve the WebSocket endpoint on the same origin.
    const proto = protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${host}/ws`;
  }

  return 'wss://ais-pre-qkohqd4qik7wmzqpjbviwp-370149822309.europe-west2.run.app/ws';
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
        }, 5500);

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
