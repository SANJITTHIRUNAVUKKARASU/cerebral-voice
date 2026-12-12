export type SessionStatus = 'created' | 'queued' | 'processing' | 'completed' | 'failed';
export type SafetyState = 'NORMAL' | 'VULNERABLE' | 'HUMAN_REVIEW';
export type AllowedAction = 'CONTINUE' | 'EMPATHISE' | 'OFFER_RESTRUCTURING' | 'HANDOFF';

export interface Session {
  id: string;
  session_code: string;
  input_type: 'upload' | 'microphone';
  language: string;
  status: SessionStatus;
  safety_status: SafetyState;
  created_at: string;
}

export interface PredictionPoint {
  window_start_ms: number;
  window_end_ms: number;
  arousal: number;
  valence: number;
  state: string;
  confidence: number;
  safety_state: SafetyState;
  latched: boolean;
  allowed_actions: AllowedAction[];
}

export interface DashboardOverview {
  total_sessions: number;
  flagged_sessions: number;
  human_reviews: number;
  active_sessions: number;
}
