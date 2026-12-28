export type TaskType = 'wait' | 'fail';
export type TaskStatus = 'pending' | 'running' | 'succeeded' | 'failed' | 'blocked';
export type RunStatus = 'queued' | 'running' | 'succeeded' | 'failed';

export interface TaskDefinition {
  id: string;
  name: string;
  type: TaskType;
  dependsOn: string[];
  durationMs?: number;
  failureMessage?: string;
}

export interface TaskRun {
  taskId: string;
  taskName: string;
  status: TaskStatus;
  startedAt?: string;
  finishedAt?: string;
  durationMs?: number;
  error?: string;
}

export interface PipelineInput {
  name: string;
  tasks: TaskDefinition[];
}

export interface Pipeline {
  id: string;
  name: string;
  tasks: TaskDefinition[];
  createdAt: string;
}

export interface PipelineRun {
  id: string;
  pipelineId: string;
  pipelineName: string;
  status: RunStatus;
  createdAt: string;
  startedAt?: string;
  finishedAt?: string;
  taskDefinitions: TaskDefinition[];
  tasks: TaskRun[];
}

export function validatePipeline(input: PipelineInput): void {
  if (!input || typeof input.name !== 'string' || !input.name.trim()) {
    throw new Error('Pipeline name is required.');
  }
  if (!Array.isArray(input.tasks) || input.tasks.length === 0) {
    throw new Error('Add at least one task.');
  }

  const taskIds = new Set<string>();
  for (const task of input.tasks) {
    if (!task || typeof task.id !== 'string' || !task.id.trim()) {
      throw new Error('Every task needs an ID.');
    }
    if (taskIds.has(task.id)) {
      throw new Error(`Task ID "${task.id}" is used more than once.`);
    }
    taskIds.add(task.id);

    if (typeof task.name !== 'string' || !task.name.trim()) {
      throw new Error(`Task "${task.id}" needs a name.`);
    }
    if (task.type !== 'wait' && task.type !== 'fail') {
      throw new Error(`Task "${task.id}" has an unsupported type.`);
    }
    if (!Array.isArray(task.dependsOn)) {
      throw new Error(`Dependencies for task "${task.id}" must be a list.`);
    }
    const durationMs = task.durationMs;
    if (task.type === 'wait' && (
      typeof durationMs !== 'number'
      || !Number.isInteger(durationMs)
      || durationMs < 0
      || durationMs > 30000
    )) {
      throw new Error(`Wait time for task "${task.id}" must be between 0 and 30000 ms.`);
    }
  }

  for (const task of input.tasks) {
    if (new Set(task.dependsOn).size !== task.dependsOn.length) {
      throw new Error(`Task "${task.id}" has a dependency more than once.`);
    }
    for (const dependencyId of task.dependsOn) {
      if (dependencyId === task.id) {
        throw new Error(`Task "${task.id}" cannot depend on itself.`);
      }
      if (!taskIds.has(dependencyId)) {
        throw new Error(`Task "${task.id}" depends on missing task "${dependencyId}".`);
      }
    }
  }

  const remainingDependencies = new Map(
    input.tasks.map((task) => [task.id, task.dependsOn.length]),
  );
  const dependents = new Map<string, string[]>();
  for (const task of input.tasks) {
    for (const dependencyId of task.dependsOn) {
      const next = dependents.get(dependencyId) ?? [];
      next.push(task.id);
      dependents.set(dependencyId, next);
    }
  }

  const ready = [...remainingDependencies]
    .filter(([, count]) => count === 0)
    .map(([id]) => id);
  let visited = 0;

  while (ready.length > 0) {
    const id = ready.pop();
    if (id === undefined) break;

    visited++;
    for (const dependentId of dependents.get(id) ?? []) {
      const count = remainingDependencies.get(dependentId);
      if (count === undefined) {
        throw new Error(`Task "${dependentId}" was not found.`);
      }

      const nextCount = count - 1;
      remainingDependencies.set(dependentId, nextCount);
      if (nextCount === 0) ready.push(dependentId);
    }
  }

  if (visited !== input.tasks.length) {
    throw new Error('This pipeline has a dependency cycle.');
  }
}

export async function runTasks(
  definitions: TaskDefinition[],
  taskRuns: TaskRun[],
  execute: (task: TaskDefinition) => Promise<void>,
  onChange: () => void,
  concurrency = 3,
): Promise<void> {
  const definitionsById = new Map(definitions.map((task) => [task.id, task]));
  const runsById = new Map(taskRuns.map((task) => [task.taskId, task]));
  const active = new Map<string, Promise<void>>();
  const getDefinition = (id: string): TaskDefinition => {
    const definition = definitionsById.get(id);
    if (!definition) throw new Error(`Task "${id}" has no definition.`);
    return definition;
  };
  const getRun = (id: string): TaskRun => {
    const run = runsById.get(id);
    if (!run) throw new Error(`Task "${id}" has no run state.`);
    return run;
  };

  while (taskRuns.some((task) => task.status === 'pending' || task.status === 'running')) {
    for (const run of taskRuns) {
      if (run.status !== 'pending') continue;
      const definition = getDefinition(run.taskId);

      const blocked = definition.dependsOn.some((id) => {
        const dependency = getRun(id);
        return dependency.status === 'failed' || dependency.status === 'blocked';
      });
      if (blocked) {
        run.status = 'blocked';
        run.error = 'A dependency did not succeed.';
        onChange();
      }
    }

    for (const run of taskRuns) {
      if (active.size >= concurrency) break;
      if (run.status !== 'pending') continue;

      const definition = getDefinition(run.taskId);

      const ready = definition.dependsOn.every(
        (id) => getRun(id).status === 'succeeded',
      );
      if (!ready) continue;

      run.status = 'running';
      const startedAt = Date.now();
      run.startedAt = new Date(startedAt).toISOString();
      onChange();

      const promise = (async () => {
        try {
          await execute(definition);
          run.status = 'succeeded';
        } catch (err: unknown) {
          run.status = 'failed';
          run.error = err instanceof Error ? err.message : String(err);
        } finally {
          const finishedAt = Date.now();
          run.finishedAt = new Date(finishedAt).toISOString();
          run.durationMs = Math.max(0, finishedAt - startedAt);
          onChange();
        }
      })();

      active.set(run.taskId, promise);
    }

    if (active.size === 0) {
      throw new Error('The pipeline has tasks that cannot be scheduled.');
    }

    const completedId = await Promise.race(
      [...active].map(([id, promise]) => promise.then(() => id)),
    );
    active.delete(completedId);
  }
}
