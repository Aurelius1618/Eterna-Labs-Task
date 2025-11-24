import { FastifyInstance } from 'fastify';
import { logger } from '../utils/logger';
import type { WebSocket } from 'ws';
import { OrderStatus } from '../models/Order';

const log = logger('order-socket');

const orderConnections = new Map<string, Set<WebSocket>>();

export interface OrderSocketMessage {
  orderId: string;
  status: OrderStatus | string;
  [key: string]: unknown;
}

export function registerOrderSocketRoute(fastify: FastifyInstance) {
  fastify.get('/api/orders/execute', { websocket: true }, (connection, request) => {
    const { orderId } = request.query as { orderId?: string };

    if (!orderId) {
      connection.send(JSON.stringify({ error: 'orderId query param required' }));
      connection.close();
      return;
    }

    trackConnection(orderId, connection as any);
    connection.send(JSON.stringify({ orderId, status: 'pending', message: 'WebSocket connected' }));
  });
}

export function trackConnection(orderId: string, socket: WebSocket) {
  const connections = orderConnections.get(orderId) ?? new Set<WebSocket>();
  connections.add(socket);
  orderConnections.set(orderId, connections);
  log.info('WebSocket connected', { orderId, listeners: connections.size });

  socket.onclose = () => {
    connections.delete(socket);
    if (!connections.size) {
      orderConnections.delete(orderId);
    }
    log.info('WebSocket closed', { orderId, listeners: orderConnections.get(orderId)?.size ?? 0 });
  };
}

export function emitOrderUpdate(orderId: string, payload: Omit<OrderSocketMessage, 'orderId'>) {
  const listeners = orderConnections.get(orderId);
  if (!listeners || listeners.size === 0) {
    return;
  }

  const message = JSON.stringify({ orderId, ...payload });
  listeners.forEach((socket) => {
    try {
      socket.send(message);
    } catch (err) {
      log.error('Failed to send WS update', { orderId, error: (err as Error).message });
    }
  });
}

export function clearSockets() {
  orderConnections.clear();
}

