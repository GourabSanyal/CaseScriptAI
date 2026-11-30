import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { runConcurrentRoomLoad } from './load-sim.mjs';

describe('S0.5 concurrent 10-room load simulation', () => {
  it('completes 10 concurrent rooms with 0 failures and p95 < 3s', async () => {
    const result = await runConcurrentRoomLoad({
      roomCount: 10,
      connectFn: async () => {},
      disconnectFn: async () => {},
    });
    assert.equal(result.roomCount, 10);
    assert.equal(result.succeededRooms, 10);
    assert.equal(result.failedRooms, 0);
    assert.equal(result.passedGate, true);
  });

  it('fails the gate if any room fails to connect', async () => {
    let n = 0;
    const result = await runConcurrentRoomLoad({
      roomCount: 10,
      connectFn: async () => {
        n += 1;
        if (n === 5) throw new Error('ICE timeout');
      },
      disconnectFn: async () => {},
    });
    assert.equal(result.failedRooms, 1);
    assert.equal(result.passedGate, false);
  });
});
