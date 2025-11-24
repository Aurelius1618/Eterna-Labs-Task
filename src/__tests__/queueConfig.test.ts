import { describe, expect, it, beforeEach, vi } from 'vitest';

const addMock = vi.fn();
const workerOnMock = vi.fn();
const workerCtor = vi.fn();

process.env.REDIS_URL = 'redis://test:6379';
process.env.USE_EMBEDDED_REDIS = 'false';

vi.mock('ioredis', () => {
  class MockRedis {
    duplicate() {
      return this;
    }
  }
  return { default: MockRedis };
});

vi.mock('bullmq', () => {
  class MockQueue {
    name: string;
    opts: unknown;
    constructor(name: string, opts: unknown) {
      this.name = name;
      this.opts = opts;
    }
    add = addMock;
  }

  class MockWorker {
    name: string;
    processor: (...args: any[]) => Promise<void>;
    opts: any;
    constructor(name: string, processor: (...args: any[]) => Promise<void>, opts: any) {
      this.name = name;
      this.processor = processor;
      this.opts = opts;
      workerCtor(name, processor, opts);
    }
    on(event: string, handler: (...args: any[]) => void) {
      workerOnMock(event, handler);
    }
  }

  return { Queue: MockQueue, Worker: MockWorker };
});

// Import after mocks
import { enqueueOrder, getJobOptions, initOrderQueue, ORDER_QUEUE_CONCURRENCY, resetQueue } from '../queue/orderQueue';

describe('Order queue configuration', () => {
  beforeEach(async () => {
    addMock.mockClear();
    workerCtor.mockClear();
    workerOnMock.mockClear();
    await resetQueue();
    process.env.SKIP_QUEUE = 'true';
  });

  it('sets worker concurrency to 10', async () => {
    process.env.SKIP_QUEUE = 'false';
    await initOrderQueue();
    expect(workerCtor).toHaveBeenCalledWith(
      'order-execution',
      expect.any(Function),
      expect.objectContaining({ concurrency: ORDER_QUEUE_CONCURRENCY })
    );
  });

  it('uses exponential backoff with 3 attempts when enqueueing jobs', async () => {
    process.env.SKIP_QUEUE = 'false';
    await initOrderQueue();
    await enqueueOrder('order-123');
    expect(addMock).toHaveBeenCalledWith(
      'execute-order',
      { orderId: 'order-123' },
      expect.objectContaining({
        attempts: 3,
        backoff: expect.objectContaining({ type: 'exponential', delay: 500 })
      })
    );
  });

  it('exposes job options helper for verification', () => {
    const options = getJobOptions();
    expect(options.attempts).toBe(3);
    const backoff = options.backoff as { type?: string; delay?: number } | undefined;
    expect(backoff?.type).toBe('exponential');
  });
});

