import assert from 'node:assert/strict';
import test from 'node:test';
import { canvasStyleQueue } from '../src/features/v2/canvas-style.ts';

test('a sustained scrub paints validated progress, coalesces work and never paints a closed canvas', async () => {
  const jobs = [], painted = [], errors = [];
  const queue = canvasStyleQueue(value => {
    const job = { value, ...Promise.withResolvers() };
    jobs.push(job);
    return job.promise;
  }, (result, value) => painted.push([result, value]), e => errors.push(e));
  queue.push(1); queue.push(2); queue.push(3);
  assert.deepEqual(jobs.map(j => j.value), [1]);
  jobs[0].resolve('approved 1'); await jobs[0].promise;
  assert.deepEqual(painted, [['approved 1', 1]]);
  assert.equal(jobs[1].value, 3);
  jobs[1].resolve('approved 3'); await jobs[1].promise;
  assert.deepEqual(painted.at(-1), ['approved 3', 3]);
  queue.push(4); jobs[2].reject('invalid'); await jobs[2].promise.catch(() => {});
  assert.deepEqual(errors, ['invalid']);
  queue.push(5); queue.push(6); queue.close();
  jobs[3].resolve('stale'); await jobs[3].promise;
  assert.equal(jobs.length, 4);
  assert.equal(painted.length, 2);
});
