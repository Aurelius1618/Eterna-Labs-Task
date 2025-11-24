import { DexVenue, Order } from '../models/Order';
import { logger } from '../utils/logger';
import { MockDexRouter, MockQuote } from './mockDexRouter';

export interface RoutedQuote extends MockQuote {
  effectivePrice: number;
}

const log = logger('dex-router');

export class DexRouter {
  constructor(private readonly mockRouter: MockDexRouter = new MockDexRouter()) {}

  async route(order: Order): Promise<RoutedQuote> {
    const [raydium, meteora] = await Promise.all([
      this.mockRouter.getRaydiumQuote(order.tokenIn, order.tokenOut, order.amountIn),
      this.mockRouter.getMeteoraQuote(order.tokenIn, order.tokenOut, order.amountIn)
    ]);

    const raydiumEffective = raydium.price * (1 - raydium.fee);
    const meteoraEffective = meteora.price * (1 - meteora.fee);

    const chosen = raydiumEffective >= meteoraEffective ? { ...raydium, effectivePrice: raydiumEffective } : { ...meteora, effectivePrice: meteoraEffective };

    log.info('Routing decision', {
      orderId: order.id,
      raydiumPrice: raydium.price,
      raydiumFee: raydium.fee,
      meteoraPrice: meteora.price,
      meteoraFee: meteora.fee,
      chosenDex: chosen.dex,
      effectivePrice: chosen.effectivePrice
    });

    return chosen;
  }

  async execute(dex: DexVenue, order: Order) {
    log.info('Executing swap', { orderId: order.id, dex });
    return this.mockRouter.executeSwap(dex, order);
  }
}

