import { newDb } from 'pg-mem';
import { readFileSync } from 'fs';
import { join } from 'path';
import type { Pool } from 'pg';
import { setPool } from '../../src/db/client';

export async function setupTestDb() {
  const db = newDb();
  const adapter = db.adapters.createPg();
  const TestPool = adapter.Pool;
  const pool: Pool = new TestPool();
  const migrationPath = join(__dirname, '../../db/migrations/001_create_orders.sql');
  const sql = readFileSync(migrationPath, 'utf-8');
  await pool.query(sql);
  setPool(pool);
  return { pool, db };
}

export class MockWebSocket {
  public messages: string[] = [];
  public closed = false;
  onclose: (() => void) | null = null;

  send(message: string) {
    this.messages.push(message);
  }

  close() {
    this.closed = true;
    this.onclose?.();
  }
}

