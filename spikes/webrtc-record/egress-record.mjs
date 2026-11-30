import { createLiveKitToken } from './call-harness.mjs';

export const RECORD_FINALIZE_GATE_MS = 60_000;

export function buildEgressStartRequest({ room, objectKey, s3 }) {
  return {
    room_name: room,
    audio_only: true,
    file_outputs: [
      {
        file_type: 'OGG',
        filepath: objectKey,
        s3: {
          access_key: s3.accessKey,
          secret: s3.secretKey,
          region: s3.region,
          bucket: s3.bucket,
          endpoint: s3.endpoint,
        },
      },
    ],
  };
}

export async function runServerRecordSpike({
  livekitUrl,
  apiKey,
  apiSecret,
  room,
  objectKey,
  s3,
  fetchFn = fetch,
}) {
  const token = createLiveKitToken({ apiKey, apiSecret, room, identity: 'egress-bot' });
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  const startRes = await fetchFn(
    `${livekitUrl}/twirp/livekit.Egress/StartRoomCompositeEgress`,
    { method: 'POST', headers, body: JSON.stringify(buildEgressStartRequest({ room, objectKey, s3 })) },
  );
  if (!startRes.ok) throw new Error(`Egress start failed: ${startRes.status}`);
  const { egress_id: egressId } = await startRes.json();

  const tEnd = performance.now();
  const stopRes = await fetchFn(
    `${livekitUrl}/twirp/livekit.Egress/StopEgress`,
    { method: 'POST', headers, body: JSON.stringify({ egress_id: egressId }) },
  );
  if (!stopRes.ok) throw new Error(`Egress stop failed: ${stopRes.status}`);
  const stopData = await stopRes.json();
  const finalizeMs = Math.round(performance.now() - tEnd);

  return {
    egressId,
    objectKey,
    status: stopData.status ?? 'EGRESS_COMPLETE',
    finalizeMs,
    passedGate: finalizeMs < RECORD_FINALIZE_GATE_MS,
  };
}
