import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {test} from 'node:test';
import phaseReporter, {
  clearPhaseMetrics,
  getPhaseMetrics,
} from '../benchmarks/PhaseTrackingReporter.mts';
import type {PhaseMetrics} from '../benchmarks/types.mts';

test('aggregates repeated phase visits with a bounded number of memory samples', async (t) => {
  let now = 0;
  t.mock.method(performance, 'now', () => now);
  t.mock.timers.enable({apis: ['setInterval']});

  const instanceId = 'phase-tracking-reporter';
  const {report} = Reflect.get(
    phaseReporter,
    Symbol.for('parcel-plugin-config'),
  );
  const options = {instanceId};
  t.after(() => clearPhaseMetrics(instanceId));

  await report({event: {type: 'buildStart'}, options});
  for (const [timestamp, phase] of [
    [10, 'resolving'],
    [11, 'resolving'],
    [20, 'transforming'],
    [25, 'resolving'],
    [32, 'bundling'],
  ] as const) {
    now = timestamp;
    await report({event: {type: 'buildProgress', phase}, options});
  }
  now = 40;
  await report({event: {type: 'buildSuccess'}, options});

  const metrics = getPhaseMetrics(instanceId);
  assert.ok(metrics);
  assert.equal(metrics.overallDuration, 40);
  assert.deepEqual(
    metrics.phases.map(({name, startTime, endTime, duration}: PhaseMetrics) => [
      name,
      startTime,
      endTime,
      duration,
    ]),
    [
      ['resolving', 10, 32, 17],
      ['transforming', 20, 25, 5],
      ['bundling', 32, 40, 8],
    ],
  );
  assert.equal(metrics.memoryStats.sampleCount, 5);
});
