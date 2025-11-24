import { describe, expect, it, vi, beforeEach } from 'vitest';
import { DexRouter } from '../services/dexRouter';
import type { Order } from '../models/Order';
import type { DexVenue } from '../models/Order';

const { infoSpy } = vi.hoisted(() => ({
  infoSpy: vi.fn()
}));

vi.mock('../utils/logger', () => ({
  logger: () => ({
    info: infoSpy,
    error: vi.fn(),
    warn: vi.fn()
  })
}));

class DeterministicMockRouter {
  private calls: Record<string, number> = { raydium: 0, meteora: 0 };
  constructor(private readonly prices: { MOCK_RAYDIUM: { price: number; fee: number }; MOCK_METEORA: { price: number; fee: number } }) {}
  async getRaydiumQuote() {
    this.calls.raydium += 1;
    return { dex: 'MOCK_RAYDIUM', tokenIn: 'SOL', tokenOut: 'USDC', amountIn: 1, ...this.prices.MOCK_RAYDIUM };
  }
  async getMeteoraQuote() {
    this.calls.meteora += 1;
    return { dex: 'MOCK_METEORA', tokenIn: 'SOL', tokenOut: 'USDC', amountIn: 1, ...this.prices.MOCK_METEORA };
  }
  async executeSwap() {
    return { txHash: 'mock', executedPrice: 1 };
  }
  getCallCounts() {
    return this.calls;
  }
}

const baseOrder: Order = {
  id: 'order-1',
  tokenIn: 'SOL',
  tokenOut: 'USDC',
  amountIn: 1,
  status: 'pending',
  createdAt: new Date(),
  updatedAt: new Date()
};

describe('DexRouter', () => {
  beforeEach(() => {
    infoSpy.mockClear();
  });

  it('chooses the quote with the best effective price', async () => {
    const mockRouter = new DeterministicMockRouter({
      MOCK_RAYDIUM: { price: 100, fee: 0.003 },
      MOCK_METEORA: { price: 101, fee: 0.002 }
    });
    const router = new DexRouter(mockRouter as any);
    const routed = await router.route(baseOrder);
    expect(routed.dex).toBe('MOCK_METEORA');
    expect(routed.effectivePrice).toBeCloseTo(101 * (1 - 0.002));
  });

  it('requests quotes from both Raydium and Meteora', async () => {
    const mockRouter = new DeterministicMockRouter({
      MOCK_RAYDIUM: { price: 100, fee: 0.003 },
      MOCK_METEORA: { price: 99, fee: 0.002 }
    });
    const router = new DexRouter(mockRouter as any);
    await router.route(baseOrder);
    const counts = mockRouter.getCallCounts();
    expect(counts.raydium).toBe(1);
    expect(counts.meteora).toBe(1);
  });

  it('logs routing decisions with prices and chosen dex', async () => {
    const mockRouter = new DeterministicMockRouter({
      MOCK_RAYDIUM: { price: 96, fee: 0.003 },
      MOCK_METEORA: { price: 100, fee: 0.002 }
    });
    const router = new DexRouter(mockRouter as any);
    await router.route(baseOrder);
    expect(infoSpy).toHaveBeenCalledWith(
      'Routing decision',
      expect.objectContaining({
        orderId: baseOrder.id,
        chosenDex: 'MOCK_METEORA',
        raydiumPrice: 96,
        meteoraPrice: 100
      })
    );
  });
});

