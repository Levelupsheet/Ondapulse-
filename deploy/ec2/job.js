import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import pg from 'pg';

function run(file, args = []) {
  const result = spawnSync(process.execPath, [file, ...args], { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

switch (process.argv[2]) {
  case 'migrate': {
    if (!process.env.DATABASE_URL) throw new Error('Set the OndaPulse DATABASE_URL first.');
    const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    try {
      await client.query(await readFile(new URL('../../server/schema.sql', import.meta.url), 'utf8'));
    } finally {
      await client.end();
    }
    break;
  }
  case 'full':
    run('server/scan.js', ['full']);
    if (process.env.OPENAI_API_KEY && Number(process.env.AI_MONTHLY_BUDGET_USD) > 0) {
      run('server/research-job.js');
    }
    break;
  case 'intraday':
  case 'crypto':
    run('server/scan.js', [process.argv[2]]);
    break;
  default:
    throw new Error('Expected migrate, full, intraday, or crypto.');
}
