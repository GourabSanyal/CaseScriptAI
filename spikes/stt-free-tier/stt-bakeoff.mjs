export const PIPELINE_BUDGET_30M_MS = 5 * 60 * 1000;

function tokenize(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

export function computeWer(reference, hypothesis) {
  const ref = tokenize(reference);
  const hyp = tokenize(hypothesis);
  if (ref.length === 0) return hyp.length === 0 ? 0 : 1;

  const dp = Array.from({ length: ref.length + 1 }, () => new Array(hyp.length + 1).fill(0));
  for (let i = 0; i <= ref.length; i += 1) dp[i][0] = i;
  for (let j = 0; j <= hyp.length; j += 1) dp[0][j] = j;

  for (let i = 1; i <= ref.length; i += 1) {
    for (let j = 1; j <= hyp.length; j += 1) {
      const cost = ref[i - 1] === hyp[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return Number((dp[ref.length][hyp.length] / ref.length).toFixed(4));
}

export async function runSttBakeoff({
  fixtureDurationSec,
  referenceTranscript,
  providers,
}) {
  const results = [];
  for (const provider of providers) {
    const t0 = performance.now();
    const transcript = await provider.transcribe();
    const latencyMs = Math.max(1, Math.round(performance.now() - t0));
    const wer = computeWer(referenceTranscript, transcript);
    const projected30MinMs = Math.round((latencyMs / fixtureDurationSec) * 1800);
    results.push({
      name: provider.name,
      wer,
      latencyMs,
      projected30MinMs,
      passedGate: wer <= 0.15 && projected30MinMs < PIPELINE_BUDGET_30M_MS,
    });
  }
  return results.sort((a, b) => a.wer - b.wer || a.latencyMs - b.latencyMs);
}
