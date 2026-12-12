import { events } from '../core/Events';
import type { InputManager, RemoteInputState } from '../core/Input';

export interface ControllerLink {
  status: 'offline' | 'connecting' | 'connected';
  token: string;
  pairingUrl: string;
  qrSvgUrl: string;
  connect(): void;
  prepare(): Promise<void>;
  disconnect(): void;
  sendTestInput(state: RemoteInputState): void;
}

const DEFAULT_PORT = 3000;

/**
 * Browser-side half of the wireless controller. It talks to the local Node
 * server over WebSocket; the server validates tokens and forwards only
 * validated input states. The desktop never exposes arbitrary commands.
 */
export class ControllerClient implements ControllerLink {
  status: 'offline' | 'connecting' | 'connected' = 'offline';
  token = '';
  pairingUrl = '';
  qrSvgUrl = '';
  private socket: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private attempts = 0;
  private readonly input: InputManager;
  private port: number;

  constructor(input: InputManager, port = DEFAULT_PORT) {
    this.input = input;
    this.port = port;
  }

  get serverBase(): string {
    const host = window.location.hostname || 'localhost';
    return `http://${host}:${this.port}`;
  }

  async prepare() {
    try {
      const info = await fetch(`${this.serverBase}/api/info`).then((r) => r.json());
      const port = info?.port ?? this.port;
      this.port = port;
      const pair = await fetch(`${this.serverBase}/api/pair/new`, { method: 'POST' }).then((r) => r.json());
      this.token = pair?.token ?? '';
      const lanUrl = info?.lanUrls?.[0]?.url ?? `${this.serverBase}`;
      this.pairingUrl = `${lanUrl.replace(/\/$/, '')}/controller?token=${encodeURIComponent(this.token)}`;
      this.qrSvgUrl = `${this.serverBase}/api/qr.svg?url=${encodeURIComponent(this.pairingUrl)}`;
    } catch (error) {
      console.warn('[controller] server unavailable', error);
      this.token = '';
    }
    this.connect();
  }

  connect() {
    this.disconnect();
    if (!this.token) return;
    this.setStatus('connecting');
    const scheme = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const url = `${scheme}://${window.location.hostname}:${this.port}/ws?token=${encodeURIComponent(this.token)}&role=desktop`;
    try {
      this.socket = new WebSocket(url);
    } catch {
      this.scheduleReconnect();
      return;
    }
    this.socket.onopen = () => {
      this.attempts = 0;
    };
    this.socket.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        if (message.type === 'phone-connected') {
          this.setStatus('connected');
          events.emit('controller:phone-connected', {});
        } else if (message.type === 'phone-disconnected') {
          this.setStatus('connecting');
          events.emit('controller:phone-disconnected', {});
        } else if (message.type === 'input') {
          this.input.applyRemoteState(message.state ?? null);
          events.emit('controller:input', message.state ?? { buttons: [], move: { x: 0, y: 0 } });
        }
      } catch {
        // Ignore malformed frames; the server already validates them.
      }
    };
    this.socket.onclose = () => {
      this.setStatus('offline');
      this.scheduleReconnect();
    };
    this.socket.onerror = () => {
      this.socket?.close();
    };
  }

  private scheduleReconnect() {
    if (this.reconnectTimer !== null) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.attempts += 1;
      if (this.attempts < 6) this.connect();
    }, 2500);
  }

  disconnect() {
    if (this.socket) {
      this.socket.onclose = null;
      this.socket.close();
      this.socket = null;
    }
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  sendTestInput(state: RemoteInputState) {
    this.input.applyRemoteState(state);
  }

  private setStatus(status: ControllerLink['status']) {
    this.status = status;
    events.emit('controller:status', { status });
  }
}
