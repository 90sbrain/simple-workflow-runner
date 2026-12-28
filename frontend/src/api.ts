import type { Dashboard, Pipeline, PipelineDefinition, PipelineInput, PipelineRun } from './types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options?.headers },
  });

  if (!res.ok) {
    let body: unknown;
    try {
      body = await res.json();
    } catch (err: unknown) {
      if (!(err instanceof SyntaxError)) throw err;
    }

    const message = typeof body === 'object'
      && body !== null
      && 'message' in body
      && typeof body.message === 'string'
      ? body.message
      : `Request failed (${res.status}).`;
    throw new Error(message);
  }

  return res.json() as Promise<T>;
}

export async function getInitialDashboard(): Promise<Dashboard> {
  const [pipelines, runs] = await Promise.all([
    request<Pipeline[]>('/api/pipelines'),
    request<PipelineRun[]>('/api/runs'),
  ]);
  return { pipelines, runs };
}

export function createPipeline(input: PipelineInput): Promise<PipelineDefinition> {
  return request<PipelineDefinition>('/api/pipelines', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function startPipelineRun(pipelineId: string): Promise<PipelineRun> {
  return request<PipelineRun>(`/api/pipelines/${pipelineId}/runs`, {
    method: 'POST',
  });
}
