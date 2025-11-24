import { describe, expect, it } from 'vitest';
import { marketOrderSchema } from '../models/validators';

describe('Order validation', () => {
  it('rejects unsupported tokens', () => {
    const result = marketOrderSchema.safeParse({ tokenIn: 'ABC', tokenOut: 'USDC', amountIn: 1 });
    expect(result.success).toBe(false);
  });

  it('rejects non-positive amounts', () => {
    const result = marketOrderSchema.safeParse({ tokenIn: 'SOL', tokenOut: 'USDC', amountIn: 0 });
    expect(result.success).toBe(false);
  });
});

