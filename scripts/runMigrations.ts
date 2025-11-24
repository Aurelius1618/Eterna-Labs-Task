import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { query } from '../src/db/client';
import { logger } from '../src/utils/logger';

const log = logger('migrate');

async function run() {
  const dir = join(__dirname, '..', 'db', 'migrations');
  const files = readdirSync(dir).filter((file) => file.endsWith('.sql')).sort();

  for (const file of files) {
    const sql = readFileSync(join(dir, file), 'utf-8');
    log.info(`Running migration ${file}`);
    await query(sql);
  }

  log.info('Migrations completed');
  process.exit(0);
}

run().catch((err) => {
  log.error('Migration failed', { error: err.message });
  process.exit(1);
});

