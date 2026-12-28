import { useEffect, useRef, useState } from 'react';
import { getInitialDashboard, startPipelineRun } from './api';
import PipelineForm from './PipelineForm';
import type { Dashboard, PipelineStatus, TaskStatus } from './types';
import { formatDate, formatTime } from './utils';

function App() {
  const [dashboard, setDashboard] = useState<Dashboard>({ pipelines: [], runs: [] });
  const [selectedRunId, setSelectedRunId] = useState('');
  const [error, setError] = useState('');
  const [startingPipelineIds, setStartingPipelineIds] = useState<Set<string>>(() => new Set());
  const startingPipelineIdsRef = useRef(new Set<string>());

  useEffect(() => {
    let isOpen = true;

    getInitialDashboard()
      .then((initialDashboard) => {
        if (isOpen) setDashboard(initialDashboard);
      })
      .catch((err: unknown) => {
        if (isOpen) {
          setError(err instanceof Error ? err.message : 'Could not load dashboard.');
        }
      });

    const events = new EventSource('/api/events');
    events.onmessage = (message) => {
      if (!isOpen) return;

      setDashboard(JSON.parse(message.data) as Dashboard);
      setError((prev) => prev === 'Live updates disconnected. The browser will retry automatically.'
        ? ''
        : prev);
    };
    events.onerror = () => {
      if (isOpen) setError('Live updates disconnected. The browser will retry automatically.');
    };

    return () => {
      isOpen = false;
      events.close();
    };
  }, []);

  const selectedRun = dashboard.runs.find((run) => run.id === selectedRunId)
    ?? dashboard.runs[0];

  async function startRun(pipelineId: string) {
    const activeRun = dashboard.runs.some(
      (run) => run.pipelineId === pipelineId && (run.status === 'queued' || run.status === 'running'),
    );
    if (activeRun || startingPipelineIdsRef.current.has(pipelineId)) return;

    startingPipelineIdsRef.current.add(pipelineId);
    setStartingPipelineIds((prev) => new Set(prev).add(pipelineId));
    setError('');

    try {
      const run = await startPipelineRun(pipelineId);
      setDashboard((prev) => ({
        ...prev,
        runs: prev.runs.some((item) => item.id === run.id) ? prev.runs : [run, ...prev.runs],
      }));
      setSelectedRunId(run.id);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not start pipeline.');
    } finally {
      startingPipelineIdsRef.current.delete(pipelineId);
      setStartingPipelineIds((prev) => {
        const next = new Set(prev);
        next.delete(pipelineId);
        return next;
      });
    }
  }

  return (
    <main className="page">
      <header className="topbar">
        <a className="brand" href="#" aria-label="simple-workflow-runner home">
          <span className="brand-mark">S</span>
          <span>simple-workflow-runner</span>
        </a>
        <span className="live-indicator"><i /> Live updates on</span>
      </header>

      <section className="intro">
        <div>
          <p className="eyebrow">WORKFLOW AUTOMATION</p>
          <h1>Make work flow.</h1>
          <p className="subtitle">Build a pipeline, connect its tasks, and see every run unfold.</p>
        </div>
        <div className="intro-stat">
          <span>{dashboard.pipelines.length}</span>
          <small>pipelines</small>
        </div>
      </section>

      {error && (
        <div className="error-banner" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} aria-label="Dismiss error">×</button>
        </div>
      )}

      <div className="layout">
        <PipelineForm
          onClearError={() => setError('')}
          onError={setError}
        />

        <div className="right-column">
          <section className="panel">
            <div className="panel-heading compact-heading">
              <div>
                <p className="eyebrow">YOUR WORKFLOWS</p>
                <h2>Pipelines <span className="count-badge">{dashboard.pipelines.length}</span></h2>
              </div>
            </div>
            {dashboard.pipelines.length === 0 ? (
              <div className="empty-panel">
                <div className="empty-illustration">↗</div>
                <p>No pipelines yet</p>
                <small>Your new workflow will show up here.</small>
              </div>
            ) : (
              <div className="pipeline-list">
                {dashboard.pipelines.map((pipeline) => (
                  <article className="pipeline-row" key={pipeline.id}>
                    <div className="pipeline-icon">⌘</div>
                    <div className="pipeline-info">
                      <strong>{pipeline.name}</strong>
                      <small>{pipeline.tasks.length} tasks · {pipeline.tasks.filter((task) => task.dependsOn.length === 0).length} starting points</small>
                    </div>
                    <StatusBadge status={pipeline.latestRunStatus} />
                    <button
                      className="run-button"
                      type="button"
                      onClick={() => startRun(pipeline.id)}
                      disabled={startingPipelineIds.has(pipeline.id) || dashboard.runs.some(
                        (run) => run.pipelineId === pipeline.id && (run.status === 'queued' || run.status === 'running'),
                      )}
                    >
                      Run <span aria-hidden="true">→</span>
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="panel runs-panel">
            <div className="panel-heading compact-heading">
              <div>
                <p className="eyebrow">EXECUTION HISTORY</p>
                <h2>Recent runs <span className="count-badge">{dashboard.runs.length}</span></h2>
              </div>
            </div>
            {dashboard.runs.length === 0 ? (
              <div className="runs-empty">Runs will appear here when you start a pipeline.</div>
            ) : (
              <div className="run-list">
                {dashboard.runs.slice(0, 8).map((run) => (
                  <button
                    className={`run-row ${selectedRun?.id === run.id ? 'selected' : ''}`}
                    key={run.id}
                    type="button"
                    onClick={() => setSelectedRunId(run.id)}
                  >
                    <span className="run-dot" />
                    <span className="run-name">
                      <strong>{run.pipelineName}</strong>
                      <small>{formatDate(run.createdAt)}</small>
                    </span>
                    <StatusBadge status={run.status} />
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {selectedRun && (
        <section className="panel detail-panel">
          <div className="panel-heading compact-heading detail-heading">
            <div>
              <p className="eyebrow">RUN DETAILS</p>
              <h2>{selectedRun.pipelineName}</h2>
            </div>
            <StatusBadge status={selectedRun.status} />
          </div>
          <div className="task-run-list">
            {selectedRun.tasks.map((task, index) => (
              <article className="task-run" key={task.taskId}>
                <span className="task-index">{String(index + 1).padStart(2, '0')}</span>
                <div className="task-run-name">
                  <strong>{task.taskName}</strong>
                  <small>
                    {task.startedAt ? `${formatTime(task.startedAt)}${task.finishedAt ? ` – ${formatTime(task.finishedAt)}` : ' – running'}` : 'Waiting for dependencies'}
                    {task.durationMs !== undefined ? ` · ${task.durationMs} ms` : ''}
                  </small>
                  {task.error && <small className="task-error">{task.error}</small>}
                </div>
                <StatusBadge status={task.status} />
              </article>
            ))}
          </div>
        </section>
      )}

      <footer>
        <span>Built for clear, dependable workflows.</span>
        <span>Independent tasks run in parallel <i>·</i> Dependencies always come first</span>
      </footer>
    </main>
  );
}

function StatusBadge({ status }: { status: PipelineStatus | TaskStatus }) {
  const label = status.replace('_', ' ');
  return <span className={`status-badge status-${status}`}>{label}</span>;
}

export default App;
