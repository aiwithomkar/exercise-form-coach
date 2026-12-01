import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SquatStateMachine } from '../src/analysis/state-machine.js';

const config = { standingAngle: 160, bottomAngle: 90, hysteresis: 5 };
test('a completed descent and ascent count as one repetition', () => {
  const machine = new SquatStateMachine(config);
  const events = [170, 150, 85, 86, 105, 170, 170].map(angle => machine.update(angle));
  assert.equal(events.filter(event => event.repCompleted).length, 1);
});
test('losing the pose during a descent discards the unfinished repetition', () => {
  const machine = new SquatStateMachine(config);
  for (const angle of [170, 150, 85, null, 110, 170]) assert.equal(machine.update(angle).repCompleted, false);
  assert.equal(machine.reps.length, 0);
});
