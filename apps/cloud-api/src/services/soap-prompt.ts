export const SOAP_SECTION_KEYS = ['subjective', 'objective', 'assessment', 'plan'] as const;
export type SoapSectionKey = (typeof SOAP_SECTION_KEYS)[number];

export interface StructuredSoapNote {
  subjective: string;
  objective: string;
  assessment: string;
  plan: string;
}

export function buildSoapSystemPrompt(): string {
  return [
    'You are a medical documentation assistant.',
    'Convert the therapy transcript into a structured SOAP clinical note.',
    'STRICT OUTPUT RULES:',
    '- Return ONLY valid JSON with keys: subjective, objective, assessment, plan',
    '- Each value must be a non-empty string (at least 10 characters)',
    '- Do not invent findings, vitals, or diagnoses absent from the transcript',
    '- Missing data → write "[not documented]"',
    '- No markdown, no preamble, no closing remarks',
  ].join('\n');
}

export function buildSoapUserPrompt(transcript: string): string {
  return `Transcript:\n---\n${transcript}\n---`;
}

export function buildSectionSummaryPrompt(chunk: string, index: number, total: number): string {
  return [
    `Summarize therapy transcript chunk ${index + 1} of ${total}.`,
    'Return plain text (no JSON). Capture symptoms, observations, assessment cues, and plans only if stated.',
    'Do not invent details. Missing → [not documented].',
    `Chunk:\n---\n${chunk}\n---`,
  ].join('\n');
}
