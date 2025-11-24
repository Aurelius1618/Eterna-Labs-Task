import Fastify from 'fastify';
import websocket from '@fastify/websocket';
import { registerOrderRoutes } from './routes/orderRoutes';
import { initOrderQueue } from './queue/orderQueue';
import { env } from './utils/env';
import { logger } from './utils/logger';

const log = logger('app');

export async function buildServer() {
  const app = Fastify({
    logger: true
  });

  // Health check endpoint
  app.get('/', async (request, reply) => {
    return reply.send({ 
      status: 'ok', 
      service: 'Order Execution Engine',
      version: '1.0.0',
      endpoints: {
        postOrder: '/api/orders/execute',
        websocket: '/api/orders/execute?orderId=<uuid>'
      }
    });
  });

  await app.register(websocket);
  await registerOrderRoutes(app);

  return app;
}

async function start() {
  const app = await buildServer();
  await initOrderQueue();

  try {
    await app.listen({ port: env.port, host: '0.0.0.0' });
    log.info(`Server running on port ${env.port}`);
  } catch (err) {
    log.error('Failed to start server', { error: (err as Error).message });
    process.exit(1);
  }
}

if (require.main === module) {
  start();
}

