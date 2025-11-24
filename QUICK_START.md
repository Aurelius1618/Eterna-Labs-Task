# Backend Quick Start Guide

## ✅ Server Status

The backend server is **fully operational** and ready to use!

## 🚀 How to Start the Server

```bash
cd backend
npm install
npm run dev
```

The server will start on **http://localhost:4001** by default.

## 🧪 Testing the API

### 1. Submit a Market Order (HTTP POST)

**PowerShell:**
```powershell
Invoke-WebRequest -Uri http://localhost:4001/api/orders/execute -Method POST -Headers @{"Content-Type"="application/json"} -Body '{"tokenIn":"SOL","tokenOut":"USDC","amountIn":0.5}' | Select-Object -ExpandProperty Content
```

**cURL (if available):**
```bash
curl -X POST http://localhost:4001/api/orders/execute \
  -H "Content-Type: application/json" \
  -d '{"tokenIn":"SOL","tokenOut":"USDC","amountIn":0.5}'
```

**Response:**
```json
{"orderId":"5ad4a78a-8f6d-4856-a728-ff5b46136213"}
```

### 2. Subscribe to Order Lifecycle (WebSocket)

**Using Node.js script:**
```javascript
const WebSocket = require('ws');
const ws = new WebSocket('ws://localhost:4001/api/orders/execute?orderId=YOUR_ORDER_ID');

ws.on('message', (data) => {
  const update = JSON.parse(data.toString());
  console.log('Order update:', update);
});
```

**Using browser console:**
```javascript
const ws = new WebSocket('ws://localhost:4001/api/orders/execute?orderId=YOUR_ORDER_ID');
ws.onmessage = (event) => console.log(JSON.parse(event.data));
```

### 3. Expected Lifecycle Flow

When you submit an order, you'll receive WebSocket updates in this sequence:

1. **pending** - Order created and enqueued
2. **routing** - Fetching quotes from Raydium and Meteora
3. **building** - Building transaction for chosen DEX
4. **submitted** - Transaction submitted to blockchain
5. **confirmed** - Transaction confirmed (success)
   - OR **failed** - Transaction failed after retries

**Example WebSocket messages:**
```json
{"orderId":"...","status":"pending"}
{"orderId":"...","status":"routing","dex":"MOCK_RAYDIUM","effectivePrice":124.75}
{"orderId":"...","status":"building","dex":"MOCK_RAYDIUM"}
{"orderId":"...","status":"submitted","dex":"MOCK_RAYDIUM"}
{"orderId":"...","status":"confirmed","dex":"MOCK_RAYDIUM","executedPrice":125.3,"txHash":"MOCK_RAYDIUM_..."}
```

## 📋 Sample Order Request

```json
{
  "tokenIn": "SOL",
  "tokenOut": "USDC",
  "amountIn": 0.5
}
```

**Supported tokens:** `SOL`, `USDC`, `RAY`, `USDT`

**Validation:**
- `tokenIn` and `tokenOut` must be different
- `amountIn` must be positive
- Both tokens must be in the supported list

## 🔧 Configuration

The server uses in-memory Redis and PostgreSQL by default in development mode.

To use external services, set environment variables:

```bash
# .env file
PORT=4001
NODE_ENV=development
REDIS_URL=redis://localhost:6379
DATABASE_URL=postgres://postgres:postgres@localhost:5432/orders
USE_EMBEDDED_REDIS=false
```

## 📊 Monitoring

- **Logs:** All order lifecycle events are logged to console
- **Routing decisions:** Logged with prices, fees, and chosen DEX
- **Queue status:** BullMQ worker processes up to 10 concurrent orders

## 🐛 Troubleshooting

1. **Port already in use:** Change `PORT` in `.env` or `src/utils/env.ts`
2. **Redis connection error:** Ensure Redis is running or use `REDIS_URL=memory`
3. **Database error:** Ensure PostgreSQL is running or use `DATABASE_URL=pgmem://memory`

## ✅ Verification Checklist

- [x] All 14 unit tests passing
- [x] TypeScript compilation successful
- [x] HTTP POST endpoint working
- [x] WebSocket connection working
- [x] Order lifecycle progression verified
- [x] DEX routing logic functional
- [x] BullMQ queue processing orders
- [x] Database persistence working

