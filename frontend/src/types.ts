export type TaskType = 'wait' | 'fail';
export type TaskStatus = 'pending' | 'running' | 'succeeded' | 'failed' | 'blocked';
export type RunStatus = 'queued' | 'running' | 'succeeded' | 'failed';
export type PipelineStatus = RunStatus | 'not_started';

export interface TaskDefinition {
  id: string;
  name: string;
  type: TaskType;
  dependsOn: string[];
  durationMs?: number;
  failureMessage?: string;
}

export interface PipelineInput {
  name: string;
  tasks: TaskDefinition[];
}

export interface PipelineDefinition {
  id: string;
  name: string;
  tasks: TaskDefinition[];
  createdAt: string;
}

export interface Pipeline extends PipelineDefinition {
  latestRunStatus: PipelineStatus;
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

export interface PipelineRun {
  id: string;
  pipelineId: string;
  pipelineName: string;
  status: RunStatus;
  createdAt: string;
  startedAt?: string;
  finishedAt?: string;
  tasks: TaskRun[];
}

export interface Dashboard {
  pipelines: Pipeline[];
  runs: PipelineRun[];
}
