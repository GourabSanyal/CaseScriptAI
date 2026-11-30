const REQUIRED_SOAP_KEYS = ['subjective', 'objective', 'assessment', 'plan'];

export function scoreStructuredNote(rawOutput) {
  let parsed;
  try {
    parsed = typeof rawOutput === 'string' ? JSON.parse(rawOutput) : rawOutput;
  } catch {
    return { validJson: false, score: 0, missingKeys: REQUIRED_SOAP_KEYS, passedGate: false };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { validJson: false, score: 0, missingKeys: REQUIRED_SOAP_KEYS, passedGate: false };
  }

  const missingKeys = REQUIRED_SOAP_KEYS.filter(
    (k) => typeof parsed[k] !== 'string' || parsed[k].trim().length < 10,
  );
  const score = Math.round(((REQUIRED_SOAP_KEYS.length - missingKeys.length) / REQUIRED_SOAP_KEYS.length) * 100);
  return {
    validJson: true,
    score,
    missingKeys,
    passedGate: missingKeys.length === 0,
  };
}

export async function runLlmBakeoff({ transcript, providers }) {
  const results = [];
  for (const provider of providers) {
    const t0 = performance.now();
    const raw = await provider.generate(transcript);
    const latencyMs = Math.max(1, Math.round(performance.now() - t0));
    const evaluation = scoreStructuredNote(raw);
    results.push({
      name: provider.name,
      latencyMs,
      ...evaluation,
    });
  }
  return results.sort((a, b) => b.score - a.score || a.latencyMs - b.latencyMs);
}
