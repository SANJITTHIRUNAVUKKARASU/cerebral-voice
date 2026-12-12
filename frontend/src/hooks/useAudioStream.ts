import { useCallback, useRef, useState } from 'react';
import type { PredictionPoint } from '../types/api';

const WS_BASE = import.meta.env.VITE_AI_WS_URL || 'ws://localhost:8001/ws/v1';

export function useAudioStream() {
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [predictions, setPredictions] = useState<PredictionPoint[]>([]);
  const wsRef = useRef<WebSocket | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const seqRef = useRef<number>(1);

  const stop = useCallback(() => {
    wsRef.current?.close();
    wsRef.current = null;
    ctxRef.current?.close();
    ctxRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setIsStreaming(false);
  }, []);

  const start = useCallback(async (sessionId: string, token: string) => {
    setError(null);
    setPredictions([]);
    seqRef.current = 1;

    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, sampleRate: 16000, echoCancellation: true },
      });
      streamRef.current = mediaStream;

      const ws = new WebSocket(`${WS_BASE}/sessions/${sessionId}?token=${encodeURIComponent(token)}`);
      wsRef.current = ws;

      ws.onmessage = (ev) => {
        const msg = JSON.parse(ev.data);
        if (msg.event === 'affect.prediction' && msg.prediction) {
          const p = msg.prediction;
          setPredictions((prev) => [
            ...prev,
            {
              window_start_ms: p.window.start_ms,
              window_end_ms: p.window.end_ms,
              arousal: p.affect.arousal,
              valence: p.affect.valence,
              state: p.affect.state,
              confidence: p.affect.confidence,
              safety_state: p.safety.state,
              latched: p.safety.latched,
              allowed_actions: p.safety.allowed_actions,
            },
          ]);
        } else if (msg.event === 'safety.fail_closed') {
          setError(msg.reason || 'Safety fail-closed triggered');
          stop();
        }
      };

      ws.onerror = () => {
        setError('WebSocket connection error');
        stop();
      };

      ws.onopen = () => {
        const audioCtx = new AudioContext({ sampleRate: 16000 });
        ctxRef.current = audioCtx;
        const source = audioCtx.createMediaStreamSource(mediaStream);
        // 8000 samples @ 16kHz = 500ms chunk (using 8192 buffer as closest power of 2 in ScriptProcessor for MVP)
        const processor = audioCtx.createScriptProcessor(8192, 1, 1);

        processor.onaudioprocess = (e) => {
          if (ws.readyState !== WebSocket.OPEN) return;
          const floatData = e.inputBuffer.getChannelData(0);
          const pcm16 = new Int16Array(floatData.length);
          for (let i = 0; i < floatData.length; i++) {
            const s = Math.max(-1, Math.min(1, floatData[i]));
            pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
          }
          ws.send(JSON.stringify({ sequence: seqRef.current++ }));
          ws.send(pcm16.buffer);
        };

        source.connect(processor);
        processor.connect(audioCtx.destination);
        setIsStreaming(true);
      };
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Microphone access failed');
      stop();
    }
  }, [stop]);

  return { isStreaming, error, predictions, start, stop };
}
