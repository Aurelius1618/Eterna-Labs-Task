import { Queue, Worker, JobsOptions } from 'bullmq';
import IORedis, { RedisOptions } from 'ioredis';
import { logger } from '../utils/logger';
import { processOrderPipeline, orderService } from '../services/orderService';
import { emitOrderUpdate } from '../ws/orderSocket';
import { resolveRedisUrl } from '../utils/runtimeRedis';

export const ORDER_QUEUE_NAME = 'order-execution';
export const ORDER_QUEUE_CONCURRENCY = 10;

const log = logger('order-queue');

let queue: Queue | null = null;
let worker: Worker | null = null;
let redisUrlPromise: Promise<string> | null = null;

const redisOptions: RedisOptions = {
  maxRetriesPerRequest: null
};

const jobOptions: JobsOptions = {
  attempts: 3,
  backoff: {
    type: 'exponential',
    delay: 500
  },
  removeOnComplete: true,
  removeOnFail: false
};

function createRedisConnection(redisUrl: string) {
  return new IORedis(redisUrl, { ...redisOptions });
}

async function ensureRedisUrl() {
  if (!redisUrlPromise) {
    redisUrlPromise = resolveRedisUrl();
  }
  return redisUrlPromise;
}

export async function initOrderQueue() {
  if (process.env.SKIP_QUEUE === 'true') {
    log.info('Queue initialization skipped via SKIP_QUEUE flag');
    return null;
  }

  if (queue && worker) {
    return { queue, worker };
  }

  const redisUrl = await ensureRedisUrl();
  const connection = createRedisConnection(redisUrl);
  queue = new Queue(ORDER_QUEUE_NAME, { connection });

  worker = new Worker(
    ORDER_QUEUE_NAME,
    async (job) => {
      await processOrderPipeline(job.data.orderId);
    },
    {
      connection: createRedisConnection(redisUrl),
      concurrency: ORDER_QUEUE_CONCURRENCY
    }
  );

  worker.on('failed', async (job, err) => {
    if (!job) return;
    log.error('Job failed', { orderId: job.data.orderId, attemptsMade: job.attemptsMade, error: err.message });
    await handleJobFailure(job.data.orderId, err, job.attemptsMade ?? 0, job.opts.attempts ?? jobOptions.attempts ?? 1);
  });

  worker.on('completed', (job) => log.info('Order completed', { orderId: job.data.orderId }));

  log.info('Order queue initialized');
  return { queue, worker };
}

export async function enqueueOrder(orderId: string) {
  if (!queue) {
    await initOrderQueue();
  }

  if (!queue) {
    throw new Error('Order queue is not initialized');
  }

  await queue.add('execute-order', { orderId }, jobOptions);
}

export function getJobOptions() {
  return jobOptions;
}

export async function handleJobFailure(orderId: string, error: Error, attemptsMade: number, maxAttempts: number) {
  const finalAttempt = attemptsMade >= maxAttempts;
  if (finalAttempt) {
    await orderService.updateOrder(orderId, { status: 'failed', failureReason: error.message });
    emitOrderUpdate(orderId, { status: 'failed', error: error.message });
  }
  return finalAttempt;
}

export async function resetQueue() {
  if (queue) {
    if (typeof (queue as any).close === 'function') {
      await (queue as any).close();
    }
  }
  if (worker) {
    if (typeof (worker as any).close === 'function') {
      await (worker as any).close();
    }
  }
  queue = null;
  worker = null;
  redisUrlPromise = null;
}

