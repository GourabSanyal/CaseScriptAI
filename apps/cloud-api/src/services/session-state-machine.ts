export type SessionStatus =
  | 'scheduled'
  | 'live'
  | 'ending'
  | 'recording_finalizing'
  | 'selecting_audio'
  | 'queued'
  | 'stt_running'
  | 'llm_running'
  | 'pdf_running'
  | 'ready'
  | 'failed';

const TRANSITIONS: Record<SessionStatus, readonly SessionStatus[]> = {
  scheduled: ['live', 'failed'],
  live: ['ending', 'failed'],
  ending: ['recording_finalizing', 'failed'],
  recording_finalizing: ['selecting_audio', 'failed'],
  selecting_audio: ['queued', 'failed'],
  queued: ['stt_running', 'failed'],
  stt_running: ['llm_running', 'failed'],
  llm_running: ['pdf_running', 'failed'],
  pdf_running: ['ready', 'failed'],
  ready: [],
  failed: ['queued'],
};

export function canTransition(from: SessionStatus, to: SessionStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export function statusUiLabel(status: SessionStatus): string {
  switch (status) {
    case 'ending':
    case 'recording_finalizing':
    case 'selecting_audio':
      return 'Saving recording…';
    case 'queued':
    case 'stt_running':
    case 'llm_running':
    case 'pdf_running':
      return 'Generating PDF…';
    case 'ready':
      return 'Ready';
    case 'failed':
      return 'Needs attention';
    default:
      return status;
  }
}

export type GateOutcome =
  | { decision: 'use_server'; canonicalKey: string; degraded: boolean }
  | { decision: 'need_backup'; reason: 'server_missing' | 'server_short' }
  | { decision: 'failed'; reason: 'RECORDING_MISSING' };

export function evaluateCompletenessGate(input: {
  callDurationSec: number;
  serverObjectKey: string | null;
  serverDurationSec: number;
  hasTherapistBackup: boolean;
  minRatio?: number;
}): GateOutcome {
  const ratio = input.minRatio ?? 0.9;
  const targetSec = Math.max(1, input.callDurationSec);

  if (input.serverObjectKey && input.serverDurationSec >= targetSec * ratio) {
    return { decision: 'use_server', canonicalKey: input.serverObjectKey, degraded: false };
  }
  if (input.hasTherapistBackup) {
    return {
      decision: 'need_backup',
      reason: input.serverObjectKey ? 'server_short' : 'server_missing',
    };
  }
  return { decision: 'failed', reason: 'RECORDING_MISSING' };
}
