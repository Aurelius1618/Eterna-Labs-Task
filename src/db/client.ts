import { Pool } from 'pg';
import { newDb } from 'pg-mem';
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { env } from '../utils/env';
import { logger } from '../utils/logger';

const log = logger('db');

let pool: Pool | null = null;

const usePgMem = env.databaseUrl.startsWith('pgmem://');

function initPgMemPool(): Pool {
  const memDb = newDb();
  const migrationsDir = join(__dirname, '..', '..', 'db', 'migrations');
  const files = readdirSync(migrationsDir).filter((file) => file.endsWith('.sql')).sort();
  files.forEach((file) => {
    const sql = readFileSync(join(migrationsDir, file), 'utf-8');
    memDb.public.none(sql);
  });
  const adapter = memDb.adapters.createPg();
  const MemPool = adapter.Pool;
  log.info('Initialized in-memory Postgres via pg-mem');
  return new MemPool();
}

export function getPool(): Pool {
  if (pool) {
    return pool;
  }

  pool = usePgMem ? initPgMemPool() : new Pool({ connectionString: env.databaseUrl });
  pool.on('error', (err: Error) => log.error('Unexpected PG error', { error: err.message }));
  return pool;
}

export function setPool(customPool: Pool) {
  pool = customPool;
}

export async function query<T extends Record<string, any> = any>(text: string, params: unknown[] = []) {
  const client = await getPool().connect();
  try {
    const res = await client.query<T>(text, params);
    return res;
  } finally {
    client.release();
  }
}

