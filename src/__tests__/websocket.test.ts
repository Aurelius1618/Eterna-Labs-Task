import { describe, expect, it, beforeEach } from 'vitest';
import { emitOrderUpdate, trackConnection, clearSockets } from '../ws/orderSocket';
import { MockWebSocket } from './testUtils';

describe('Order WebSocket broadcaster', () => {
  beforeEach(() => {
    clearSockets();
  });

  it('streams lifecycle statuses for successful orders', () => {
    const socket = new MockWebSocket();
    trackConnection('order-1', socket as any);

    ['pending', 'routing', 'building', 'submitted', 'confirmed'].forEach((status) => {
      emitOrderUpdate('order-1', { status, dex: 'MOCK_RAYDIUM' });
    });

    const payloads = socket.messages.map((msg) => JSON.parse(msg));
    expect(payloads.map((p) => p.status)).toEqual(['pending', 'routing', 'building', 'submitted', 'confirmed']);
  });

  it('sends failure payloads with error messages', () => {
    const socket = new MockWebSocket();
    trackConnection('order-2', socket as any);
    emitOrderUpdate('order-2', { status: 'failed', error: 'insufficient liquidity' });
    const last = JSON.parse(socket.messages.at(-1)!);
    expect(last.status).toBe('failed');
    expect(last.error).toBe('insufficient liquidity');
  });
});

