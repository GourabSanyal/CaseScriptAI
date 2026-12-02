import { SOAP_SECTION_KEYS, type StructuredSoapNote } from './soap-prompt.js';

const MIN_SECTION_LEN = 10;

export type ValidateNoteResult =
  | { ok: true; note: StructuredSoapNote }
  | { ok: false; code: 'invalid_json' | 'empty_sections'; missingKeys: string[] };

function stripMeta(raw: string): string {
  return raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .replace(/^\s*(here is (your )?soap note[:\s]*)/i, '')
    .trim();
}

export function validateStructuredNote(raw: string | unknown): ValidateNoteResult {
  let parsed: unknown = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(stripMeta(raw));
    } catch {
      return { ok: false, code: 'invalid_json', missingKeys: [...SOAP_SECTION_KEYS] };
    }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, code: 'invalid_json', missingKeys: [...SOAP_SECTION_KEYS] };
  }

  const obj = parsed as Record<string, unknown>;
  const missingKeys = SOAP_SECTION_KEYS.filter((k) => {
    const v = obj[k];
    return typeof v !== 'string' || v.trim().length < MIN_SECTION_LEN;
  });

  if (missingKeys.length > 0) {
    return { ok: false, code: 'empty_sections', missingKeys: [...missingKeys] };
  }

  return {
    ok: true,
    note: {
      subjective: String(obj.subjective).trim(),
      objective: String(obj.objective).trim(),
      assessment: String(obj.assessment).trim(),
      plan: String(obj.plan).trim(),
    },
  };
}

/** Reject notes that invent concrete vitals not present in the transcript (light guard). */
export function hasHallucinatedVitals(note: StructuredSoapNote, transcript: string): boolean {
  const vitalsPattern = /\b(\d{2,3}\/\d{2,3}|bp\s*\d|hr\s*\d|spo2\s*\d)/i;
  if (!vitalsPattern.test(note.objective) && !vitalsPattern.test(note.assessment)) return false;
  return !vitalsPattern.test(transcript);
}
