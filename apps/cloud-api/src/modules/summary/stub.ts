export interface SessionSummaryStub {
  reported: string;
  next_steps: string;
}

export function buildSessionSummaryPrompt(transcript: string): string {
  return [
    'Write a Session Summary as JSON with keys reported and next_steps.',
    'Report what was said. Do not diagnose.',
    `Transcript:\n---\n${transcript}\n---`,
  ].join('\n');
}

export function buildChunkSummaryPrompt(chunk: string, index: number, total: number): string {
  return `Summarize transcript chunk ${index + 1} of ${total}. Report only.\n---\n${chunk}\n---`;
}

export function validateSummary(
  raw: string,
): { ok: true; note: SessionSummaryStub } | { ok: false; code: 'invalid_json' | 'empty_sections' } {
  try {
    const parsed = JSON.parse(raw) as Partial<SessionSummaryStub>;
    if (typeof parsed.reported !== 'string' || parsed.reported.trim().length < 10) {
      return { ok: false, code: 'empty_sections' };
    }
    if (typeof parsed.next_steps !== 'string' || parsed.next_steps.trim().length < 10) {
      return { ok: false, code: 'empty_sections' };
    }
    return { ok: true, note: { reported: parsed.reported, next_steps: parsed.next_steps } };
  } catch {
    return { ok: false, code: 'invalid_json' };
  }
}
