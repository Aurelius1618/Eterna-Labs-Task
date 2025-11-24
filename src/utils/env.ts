import { config } from 'dotenv';

config();

interface EnvShape {
  PORT: number;
  NODE_ENV: string;
  REDIS_URL: string;
  DATABASE_URL: string;
}

const cache: Partial<Record<keyof EnvShape, string | number>> = {};

export function getEnv(key: keyof EnvShape, fallback?: string | number): string {
  if (cache[key] !== undefined) {
    return String(cache[key]);
  }

  const value = process.env[key] ?? (fallback !== undefined ? String(fallback) : undefined);

  if (value) {
    cache[key] = key === 'PORT' ? Number(value) : value;
    return String(value);
  }

  return '';
}

const isProd = process.env.NODE_ENV === 'production';
const defaultRedisUrl = isProd ? 'redis://localhost:6379' : 'memory';
const defaultDatabaseUrl = isProd ? 'postgres://postgres:postgres@localhost:5432/orders' : 'pgmem://memory';

export const env = {
  port: Number(getEnv('PORT', 4001)),
  nodeEnv: getEnv('NODE_ENV', 'development'),
  redisUrl: getEnv('REDIS_URL', defaultRedisUrl),
  databaseUrl: getEnv('DATABASE_URL', defaultDatabaseUrl)
};

