import { DexVenue } from '../models/Order';

export interface MockQuote {
  dex: DexVenue;
  price: number;
  fee: number;
  tokenIn: string;
  tokenOut: string;
  amountIn: number;
}

const BASE_PRICES: Record<string, number> = {
  'SOL-USDC': 125,
  'USDC-SOL': 1 / 125,
  'RAY-USDC': 0.22,
  'USDC-RAY': 1 / 0.22
};

const randomWithin = (min: number, max: number, randomFn = Math.random) => min + (max - min) * randomFn();

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class MockDexRouter {
  constructor(private readonly randomFn: () => number = Math.random) {}

  private basePrice(tokenIn: string, tokenOut: string) {
    return (
      BASE_PRICES[`${tokenIn}-${tokenOut}`] ||
      Number((this.randomFn() * 5 + 1).toFixed(4)) // default random-ish price to avoid divide-by-zero
    );
  }

  async getRaydiumQuote(tokenIn: string, tokenOut: string, amountIn: number): Promise<MockQuote> {
    await sleep(200);
    const price = this.basePrice(tokenIn, tokenOut) * randomWithin(0.98, 1.02, this.randomFn);
    return { dex: 'MOCK_RAYDIUM', price, fee: 0.003, tokenIn, tokenOut, amountIn };
  }

  async getMeteoraQuote(tokenIn: string, tokenOut: string, amountIn: number): Promise<MockQuote> {
    await sleep(200);
    const price = this.basePrice(tokenIn, tokenOut) * randomWithin(0.97, 1.025, this.randomFn);
    return { dex: 'MOCK_METEORA', price, fee: 0.002, tokenIn, tokenOut, amountIn };
  }

  async executeSwap(dex: DexVenue, { tokenIn, tokenOut, amountIn }: { tokenIn: string; tokenOut: string; amountIn: number }) {
    await sleep(2000 + this.randomFn() * 1000);
    const quote = dex === 'MOCK_RAYDIUM' ? await this.getRaydiumQuote(tokenIn, tokenOut, amountIn) : await this.getMeteoraQuote(tokenIn, tokenOut, amountIn);
    const executedPrice = quote.price * randomWithin(0.995, 1.005, this.randomFn);
    const txHash = `${dex}_${Date.now().toString(36)}_${Math.floor(this.randomFn() * 1e6)}`;
    return { txHash, executedPrice };
  }
}

