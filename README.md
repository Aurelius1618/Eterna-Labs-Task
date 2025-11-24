# Order Execution Engine (Market Orders)

This Fastify service implements the market-order execution engine described in **Backend Task 2 – Order Execution Engine**. It routes every market order across Raydium and Meteora (mocked) and streams lifecycle updates over a shared HTTP/WebSocket endpoint.

## Why Market Orders?
Market orders best demonstrate immediate routing plus queue orchestration without extra triggers. Limit and sniper orders could extend this engine by adding conditional checks before enqueueing (limit) or subscribing to launch events to enqueue once liquidity exists (sniper).

## Architecture
- **Fastify + @fastify/websocket**: single `/api/orders/execute` endpoint for both HTTP submission (POST) and lifecycle streaming (GET + WebSocket upgrade).
- **BullMQ + Redis**: processes up to 10 concurrent jobs with exponential backoff (3 attempts max).
- **PostgreSQL**: stores full order history (status, DEX choice, execution data, failure reason).
- **Mock DEX Router**: simulates Raydium & Meteora quotes, fees, delays, slippage; logs routing decisions.
- **Order lifecycle**: `pending → routing → building → submitted → confirmed/failed`, each persisted and broadcast to active sockets.

```
Client POST ─┐
             ├─> OrderService (DB) ─> BullMQ queue ─> Worker ─> DexRouter → Mock DEX
Client WS  ──┘                                      │
                                   OrderSocket broadcaster (status stream)
```

## Setup
1. **Install dependencies**
   ```bash
   cd backend
   npm install
   ```
2. **Run infrastructure (example via Docker Compose)**
   ```bash
   docker compose up -d
   ```
   > Provide `REDIS_URL` and `DATABASE_URL` in `.env` (see `.env.example`).
3. **Migrations**
   ```bash
   npm run migrate
   ```
4. **Start dev server**
   ```bash
   npm run dev
   ```
5. **Tests (≥10 covering routing, queue, sockets, logging, persistence)**
   ```bash
   npm test
   ```

## API Usage
### Submit market order
`POST /api/orders/execute`
```json
{
  "tokenIn": "SOL",
  "tokenOut": "USDC",
  "amountIn": 0.5
}
```
**Response**
```json
{ "orderId": "1d0f17fa-..." }
```

### Subscribe to lifecycle
Open WebSocket to `GET /api/orders/execute?orderId=<id>` on the same route. Server sends:
```json
{ "orderId": "...", "status": "routing", "dex": "MOCK_RAYDIUM" }
{ "orderId": "...", "status": "submitted" }
{ "orderId": "...", "status": "confirmed", "executedPrice": 125.3, "txHash": "MOCK_RAYDIUM_..." }
```
Failures use the same schema with `"status": "failed"` and `error`/`failureReason`.

## Logs
`src/utils/logger.ts` timestamps every order creation, status change, DEX quote, and routing decision. View via terminal when running the service to audit why a venue was selected.

## Extensibility Notes
- **Limit orders**: store target price, hold job until quotes satisfy it, then enqueue.
- **Sniper orders**: listen for new pool/token events (e.g., via WebSocket/RPC), enqueue once liquidity is available.

## Testing Checklist (from PDF)
- Dex routing picks best effective price and logs reasoning.
- Validation rejects unsupported tokens or invalid amounts.
- Pending → confirmed lifecycle through queue worker.
- Retry/backoff leads to failed order with `failureReason`.
- WebSocket streams statuses for success and failure.
- Quotes are pulled from both Raydium + Meteora mocks.
- Concurrency guard set to 10 via BullMQ worker config.
- Order transitions persisted to PostgreSQL.
- Logger invoked for routing decisions.

