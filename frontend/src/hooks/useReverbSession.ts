import { useEffect } from 'react';

const REVERB_KEY = import.meta.env.VITE_REVERB_APP_KEY || 'cerebral-voice-key';
const REVERB_HOST = import.meta.env.VITE_REVERB_HOST || 'localhost';
const REVERB_PORT = import.meta.env.VITE_REVERB_PORT || '8080';

export function useReverbSession(sessionId: string | undefined, onUpdate: () => void) {
  useEffect(() => {
    if (!sessionId) return;
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(`ws://${REVERB_HOST}:${REVERB_PORT}/app/${REVERB_KEY}?protocol=7&client=js&version=8.4.0`);
      ws.onopen = () => {
        ws?.send(
          JSON.stringify({
            event: 'pusher:subscribe',
            data: { channel: `sessions.${sessionId}` },
          })
        );
      };
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.event && !String(msg.event).startsWith('pusher:')) {
            onUpdate();
          }
        } catch {
          // ignore malformed frames
        }
      };
    } catch {
      // Reverb may not be running in standalone frontend mode
    }
    return () => {
      ws?.close();
    };
  }, [sessionId, onUpdate]);
}
