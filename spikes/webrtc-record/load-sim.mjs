import { CONNECT_P95_GATE_MS, percentile, runTwoClientCall } from './call-harness.mjs';

export async function runConcurrentRoomLoad({ roomCount = 10, connectFn, disconnectFn }) {
  const tasks = Array.from({ length: roomCount }, (_, idx) =>
    runTwoClientCall({
      room: `load-room-${String(idx + 1).padStart(2, '0')}`,
      connectFn,
      disconnectFn,
    }).then(
      (value) => ({ ok: true, value }),
      (error) => ({ ok: false, error: error.message }),
    ),
  );

  const outcomes = await Promise.all(tasks);
  const succeeded = outcomes.filter((o) => o.ok).map((o) => o.value);
  const failed = outcomes.filter((o) => !o.ok);
  const allConnectMs = succeeded.flatMap((r) => r.connectMs);
  const allDisconnectMs = succeeded.flatMap((r) => r.disconnectMs);
  const connectP95Ms = percentile(allConnectMs, 95);

  return {
    roomCount,
    succeededRooms: succeeded.length,
    failedRooms: failed.length,
    connectP50Ms: percentile(allConnectMs, 50),
    connectP95Ms,
    disconnectP95Ms: percentile(allDisconnectMs, 95),
    passedGate: failed.length === 0 && connectP95Ms < CONNECT_P95_GATE_MS,
  };
}
