# simple-workflow-runner

A local workflow runner built with a NestJS backend and React/Vite frontend, both in TypeScript. It uses no database; workflow data is stored locally in a JSON file.

## Run it

Install dependencies once:

```sh
npm install
```

Start the API and React UI together:

```sh
npm run dev
```

Open the URL shown in the terminal (usually <http://localhost:5173>). The API listens on port 3000 and is reached through the development proxy. Swagger UI is available at <http://127.0.0.1:3000/api/docs>.

## Use it

- Add tasks and select any tasks they must wait for. Unselected tasks can run in parallel.
- `Wait` is a successful demo task; `Fail` lets you see how failures are handled.
- Start a pipeline from its card; only one run per pipeline can be active at a time. Select any run to inspect task status, timestamps, duration, and errors.
- Pipeline definitions and run history are saved in `data/workflows.json` (at the project root when started from the root directory).

## Test and build

```sh
npm test
npm run build
```

## Design notes and tradeoffs

- The dependency list is intentionally small: NestJS with Swagger, React/Vite, and `tsx` for local TypeScript execution. Tests use Node's built-in test runner.
- A task stores the IDs it depends on. The API validates task IDs, dependency references, and cycles before saving; invalid pipeline definitions return HTTP 400.
- The in-process scheduler starts up to three ready tasks at once—a small cap that demonstrates parallel execution while keeping resource use predictable for this local runner. A failure blocks only downstream tasks; independent branches continue. A run is marked failed if any task fails or is blocked.
- `GET /api/events` uses server-sent events to keep the UI current without polling. It sends a dashboard snapshot immediately and every 750 ms.
- A JSON file keeps local setup to one command and preserves history between restarts. This is appropriate for a single local process, not concurrent users or large workloads. A production system would use a transactional database and durable background workers.
- The built-in `Wait` and `Fail` task types demonstrate scheduling and failure handling without running arbitrary shell commands or needing external services. Real integrations can be added as explicit task types later.
- Runs save a copy of their task definitions, so edits to a pipeline do not change the graph already being executed.
