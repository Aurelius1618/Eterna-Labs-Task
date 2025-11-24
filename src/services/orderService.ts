import { randomUUID } from 'crypto';
import { query } from '../db/client';
import { CreateOrderInput, Order, OrderStatus } from '../models/Order';
import { marketOrderSchema, MarketOrderSchema } from '../models/validators';
import { logger } from '../utils/logger';
import { DexRouter } from './dexRouter';
import { emitOrderUpdate } from '../ws/orderSocket';

const log = logger('order-service');

const ORDER_COLUMNS =
  'id, token_in, token_out, amount_in, status, dex, executed_price, tx_hash, failure_reason, created_at, updated_at';

const toOrder = (row: any): Order => ({
  id: row.id,
  tokenIn: row.token_in,
  tokenOut: row.token_out,
  amountIn: Number(row.amount_in),
  status: row.status,
  dex: row.dex,
  executedPrice: row.executed_price ? Number(row.executed_price) : undefined,
  txHash: row.tx_hash || undefined,
  failureReason: row.failure_reason,
  createdAt: row.created_at,
  updatedAt: row.updated_at
});

export class OrderService {
  async createOrder(input: CreateOrderInput): Promise<Order> {
    const parsed = this.validateInput(input);
    const id = randomUUID();
    const result = await query(
      `INSERT INTO orders (id, token_in, token_out, amount_in, status)
       VALUES ($1, $2, $3, $4, 'pending')
       RETURNING ${ORDER_COLUMNS}`,
      [id, parsed.tokenIn, parsed.tokenOut, parsed.amountIn]
    );

    const order = toOrder(result.rows[0]);
    log.info('Order created', { orderId: order.id, tokenIn: order.tokenIn, tokenOut: order.tokenOut, amountIn: order.amountIn });
    return order;
  }

  async getOrder(orderId: string): Promise<Order | null> {
    const result = await query(`SELECT ${ORDER_COLUMNS} FROM orders WHERE id = $1`, [orderId]);
    return result.rows[0] ? toOrder(result.rows[0]) : null;
  }

  async updateOrder(orderId: string, fields: Partial<Omit<Order, 'id' | 'tokenIn' | 'tokenOut' | 'amountIn' | 'createdAt' | 'updatedAt'>>) {
    const sets: string[] = [];
    const values: unknown[] = [];
    let idx = 1;

    Object.entries(fields).forEach(([key, value]) => {
      if (value === undefined) return;
      const column = key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
      if (key === 'failureReason' && value === null) {
        sets.push(`${column} = NULL`);
        return;
      }
      sets.push(`${column} = $${idx}`);
      values.push(value);
      idx += 1;
    });

    if (!sets.length) {
      return this.getOrder(orderId);
    }

    const sql = `UPDATE orders SET ${sets.join(', ')}, updated_at = NOW() WHERE id = $${idx} RETURNING ${ORDER_COLUMNS}`;
    values.push(orderId);
    const result = await query(sql, values);
    return result.rows[0] ? toOrder(result.rows[0]) : null;
  }

  private validateInput(input: CreateOrderInput): MarketOrderSchema {
    return marketOrderSchema.parse(input);
  }
}

export const orderService = new OrderService();

export interface OrderPipelineDeps {
  orderSvc?: OrderService;
  dexRouter?: DexRouter;
  emitter?: typeof emitOrderUpdate;
}

export async function processOrderPipeline(orderId: string, deps: OrderPipelineDeps = {}) {
  const service = deps.orderSvc ?? orderService;
  const router = deps.dexRouter ?? new DexRouter();
  const emitter = deps.emitter ?? emitOrderUpdate;

  const order = await service.getOrder(orderId);
  if (!order) {
    throw new Error(`Order ${orderId} not found`);
  }

  const send = async (status: OrderStatus, extra?: Record<string, unknown>) => {
    await service.updateOrder(orderId, { status, ...(extra ?? {}) });
    emitter(orderId, { status, ...extra });
  };

  await send('routing');

  const routed = await router.route(order);
  await service.updateOrder(orderId, { dex: routed.dex });
  emitter(orderId, { status: 'routing', dex: routed.dex, effectivePrice: routed.effectivePrice });

  await send('building', { dex: routed.dex });
  await send('submitted', { dex: routed.dex });

  try {
    const execution = await router.execute(routed.dex, order);
    await service.updateOrder(orderId, {
      status: 'confirmed',
      executedPrice: execution.executedPrice,
      txHash: execution.txHash
    });
    emitter(orderId, {
      status: 'confirmed',
      dex: routed.dex,
      executedPrice: execution.executedPrice,
      txHash: execution.txHash
    });
  } catch (err) {
    log.error('Execution error', { orderId, error: (err as Error).message });
    throw err;
  }
}

