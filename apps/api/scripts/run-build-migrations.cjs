const { spawnSync } = require('node:child_process');
const path = require('node:path');

if (process.env.RUN_BUILD_MIGRATIONS !== 'true' || !process.env.DATABASE_URL) {
  console.log(
    '[build:vercel] Skipping build-time migrations (RUN_BUILD_MIGRATIONS != true or DATABASE_URL unset).',
  );
  process.exit(0);
}

const apiRoot = path.resolve(__dirname, '..');
const typeormCli = path.resolve(apiRoot, 'node_modules/typeorm/cli.js');
const dataSourcePath = path.resolve(apiRoot, 'dist/database/data-source.js');

console.log('[build:vercel] Running TypeORM migrations...');
const result = spawnSync(
  process.execPath,
  [typeormCli, 'migration:run', '-d', dataSourcePath],
  {
    cwd: apiRoot,
    stdio: 'inherit',
  },
);

if (result.error) {
  console.error('[build:vercel] Failed to invoke TypeORM CLI:', result.error);
  process.exit(1);
}

process.exit(result.status ?? 1);
