import { describe, expect, it, beforeEach } from 'vitest';
import { setupTestDb } from './testUtils';
import { orderService, processOrderPipeline } from '../services/orderService';
import type { DexRouter } from '../services/dexRouter';
import type { Order, DexVenue } from '../models/Order';
import { handleJobFailure } from '../queue/orderQueue';

class StubDexRouter {
  constructor(private readonly executeFn?: () => Promise<{ txHash: string; executedPrice: number }>) {}
  async route(_order: Order) {
    return {
      dex: 'MOCK_RAYDIUM' as DexVenue,
      tokenIn: 'SOL',
      tokenOut: 'USDC',
      amountIn: 1,
      price: 100,
      fee: 0.003,
      effectivePrice: 100 * (1 - 0.003)
    };
  }
  async execute(_dex: DexVenue, _order: Order) {
    if (this.executeFn) {
      return this.executeFn();
    }
    return { txHash: 'mock_hash', executedPrice: 101 };
  }
}

describe('Order pipeline', () => {
  beforeEach(async () => {
    await setupTestDb();
  });

  it('persists status transitions and confirms on success', async () => {
    const order = await orderService.createOrder({ tokenIn: 'SOL', tokenOut: 'USDC', amountIn: 1 });
    const events: string[] = [];
    await processOrderPipeline(order.id, {
      dexRouter: new StubDexRouter() as unknown as DexRouter,
      emitter: (_orderId, payload) => events.push(payload.status as string)
    });

    const updated = await orderService.getOrder(order.id);
    expect(updated?.status).toBe('confirmed');
    expect(updated?.dex).toBe('MOCK_RAYDIUM');
    expect(updated?.executedPrice).toBeDefined();
    expect(updated?.txHash).toBeDefined();
    expect(events).toContain('routing');
    expect(events).toContain('submitted');
    expect(events.at(-1)).toBe('confirmed');
  });

  it('throws on execution error so the queue can retry and status remains submitted', async () => {
    const order = await orderService.createOrder({ tokenIn: 'SOL', tokenOut: 'USDC', amountIn: 1 });
    const router = new StubDexRouter(async () => {
      throw new Error('network');
    });
    await expect(
      processOrderPipeline(order.id, {
        dexRouter: router as unknown as DexRouter,
        emitter: () => {}
      })
    ).rejects.toThrow('network');

    const updated = await orderService.getOrder(order.id);
    expect(updated?.status).toBe('submitted');
    expect(updated?.failureReason).toBeNull();
  });

  it('marks order as failed on final retry via handleJobFailure', async () => {
    const order = await orderService.createOrder({ tokenIn: 'SOL', tokenOut: 'USDC', amountIn: 1 });
    const error = new Error('final failure');
    const final = await handleJobFailure(order.id, error, 3, 3);
    expect(final).toBe(true);
    const updated = await orderService.getOrder(order.id);
    expect(updated?.status).toBe('failed');
    expect(updated?.failureReason).toBe('final failure');
  });

  it('handles multiple orders concurrently to respect queue throughput expectations', async () => {
    const orders = await Promise.all([
      orderService.createOrder({ tokenIn: 'SOL', tokenOut: 'USDC', amountIn: 1 }),
      orderService.createOrder({ tokenIn: 'SOL', tokenOut: 'USDC', amountIn: 1 }),
      orderService.createOrder({ tokenIn: 'SOL', tokenOut: 'USDC', amountIn: 1 })
    ]);

    const router = new StubDexRouter(
      () =>
        new Promise((resolve) =>
          setTimeout(() => resolve({ txHash: `tx_${Math.random()}`, executedPrice: 99 }), 50)
        )
    );

    const start = Date.now();
    await Promise.all(
      orders.map((o) => processOrderPipeline(o.id, { dexRouter: router as unknown as DexRouter, emitter: () => {} }))
    );
    const duration = Date.now() - start;

    expect(duration).toBeLessThan(200);
  });
});

