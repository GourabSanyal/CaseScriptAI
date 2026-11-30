import { createHmac } from 'node:crypto';

export const CONNECT_P95_GATE_MS = 3000;

function base64Url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

export function createLiveKitToken({ apiKey, apiSecret, room, identity, ttlSeconds = 600 }) {
  if (!apiKey || !apiSecret) throw new Error('LIVEKIT_API_KEY and LIVEKIT_API_SECRET required');
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64Url(
    JSON.stringify({
      iss: apiKey,
      sub: identity,
      nbf: now,
      exp: now + ttlSeconds,
      video: { roomJoin: true, room, canPublish: true, canSubscribe: true },
    }),
  );
  const sig = createHmac('sha256', apiSecret).update(`${header}.${payload}`).digest('base64url');
  return `${header}.${payload}.${sig}`;
}

export function percentile(values, p) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[idx];
}

export async function runTwoClientCall({ room, connectFn, disconnectFn }) {
  const roles = ['therapist', 'patient'];
  const connectMs = [];
  const disconnectMs = [];

  for (const role of roles) {
    const t0 = performance.now();
    await connectFn({ room, identity: `${room}-${role}` });
    connectMs.push(Math.round(performance.now() - t0));
  }
  for (const role of roles) {
    const t0 = performance.now();
    await disconnectFn({ room, identity: `${room}-${role}` });
    disconnectMs.push(Math.round(performance.now() - t0));
  }

  const connectP95Ms = percentile(connectMs, 95);
  return {
    room,
    connectMs,
    disconnectMs,
    connectP50Ms: percentile(connectMs, 50),
    connectP95Ms,
    disconnectP95Ms: percentile(disconnectMs, 95),
    passedGate: connectP95Ms < CONNECT_P95_GATE_MS,
  };
}
