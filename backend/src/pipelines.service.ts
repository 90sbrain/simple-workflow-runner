import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { OnModuleInit } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import { runTasks, validatePipeline } from './workflow';
import type {
  Pipeline,
  PipelineInput,
  PipelineRun,
  TaskDefinition,
  TaskRun,
} from './workflow';

interface SavedData {
  pipelines: Pipeline[];
  runs: PipelineRun[];
}

@Injectable()
export class PipelinesService implements OnModuleInit {
  private readonly logger = new Logger(PipelinesService.name);
  private readonly filePath = join(process.cwd(), 'data', 'workflows.json');
  private data: SavedData = { pipelines: [], runs: [] };
  private writeQueue = Promise.resolve();

  async onModuleInit(): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });

    try {
      this.data = JSON.parse(await readFile(this.filePath, 'utf8')) as SavedData;
    } catch (err: unknown) {
      if (
        !(err instanceof Error)
        || !('code' in err)
        || err.code !== 'ENOENT'
      ) {
        throw err;
      }

      this.data = { pipelines: [], runs: [] };
      await writeFile(this.filePath, JSON.stringify(this.data, null, 2));
    }
  }

  getPipelines() {
    return this.data.pipelines.map((pipeline) => {
      const latestRun = this.data.runs.find((run) => run.pipelineId === pipeline.id);
      return {
        ...pipeline,
        latestRunStatus: latestRun?.status ?? 'not_started',
      };
    });
  }

  getRuns(): PipelineRun[] {
    return this.data.runs;
  }

  getRun(id: string): PipelineRun {
    const run = this.data.runs.find((item) => item.id === id);
    if (!run) throw new NotFoundException(`Run "${id}" was not found.`);
    return run;
  }

  createPipeline(input: PipelineInput): Pipeline {
    try {
      validatePipeline(input);
    } catch (err: unknown) {
      if (err instanceof Error) {
        throw new BadRequestException(err.message);
      }
      throw err;
    }

    const pipeline: Pipeline = {
      id: randomUUID(),
      name: input.name.trim(),
      tasks: structuredClone(input.tasks),
      createdAt: new Date().toISOString(),
    };
    this.data.pipelines.unshift(pipeline);
    this.save();
    return pipeline;
  }

  startRun(pipelineId: string): PipelineRun {
    const pipeline = this.data.pipelines.find((item) => item.id === pipelineId);
    if (!pipeline) throw new NotFoundException(`Pipeline "${pipelineId}" was not found.`);

    const activeRun = this.data.runs.find(
      (run) => run.pipelineId === pipelineId && (run.status === 'queued' || run.status === 'running'),
    );
    if (activeRun) {
      throw new ConflictException(`Pipeline "${pipeline.name}" already has an active run.`);
    }

    const taskDefinitions = structuredClone(pipeline.tasks);
    const run: PipelineRun = {
      id: randomUUID(),
      pipelineId: pipeline.id,
      pipelineName: pipeline.name,
      status: 'queued',
      createdAt: new Date().toISOString(),
      taskDefinitions,
      tasks: taskDefinitions.map((task): TaskRun => ({
        taskId: task.id,
        taskName: task.name,
        status: 'pending',
      })),
    };

    this.data.runs.unshift(run);
    this.save();
    void this.executeRun(run);
    return run;
  }

  getDashboard() {
    return { pipelines: this.getPipelines(), runs: this.getRuns() };
  }

  private async executeRun(run: PipelineRun): Promise<void> {
    try {
      run.status = 'running';
      run.startedAt = new Date().toISOString();
      this.save();

      await runTasks(
        run.taskDefinitions,
        run.tasks,
        (task) => this.executeTask(task),
        () => this.save(),
      );

      run.status = run.tasks.some((task) => task.status === 'failed' || task.status === 'blocked')
        ? 'failed'
        : 'succeeded';
    } catch (err: unknown) {
      this.logger.error(
        `Run ${run.id} could not finish.`,
        err instanceof Error ? err.stack : String(err),
      );
      run.status = 'failed';
    } finally {
      run.finishedAt = new Date().toISOString();
      this.save();
    }
  }

  private async executeTask(task: TaskDefinition): Promise<void> {
    if (task.type === 'fail') {
      throw new Error(task.failureMessage?.trim() || 'This task was set to fail.');
    }

    await setTimeout(task.durationMs);
  }

  private save(): void {
    const contents = JSON.stringify(this.data, null, 2);
    this.writeQueue = this.writeQueue
      .then(() => writeFile(this.filePath, contents))
      .catch((err: unknown) => {
        this.logger.error(
          'Could not persist workflow data.',
          err instanceof Error ? err.stack : String(err),
        );
      });
  }
}
