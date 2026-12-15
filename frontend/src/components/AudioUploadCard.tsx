import { useEffect, useRef, useState, type DragEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileAudio,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { createSession, fetchSessionDetail, fetchSessionTimeline, uploadSessionAudioWithProgress } from '../services/api';
import { AnimatedCounter, SafetyBadge } from './ui';

type EvalStage = 'idle' | 'stage1_init' | 'stage2_features' | 'stage3_inference' | 'stage4_safety' | 'stage5_reveal' | 'error';

interface EvalSummary {
  sessionId: string;
  sessionCode: string;
  fileName: string;
  emotion: string;
  arousal: number;
  valence: number;
  confidence: number;
  safetyState: string;
  distressLatched: boolean;
  windowCount: number;
}

const MAX_BYTES = 50 * 1024 * 1024;

export function AudioUploadCard({ onUploaded }: { onUploaded: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [sampleRate, setSampleRate] = useState<8000 | 16000>(16000);
  const [dragging, setDragging] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [stage, setStage] = useState<EvalStage>('idle');
  const [backendStatus, setBackendStatus] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [result, setResult] = useState<EvalSummary | null>(null);
  const [sessionRef, setSessionRef] = useState<{ id: string; code: string } | null>(null);

  const cancelledRef = useRef(false);
  useEffect(() => {
    cancelledRef.current = false;
    return () => {
      cancelledRef.current = true;
    };
  }, []);

  const validateAndSelect = (candidate: File | null) => {
    if (!candidate) return;
    setErrorMsg('');
    setResult(null);
    setStage('idle');
    const isWav =
      candidate.name.toLowerCase().endsWith('.wav') ||
      candidate.type === 'audio/wav' ||
      candidate.type === 'audio/wave' ||
      candidate.type === 'audio/x-wav';
    if (!isWav) {
      setErrorMsg('Unsupported format. Please select a .wav audio file.');
      return;
    }
    if (candidate.size > MAX_BYTES) {
      setErrorMsg('File exceeds the 50 MB maximum limit.');
      return;
    }
    setFile(candidate);
  };

  const handleDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setDragging(false);
    validateAndSelect(e.dataTransfer.files?.[0] ?? null);
  };

  const handleReset = () => {
    setStage('idle');
    setUploadPct(0);
    setBackendStatus('');
    setErrorMsg('');
    setResult(null);
    setSessionRef(null);
  };

  const handleUploadAndAnalyze = async () => {
    if (!file) return;
    setErrorMsg('');
    setResult(null);
    setUploadPct(0);
    setStage('stage1_init');
    setBackendStatus('creating_session');

    try {
      const session = await createSession('upload');
      if (cancelledRef.current) return;
      setSessionRef({ id: session.id, code: session.session_code });
      setBackendStatus('uploading_wav');

      await uploadSessionAudioWithProgress(session.id, file, sampleRate, (pct) => {
        if (!cancelledRef.current) setUploadPct(pct);
      });
      if (cancelledRef.current) return;

      onUploaded();
      setStage('stage2_features');
      setBackendStatus('queued');

      const maxAttempts = 40;
      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        await new Promise((r) => setTimeout(r, 900));
        if (cancelledRef.current) return;

        const detail = await fetchSessionDetail(session.id);
        const sess = detail?.session ?? detail;
        const pStatus = String(sess?.status ?? sess?.pipeline_status ?? 'queued').toLowerCase();
        setBackendStatus(pStatus);

        if (pStatus === 'failed') {
          throw new Error('Audio analysis pipeline failed on backend worker.');
        }

        if (pStatus === 'processing') {
          setStage(attempt % 2 === 0 ? 'stage3_inference' : 'stage4_safety');
        } else if (pStatus === 'queued' && attempt >= 2) {
          setStage('stage3_inference');
        }

        if (pStatus === 'completed') {
          setStage('stage4_safety');
          const timeline = await fetchSessionTimeline(session.id).catch(() => null);
          if (cancelledRef.current) return;

          const preds: any[] = Array.isArray(timeline?.predictions) ? timeline.predictions : [];
          const counts: Record<string, number> = {};
          preds.forEach((p) => {
            const st = String(p.predicted_state || p.state || 'calm');
            counts[st] = (counts[st] || 0) + 1;
          });
          const dominantEmotion =
            Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0] ??
            String(sess?.dominant_affect || 'calm');

          const avgConf =
            preds.length > 0
              ? preds.reduce((acc, p) => acc + Number(p.confidence || 0), 0) / preds.length
              : Number(sess?.avg_confidence || 0);
          const peakArousal =
            preds.length > 0
              ? Math.max(...preds.map((p) => Number(p.arousal || 0)))
              : Number(sess?.peak_arousal || 0);
          const minValence =
            preds.length > 0
              ? Math.min(...preds.map((p) => Number(p.valence || 0)))
              : Number(sess?.min_valence || 0);

          const safetyState = String(
            detail?.safety?.current_state || detail?.safety?.state || sess?.safety_status || 'NORMAL'
          ).toUpperCase();
          const distressLatched = Boolean(
            detail?.safety?.distress_latched ?? detail?.safety?.latched ?? safetyState !== 'NORMAL'
          );

          setResult({
            sessionId: session.id,
            sessionCode: session.session_code,
            fileName: file.name,
            emotion: dominantEmotion,
            arousal: peakArousal,
            valence: minValence,
            confidence: avgConf,
            safetyState,
            distressLatched,
            windowCount: preds.length,
          });
          setStage('stage5_reveal');
          setFile(null);
          onUploaded();
          return;
        }
      }

      throw new Error(
        `Session ${session.session_code} is still ${backendStatus || 'queued'}. Check System Status or Queue Worker.`
      );
    } catch (err) {
      if (cancelledRef.current) return;
      setErrorMsg(err instanceof Error ? err.message : 'Upload or evaluation failed');
      setStage('error');
    }
  };

  const isRunning =
    stage === 'stage1_init' ||
    stage === 'stage2_features' ||
    stage === 'stage3_inference' ||
    stage === 'stage4_safety';

  const stageLabel: Record<EvalStage, string> = {
    idle: '',
    stage1_init: 'INITIALIZING AUDIO ANALYSIS',
    stage2_features: 'EXTRACTING ACOUSTIC FEATURES',
    stage3_inference: 'RUNNING VOICE INTELLIGENCE MODEL',
    stage4_safety: 'ANALYZING AFFECT AND DISTRESS INDICATORS',
    stage5_reveal: 'EVALUATION COMPLETE',
    error: 'ANALYSIS INTERRUPTED',
  };

  const stageIndex =
    stage === 'stage1_init'
      ? 1
      : stage === 'stage2_features'
        ? 2
        : stage === 'stage3_inference'
          ? 3
          : stage === 'stage4_safety'
            ? 4
            : stage === 'stage5_reveal'
              ? 5
              : 0;

  const isAlertResult = result && result.safetyState !== 'NORMAL';

  return (
    <div className="editorial-panel p-6 flex flex-col justify-between space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-heading font-semibold text-[17px] text-[#2F2A24]">Batch Recording Upload</h2>
          <p className="text-[12px] text-[#675E52] mt-0.5">
            WAV format · 8 kHz telephony or 16 kHz wideband
          </p>
        </div>
        <select
          aria-label="Audio sample rate"
          value={sampleRate}
          disabled={isRunning}
          onChange={(e) => setSampleRate(Number(e.target.value) as 8000 | 16000)}
          className="rounded-xl editorial-well px-3 py-1.5 text-[12px] text-[#2F2A24] font-mono focus:outline-none focus:ring-2 focus:ring-[#71836B]/40"
        >
          <option value={16000}>16 kHz</option>
          <option value={8000}>8 kHz</option>
        </select>
      </div>

      {/* Idle Dropzone */}
      {stage === 'idle' && (
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`editorial-well p-6 min-h-[220px] flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-200 ${
            dragging ? 'border-[#71836B] bg-[#71836B]/8' : 'hover:border-[#71836B]/60'
          }`}
        >
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-3 transition-colors ${
              file || dragging
                ? 'bg-[#71836B] text-[#F7F6F1]'
                : 'bg-[#F7F6F1] text-[#71836B] border border-[#DCD8CD]'
            }`}
          >
            <FileAudio className="w-6 h-6" />
          </div>
          <p className="text-[13.5px] font-semibold text-[#2F2A24] truncate max-w-xs">
            {file ? file.name : dragging ? 'Release WAV file to stage' : 'Drag & drop a .wav file, or click to browse'}
          </p>
          <p className="text-[11.5px] text-[#675E52] font-mono mt-1">
            {file
              ? `${(file.size / 1024).toFixed(1)} KB · ${sampleRate} Hz · Ready`
              : 'Max 50 MB · Mono or Stereo WAV'}
          </p>
          <input
            type="file"
            accept=".wav,audio/wav"
            onChange={(e) => validateAndSelect(e.target.files?.[0] ?? null)}
            className="hidden"
          />
        </label>
      )}

      {/* Stages 1–4: Clean Minimalist Evaluation Progress */}
      {isRunning && (
        <div className="editorial-well p-6 min-h-[220px] flex flex-col items-center justify-center text-center space-y-4">
          <div className="relative w-24 h-24 flex items-center justify-center">
            <svg viewBox="0 0 100 100" className="w-24 h-24 -rotate-90">
              <circle cx="50" cy="50" r="42" fill="none" stroke="#DCD8CD" strokeWidth="5" />
              <circle
                cx="50"
                cy="50"
                r="42"
                fill="none"
                stroke="#71836B"
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={264}
                strokeDashoffset={
                  stage === 'stage1_init'
                    ? 264 - (264 * uploadPct) / 100
                    : 264 - (264 * (stageIndex * 22)) / 100
                }
                className="transition-all duration-300"
              />
            </svg>
            <span className="absolute font-heading text-[16px] font-semibold text-[#2F2A24]">
              {stage === 'stage1_init' ? `${uploadPct}%` : `S${stageIndex}/4`}
            </span>
          </div>
          <div className="space-y-1">
            <p className="font-mono text-[11.5px] font-semibold tracking-wider text-[#71836B]">{stageLabel[stage]}</p>
            <p className="font-mono text-[11px] text-[#675E52]">
              {sessionRef ? `${sessionRef.code} · ` : ''}Status: {backendStatus}
            </p>
          </div>
        </div>
      )}

      {/* Stage 5: Actual Result Reveal */}
      {stage === 'stage5_reveal' && result && (
        <div className="editorial-well p-5 min-h-[220px] flex flex-col justify-between space-y-4 animate-fade-slide">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                {isAlertResult ? (
                  <AlertTriangle className="w-4 h-4 text-[#4A4238]" />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-[#71836B]" />
                )}
                <span className="font-heading font-semibold text-[15px] text-[#2F2A24]">
                  {isAlertResult ? 'Safety Attention Required' : 'Analysis Completed'}
                </span>
              </div>
              <p className="font-mono text-[11px] text-[#675E52] mt-0.5 truncate max-w-[260px]">
                {result.sessionCode} · {result.fileName}
              </p>
            </div>
            <SafetyBadge state={result.safetyState} />
          </div>

          <div className="grid grid-cols-3 gap-2 text-[12px]">
            <div className="bg-[#F7F6F1] rounded-xl p-2.5 border border-[#DCD8CD]">
              <span className="text-[10px] uppercase text-[#675E52] block">Emotion</span>
              <span className="font-heading font-semibold text-[#2F2A24] capitalize">{result.emotion}</span>
            </div>
            <div className="bg-[#F7F6F1] rounded-xl p-2.5 border border-[#DCD8CD]">
              <span className="text-[10px] uppercase text-[#675E52] block">Confidence</span>
              <span className="font-mono font-semibold text-[#71836B]">
                <AnimatedCounter value={Math.round(result.confidence * 100)} suffix="%" />
              </span>
            </div>
            <div className="bg-[#F7F6F1] rounded-xl p-2.5 border border-[#DCD8CD]">
              <span className="text-[10px] uppercase text-[#675E52] block">Windows</span>
              <span className="font-mono font-semibold text-[#2F2A24]">
                <AnimatedCounter value={result.windowCount} />
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="btn-ivory px-3 py-1.5 text-[12px] inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" /> New Upload
            </button>
            <Link
              to={`/sessions/${result.sessionId}`}
              className="btn-sage px-3.5 py-1.5 text-[12px] inline-flex items-center gap-1.5"
            >
              Inspect Forensics <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      )}

      {/* Error State */}
      {stage === 'error' && (
        <div className="editorial-well p-6 min-h-[220px] flex flex-col items-center justify-center text-center space-y-3 border border-[#4A4238]/30">
          <ShieldAlert className="w-6 h-6 text-[#4A4238]" />
          <p className="font-heading font-semibold text-[14px] text-[#2F2A24]">Analysis Could Not Complete</p>
          <p className="text-[12px] text-[#4A4238]">{errorMsg}</p>
          <div className="flex items-center gap-2">
            <button type="button" onClick={handleReset} className="btn-ivory px-3 py-1.5 text-[12px] inline-flex items-center gap-1">
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
            {sessionRef && (
              <Link to={`/sessions/${sessionRef.id}`} className="btn-sage px-3 py-1.5 text-[12px]">
                View {sessionRef.code}
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Bottom Action Bar */}
      <div className="flex items-center justify-between gap-3">
        <span className="text-[12px] text-[#71836B] font-medium inline-flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4" /> Consent confirmed
        </span>
        <button
          type="button"
          disabled={!file || isRunning}
          onClick={handleUploadAndAnalyze}
          className="btn-sage px-4 py-2 text-[12.5px] disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-2"
        >
          <Upload className="w-4 h-4" />
          {isRunning ? 'Analyzing...' : 'Upload & Analyze'}
        </button>
      </div>

      {errorMsg && stage === 'idle' && (
        <p className="text-[12px] px-3 py-2 rounded-xl bg-[#4A4238] text-[#F7F6F1]">{errorMsg}</p>
      )}
    </div>
  );
}
