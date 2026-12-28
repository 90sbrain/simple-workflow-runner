import { useState } from 'react';
import type { FormEvent } from 'react';
import { createPipeline } from './api';
import type { PipelineInput, TaskDefinition, TaskType } from './types';

interface PipelineFormProps {
  onClearError: () => void;
  onError: (message: string) => void;
}

function PipelineForm({ onClearError, onError }: PipelineFormProps) {
  const [pipelineName, setPipelineName] = useState('');
  const [tasks, setTasks] = useState<TaskDefinition[]>([]);
  const [saving, setSaving] = useState(false);

  function addTask() {
    const nextTaskName = `Task ${tasks.length + 1}`;
    setTasks((prev) => [...prev, {
      id: crypto.randomUUID(),
      name: nextTaskName,
      type: 'wait',
      dependsOn: [],
      durationMs: 1000,
    }]);
  }

  function updateTask(id: string, update: Partial<TaskDefinition>) {
    setTasks((prev) => prev.map((task) => task.id === id ? { ...task, ...update } : task));
  }

  function removeTask(id: string) {
    setTasks((prev) => prev
      .filter((task) => task.id !== id)
      .map((task) => ({
        ...task,
        dependsOn: task.dependsOn.filter((dependency) => dependency !== id),
      })));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onClearError();
    setSaving(true);

    const input: PipelineInput = { name: pipelineName, tasks };
    try {
      await createPipeline(input);
      setPipelineName('');
      setTasks([]);
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Could not create pipeline.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="panel builder-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">GET STARTED</p>
          <h2>New pipeline</h2>
        </div>
        <span className="step-number">01</span>
      </div>

      <form onSubmit={handleSubmit}>
        <label className="field-label" htmlFor="pipeline-name">Pipeline name</label>
        <input
          id="pipeline-name"
          className="text-input"
          value={pipelineName}
          onChange={(event) => setPipelineName(event.target.value)}
          placeholder="e.g. Daily report"
          required
        />

        <div className="task-heading">
          <label className="field-label">Tasks <span>{tasks.length}</span></label>
          <button className="text-button" type="button" onClick={addTask}>+ Add task</button>
        </div>

        {tasks.length === 0 ? (
          <div className="empty-tasks">
            <span className="empty-icon">＋</span>
            <p>Start with a task</p>
            <small>Tasks can run in parallel or wait on each other.</small>
            <button type="button" className="small-button" onClick={addTask}>Add your first task</button>
          </div>
        ) : (
          <div className="task-list">
            {tasks.map((task, index) => (
              <article className="task-card" key={task.id}>
                <div className="task-card-top">
                  <span className="task-index">{String(index + 1).padStart(2, '0')}</span>
                  <input
                    className="task-name"
                    aria-label={`Task ${index + 1} name`}
                    value={task.name}
                    onChange={(event) => updateTask(task.id, { name: event.target.value })}
                    required
                  />
                  <button
                    type="button"
                    className="remove-button"
                    onClick={() => removeTask(task.id)}
                    aria-label={`Remove ${task.name}`}
                  >×</button>
                </div>
                <div className="task-options">
                  <select
                    aria-label={`Task ${index + 1} type`}
                    value={task.type}
                    onChange={(event) => {
                      const type: TaskType = event.target.value === 'wait' ? 'wait' : 'fail';
                      updateTask(task.id, type === 'wait'
                        ? { type, durationMs: 1000, failureMessage: undefined }
                        : { type, durationMs: undefined, failureMessage: 'This task was set to fail.' });
                    }}
                  >
                    <option value="wait">Wait (succeeds)</option>
                    <option value="fail">Fail (demo)</option>
                  </select>
                  {task.type === 'wait' ? (
                    <label className="duration-field">
                      <input
                        type="number"
                        min="0"
                        max="30000"
                        value={task.durationMs}
                        onChange={(event) => updateTask(task.id, {
                          durationMs: Number(event.target.value),
                        })}
                        aria-label={`Task ${index + 1} wait time`}
                      />
                      <span>ms</span>
                    </label>
                  ) : (
                    <input
                      className="failure-input"
                      value={task.failureMessage}
                      onChange={(event) => updateTask(task.id, {
                        failureMessage: event.target.value,
                      })}
                      aria-label={`Task ${index + 1} failure message`}
                      placeholder="Failure message"
                    />
                  )}
                </div>
                {index > 0 && (
                  <fieldset className="dependencies">
                    <legend>Run after</legend>
                    <div className="dependency-options">
                      {tasks.filter((candidate) => candidate.id !== task.id).map((candidate) => (
                        <label key={candidate.id} className="check-label">
                          <input
                            type="checkbox"
                            checked={task.dependsOn.includes(candidate.id)}
                            onChange={(event) => updateTask(task.id, {
                              dependsOn: event.target.checked
                                ? [...task.dependsOn, candidate.id]
                                : task.dependsOn.filter((id) => id !== candidate.id),
                            })}
                          />
                          {candidate.name || candidate.id}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                )}
              </article>
            ))}
          </div>
        )}

        <button className="primary-button create-button" type="submit" disabled={saving || tasks.length === 0}>
          {saving ? 'Saving…' : 'Create pipeline'}
          <span aria-hidden="true">→</span>
        </button>
      </form>
    </section>
  );
}

export default PipelineForm;
