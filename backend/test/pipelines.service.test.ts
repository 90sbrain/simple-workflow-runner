import assert from 'node:assert/strict';
import test from 'node:test';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { PipelinesService } from '../src/pipelines.service';

test('returns HTTP 400 with the original validation message', () => {
  const service = new PipelinesService();

  assert.throws(
    () => service.createPipeline({ name: '', tasks: [] }),
    (err: unknown) => err instanceof BadRequestException
      && err.getStatus() === 400
      && err.message === 'Pipeline name is required.',
  );
});

test('rejects a second run while the pipeline already has an active run', () => {
  const service = new PipelinesService();
  Object.assign(service, {
    data: {
      pipelines: [{
        id: 'pipeline-1',
        name: 'Pipeline',
        tasks: [],
        createdAt: new Date().toISOString(),
      }],
      runs: [{
        id: 'run-1',
        pipelineId: 'pipeline-1',
        pipelineName: 'Pipeline',
        status: 'running',
        createdAt: new Date().toISOString(),
        taskDefinitions: [],
        tasks: [],
      }],
    },
  });

  assert.throws(() => service.startRun('pipeline-1'), ConflictException);
});
