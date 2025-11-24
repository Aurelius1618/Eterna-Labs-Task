import { FastifyInstance } from 'fastify';
import { orderService } from '../services/orderService';
import { enqueueOrder } from '../queue/orderQueue';
import { logger } from '../utils/logger';
import { emitOrderUpdate } from '../ws/orderSocket';
import { marketOrderSchema } from '../models/validators';
import { registerOrderSocketRoute } from '../ws/orderSocket';

const log = logger('order-routes');

export async function registerOrderRoutes(fastify: FastifyInstance) {
  fastify.post('/api/orders/execute', async (request, reply) => {
    const result = marketOrderSchema.safeParse(request.body);

    if (!result.success) {
      return reply.code(400).send({ error: 'Invalid order', details: result.error.errors });
    }

    const order = await orderService.createOrder(result.data);
    await enqueueOrder(order.id);
    emitOrderUpdate(order.id, { status: order.status });

    log.info('Order enqueued', { orderId: order.id });
    return reply.code(202).send({ orderId: order.id });
  });

  registerOrderSocketRoute(fastify);
}

