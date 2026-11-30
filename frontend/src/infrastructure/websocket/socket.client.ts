'use client';

import { io, type Socket } from 'socket.io-client';
import {
  CLIENT_SOCKET_EVENTS,
  type RealtimeEventName,
  type RealtimeEventPayload,
} from './socket.events';

export type SocketConnectionStatus = 'connected' | 'connecting' | 'disconnected';

export interface SocketSnapshot {
  status: SocketConnectionStatus;
  disconnectedSince: number | null;
}

const SOCKET_ORIGIN = process.env.NEXT_PUBLIC_API_ORIGIN ?? 'http://localhost:4000';

class SocketClientManager {
  private socket: Socket | null = null;
  private token: string | null = null;
  private hasConnectedOnce = false;
  private snapshot: SocketSnapshot = {
    status: 'disconnected',
    disconnectedSince: null,
  };
  private readonly listeners = new Set<() => void>();
  private readonly reconnectListeners = new Set<() => void>();

  private ensureSocket(): Socket {
    if (this.socket) {
      return this.socket;
    }

    const socket = io(`${SOCKET_ORIGIN}/realtime`, {
      autoConnect: false,
      withCredentials: true,
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 15000,
      randomizationFactor: 0.4,
      auth: (cb) => {
        cb({ token: this.token });
      },
    });

    socket.on('connect', () => {
      const wasReconnect = this.hasConnectedOnce;
      this.hasConnectedOnce = true;
      this.updateSnapshot({
        status: 'connected',
        disconnectedSince: null,
      });
      if (wasReconnect) {
        const jitterMs = Math.floor(Math.random() * 1500);
        window.setTimeout(() => {
          this.reconnectListeners.forEach((fn) => fn());
        }, jitterMs);
      }
    });

    socket.on('disconnect', () => {
      this.updateSnapshot({
        status: 'disconnected',
        disconnectedSince: this.snapshot.disconnectedSince ?? Date.now(),
      });
    });

    socket.io.on('reconnect_attempt', () => {
      this.updateSnapshot({
        status: 'connecting',
        disconnectedSince: this.snapshot.disconnectedSince ?? Date.now(),
      });
    });

    socket.on('connect_error', () => {
      this.updateSnapshot({
        status: 'disconnected',
        disconnectedSince: this.snapshot.disconnectedSince ?? Date.now(),
      });
    });

    this.socket = socket;
    return socket;
  }

  private updateSnapshot(next: SocketSnapshot): void {
    if (
      this.snapshot.status === next.status &&
      this.snapshot.disconnectedSince === next.disconnectedSince
    ) {
      return;
    }
    this.snapshot = next;
    this.listeners.forEach((fn) => fn());
  }

  connect(token: string): void {
    const tokenChanged = this.token !== token;
    this.token = token;
    const socket = this.ensureSocket();

    if (!socket.connected) {
      this.updateSnapshot({
        status: 'connecting',
        disconnectedSince: this.snapshot.disconnectedSince,
      });
      socket.connect();
    } else if (tokenChanged) {
      socket.disconnect().connect();
    }
  }

  disconnect(): void {
    this.token = null;
    this.hasConnectedOnce = false;
    if (this.socket) {
      this.socket.disconnect();
    }
    this.updateSnapshot({
      status: 'disconnected',
      disconnectedSince: null,
    });
  }

  retry(): void {
    if (!this.token) return;
    const socket = this.ensureSocket();
    this.updateSnapshot({
      status: 'connecting',
      disconnectedSince: this.snapshot.disconnectedSince,
    });
    if (socket.connected) {
      socket.disconnect();
    }
    socket.connect();
  }

  getSnapshot = (): SocketSnapshot => {
    return this.snapshot;
  };

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  onReconnect(listener: () => void): () => void {
    this.reconnectListeners.add(listener);
    return () => {
      this.reconnectListeners.delete(listener);
    };
  }

  on<K extends RealtimeEventName>(
    event: K,
    handler: (payload: RealtimeEventPayload<K>) => void,
  ): () => void {
    const socket = this.ensureSocket();
    const listener = (payload: RealtimeEventPayload<K>): void => {
      handler(payload);
    };
    socket.on(event as string, listener);
    return () => {
      socket.off(event as string, listener);
    };
  }

  subscribeCase(caseId: string): Promise<{ ok: boolean; error?: string }> {
    const socket = this.ensureSocket();
    return socket.emitWithAck(CLIENT_SOCKET_EVENTS.SubscribeCase, { caseId });
  }

  subscribeCamera(cameraId: string): Promise<{ ok: boolean; error?: string }> {
    const socket = this.ensureSocket();
    return socket.emitWithAck(CLIENT_SOCKET_EVENTS.SubscribeCamera, { cameraId });
  }

  unsubscribe(room: string): Promise<{ ok: boolean; error?: string }> {
    const socket = this.ensureSocket();
    return socket.emitWithAck(CLIENT_SOCKET_EVENTS.Unsubscribe, { room });
  }
}

export const socketClient = new SocketClientManager();
