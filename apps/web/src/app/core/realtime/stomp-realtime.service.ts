import { isPlatformBrowser } from '@angular/common';
import { inject, Injectable, PLATFORM_ID } from '@angular/core';

export type WsConnectionState = 'CONNECTED' | 'RECONNECTING' | 'DISCONNECTED';

/**
 * Lightweight browser STOMP 1.2 over native WebSocket client with auto-reconnect.
 */
@Injectable({ providedIn: 'root' })
export class StompRealtimeService {
  private readonly platformId = inject(PLATFORM_ID);

  subscribe<T>(
    topic: string,
    onMessage: (payload: T) => void,
    onStateChange?: (state: WsConnectionState) => void,
  ): () => void {
    if (!isPlatformBrowser(this.platformId)) {
      return () => undefined;
    }

    let closed = false;
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let buffer = '';

    const connect = () => {
      if (closed) return;
      onStateChange?.('RECONNECTING');
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${window.location.host}/ws`;
      ws = new WebSocket(url);

      ws.onopen = () => {
        ws?.send(`CONNECT\naccept-version:1.2,1.1,1.0\nhost:${window.location.host}\n\n\0`);
      };

      ws.onmessage = (ev) => {
        buffer += typeof ev.data === 'string' ? ev.data : '';
        const frames = buffer.split('\0');
        buffer = frames.pop() ?? '';
        for (const frame of frames) {
          if (!frame.trim()) continue;
          const [headerPart, ...bodyParts] = frame.split('\n\n');
          const command = headerPart.split('\n')[0]?.trim();
          const body = bodyParts.join('\n\n');
          if (command === 'CONNECTED') {
            onStateChange?.('CONNECTED');
            ws?.send(`SUBSCRIBE\nid:sub-0\ndestination:${topic}\n\n\0`);
          } else if (command === 'MESSAGE' && body) {
            try {
              onMessage(JSON.parse(body) as T);
            } catch {
              // Ignore malformed heartbeat/frame
            }
          }
        }
      };

      ws.onclose = () => {
        if (closed) {
          onStateChange?.('DISCONNECTED');
          return;
        }
        onStateChange?.('RECONNECTING');
        reconnectTimer = setTimeout(connect, 2500);
      };

      ws.onerror = () => {
        ws?.close();
      };
    };

    connect();

    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      try {
        ws?.send('DISCONNECT\n\n\0');
      } catch {
        // ignore
      }
      ws?.close();
      onStateChange?.('DISCONNECTED');
    };
  }
}
