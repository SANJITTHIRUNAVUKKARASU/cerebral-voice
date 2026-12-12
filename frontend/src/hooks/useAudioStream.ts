import { useCallback, useEffect, useRef, useState } from 'react';
import type { PredictionPoint } from '../types/api';

const WS_BASE = import.meta.env.VITE_AI_WS_URL || 'ws://localhost:8001/ws/v1';

const EMPTY_WAVE = Array.from({ length: 24 }, () => 8);

export function useAudioStream() {
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [predictions, setPredictions] = useState<PredictionPoint[]>([]);
  const [waveform, setWaveform] = useState<number[]>(EMPTY_WAVE);
  const [inputLevel, setInputLevel] = useState(0);
  const [chunkCount, setChunkCount] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const seqRef = useRef<number>(1);
  const timerRef = useRef<number | null>(null);

  const stop = useCallback(() => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    wsRef.current?.close();
    wsRef.current = null;
    ctxRef.current?.close();
    ctxRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setIsStreaming(false);
    setWaveform(EMPTY_WAVE);
    setInputLevel(0);
  }, []);

  useEffect(() => () => stop(), [stop]);

  const start = useCallback(async (sessionId: string, token: string) => {
    setError(null);
    setPredictions([]);
    setChunkCount(0);
    setElapsedSeconds(0);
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
              probabilities: p.affect.probabilities,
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
        const processor = audioCtx.createScriptProcessor(8192, 1, 1);

        timerRef.current = window.setInterval(() => {
          setElapsedSeconds((s) => s + 1);
        }, 1000);

        processor.onaudioprocess = (e) => {
          if (ws.readyState !== WebSocket.OPEN) return;
          const floatData = e.inputBuffer.getChannelData(0);

          // Compute 24-bar live waveform & input VU level
          const step = Math.floor(floatData.length / 24);
          const bars: number[] = [];
          let sumSq = 0;
          for (let b = 0; b < 24; b++) {
            let peak = 0;
            const startIdx = b * step;
            for (let j = 0; j < step; j++) {
              const v = Math.abs(floatData[startIdx + j] || 0);
              if (v > peak) peak = v;
              sumSq += v * v;
            }
            bars.push(Math.max(8, Math.min(100, Math.round(peak * 220))));
          }
          const rms = Math.sqrt(sumSq / floatData.length);
          setWaveform(bars);
          setInputLevel(Math.min(100, Math.round(rms * 350)));

          const pcm16 = new Int16Array(floatData.length);
          for (let i = 0; i < floatData.length; i++) {
            const s = Math.max(-1, Math.min(1, floatData[i]));
            pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
          }
          const seq = seqRef.current++;
          setChunkCount(seq);
          ws.send(JSON.stringify({ sequence: seq }));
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

  return {
    isStreaming,
    error,
    predictions,
    waveform,
    inputLevel,
    chunkCount,
    elapsedSeconds,
    start,
    stop,
  };
}
