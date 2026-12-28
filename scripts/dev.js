const { concurrently } = require('concurrently');

const { result } = concurrently(
  [
    'tsx watch --tsconfig backend/tsconfig.json backend/src/main.ts',
    'vite --config frontend/vite.config.ts',
  ],
  {
    names: ['backend', 'frontend'],
    prefix: 'name',
    killOthers: ['failure'],
  },
);

result.catch(() => {
  process.exitCode = 1;
});
