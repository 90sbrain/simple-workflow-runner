import assert from 'node:assert/strict';
import test from 'node:test';
import { setTimeout } from 'node:timers/promises';
import { runTasks, validatePipeline } from '../src/workflow';
import type { TaskDefinition, TaskRun } from '../src/workflow';

const task = (id: string, dependsOn: string[] = []): TaskDefinition => ({
  id,
  name: id,
  type: 'wait',
  durationMs: 0,
  dependsOn,
});

const runsFor = (tasks: TaskDefinition[]): TaskRun[] => tasks.map((item) => ({
  taskId: item.id,
  taskName: item.name,
  status: 'pending',
}));

test('rejects missing dependencies and dependency cycles', () => {
  assert.throws(
    () => validatePipeline({ name: 'Missing', tasks: [task('a', ['unknown'])] }),
    /depends on missing task/,
  );
  assert.throws(
    () => validatePipeline({ name: 'Cycle', tasks: [task('a', ['b']), task('b', ['a'])] }),
    /dependency cycle/,
  );
});

test('runs independent tasks together and waits before starting their dependent', async () => {
  const tasks = [
    task('a'),
    task('b'),
    task('c'),
    task('d'),
    task('join', ['a', 'b', 'c', 'd']),
  ];
  const runs = runsFor(tasks);
  let active = 0;
  let maxActive = 0;
  const completed = new Set<string>();

  await runTasks(tasks, runs, async (item) => {
    active++;
    maxActive = Math.max(maxActive, active);
    if (item.id === 'join') {
      assert.deepEqual([...completed].sort(), ['a', 'b', 'c', 'd']);
    }
    await setTimeout(10);
    completed.add(item.id);
    active--;
  }, () => {}, 2);

  assert.equal(maxActive, 2);
  assert.ok(runs.every((run) => run.status === 'succeeded'));
});

test('blocks dependents after a failure but still runs independent tasks', async () => {
  const tasks = [task('broken'), task('blocked', ['broken']), task('independent')];
  const runs = runsFor(tasks);

  await runTasks(tasks, runs, async (item) => {
    if (item.id === 'broken') throw new Error('Expected failure');
  }, () => {});

  assert.equal(runs.find((run) => run.taskId === 'broken')?.status, 'failed');
  assert.equal(runs.find((run) => run.taskId === 'blocked')?.status, 'blocked');
  assert.equal(runs.find((run) => run.taskId === 'independent')?.status, 'succeeded');
});
