import { RedisMemoryServer } from 'redis-memory-server';
import { env } from './env';
import { logger } from './logger';

const log = logger('redis-runtime');

let redisServer: RedisMemoryServer | null = null;
let cachedUrl: string | null = null;

export async function resolveRedisUrl(): Promise<string> {
  const configuredUrl = process.env.REDIS_URL ?? env.redisUrl;

  if (configuredUrl !== 'memory') {
    return configuredUrl;
  }

  if (process.env.USE_EMBEDDED_REDIS === 'false') {
    throw new Error('REDIS_URL is set to memory but embedded Redis is disabled');
  }

  if (!redisServer) {
    redisServer = new RedisMemoryServer();
  }

  if (!cachedUrl) {
    const host = await redisServer.getHost();
    const port = await redisServer.getPort();
    cachedUrl = `redis://${host}:${port}`;
    log.info('Embedded Redis started', { url: cachedUrl });
  }

  return cachedUrl;
}

export async function stopEmbeddedRedis() {
  if (redisServer) {
    await redisServer.stop();
    redisServer = null;
    cachedUrl = null;
    log.info('Embedded Redis stopped');
  }
}

