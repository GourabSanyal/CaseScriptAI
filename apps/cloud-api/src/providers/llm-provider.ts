export interface LlmGenerateInput {
  system: string;
  user: string;
  jsonMode?: boolean;
}

export interface LlmProvider {
  readonly name: string;
  generate(input: LlmGenerateInput): Promise<string>;
}

export class LlmRateLimitError extends Error {
  constructor() {
    super('llm_rate_limited');
  }
}

export class GroqLlamaLlmProvider implements LlmProvider {
  readonly name = 'groq-llama';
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
    this.model = cfg.model ?? 'llama-3.3-70b-versatile';
    this.fetchFn = cfg.fetchFn ?? fetch;
  }

  async generate(input: LlmGenerateInput): Promise<string> {
    const body: Record<string, unknown> = {
      model: this.model,
      messages: [
        { role: 'system', content: input.system },
        { role: 'user', content: input.user },
      ],
      temperature: 0.2,
    };
    if (input.jsonMode) body.response_format = { type: 'json_object' };

    const res = await this.fetchFn(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    if (res.status === 429) throw new LlmRateLimitError();
    if (!res.ok) throw new Error(`llm_http_${res.status}`);

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return String(data.choices?.[0]?.message?.content ?? '').trim();
  }
}

export function createLlmProviderFromEnv(
  env: Record<string, string | undefined> = process.env,
  fetchFn?: typeof fetch,
): LlmProvider {
  const provider = env.LLM_PROVIDER ?? 'groq';
  if (provider !== 'groq') throw new Error(`unsupported_llm_provider_${provider}`);
  return new GroqLlamaLlmProvider({
    apiKey: env.GROQ_API_KEY ?? '',
    baseUrl: env.GROQ_LLM_URL,
    model: env.GROQ_LLM_MODEL,
    fetchFn,
  });
}
