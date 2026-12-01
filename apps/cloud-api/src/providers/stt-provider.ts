export interface TranscriptSegment {
  startSec: number;
  endSec: number;
  text: string;
}

export interface SttResult {
  text: string;
  segments: TranscriptSegment[];
  provider: string;
}

export interface SttProvider {
  readonly name: string;
  transcribe(input: { audio: Uint8Array; filename: string; mimeType: string }): Promise<SttResult>;
}

export class SttRateLimitError extends Error {
  constructor() {
    super('stt_rate_limited');
  }
}

export class GroqWhisperSttProvider implements SttProvider {
  readonly name = 'groq-whisper';
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly model: string;
  private readonly fetchFn: typeof fetch;

  constructor(cfg: {
    apiKey: string;
    baseUrl?: string;
    model?: string;
    fetchFn?: typeof fetch;
  }) {
    if (!cfg.apiKey) throw new Error('GROQ_API_KEY is required');
    this.apiKey = cfg.apiKey;
    this.baseUrl = (cfg.baseUrl ?? 'https://api.groq.com/openai/v1').replace(/\/$/, '');
    this.model = cfg.model ?? 'whisper-large-v3-turbo';
    this.fetchFn = cfg.fetchFn ?? fetch;
  }

  async transcribe(input: {
    audio: Uint8Array;
    filename: string;
    mimeType: string;
  }): Promise<SttResult> {
    const form = new FormData();
    const copy = new Uint8Array(input.audio.byteLength);
    copy.set(input.audio);
    form.append('file', new Blob([copy.buffer], { type: input.mimeType }), input.filename);
    form.append('model', this.model);
    form.append('response_format', 'verbose_json');

    const res = await this.fetchFn(`${this.baseUrl}/audio/transcriptions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.apiKey}` },
      body: form,
    });
    if (res.status === 429) throw new SttRateLimitError();
    if (!res.ok) throw new Error(`stt_http_${res.status}`);

    const body = (await res.json()) as {
      text?: string;
      segments?: Array<{ start?: number; end?: number; text?: string }>;
    };
    const segments: TranscriptSegment[] = (body.segments ?? []).map((s) => ({
      startSec: Number(s.start ?? 0),
      endSec: Number(s.end ?? 0),
      text: String(s.text ?? '').trim(),
    }));
    return {
      text: String(body.text ?? '').trim(),
      segments,
      provider: this.name,
    };
  }
}

export function createSttProviderFromEnv(
  env: Record<string, string | undefined> = process.env,
  fetchFn?: typeof fetch,
): SttProvider {
  const provider = env.STT_PROVIDER ?? 'groq';
  if (provider !== 'groq') throw new Error(`unsupported_stt_provider_${provider}`);
  return new GroqWhisperSttProvider({
    apiKey: env.GROQ_API_KEY ?? '',
    baseUrl: env.GROQ_STT_URL,
    model: env.GROQ_STT_MODEL,
    fetchFn,
  });
}
