/**
 * Demo Script for Order Execution Engine
 * 
 * This script demonstrates the full order lifecycle:
 * 1. Submit an order
 * 2. Connect WebSocket
 * 3. Watch status transitions
 * 4. Show final result
 * 
 * Usage: node demo.js [server-url]
 * Example: node demo.js http://localhost:4001
 */

const WebSocket = require('ws');
const http = require('http');

const SERVER_URL = process.argv[2] || 'http://localhost:4001';
const WS_URL = SERVER_URL.replace('http://', 'ws://').replace('https://', 'wss://');

console.log('🚀 Order Execution Engine Demo\n');
console.log(`Server: ${SERVER_URL}`);
console.log(`WebSocket: ${WS_URL}\n`);

// Colors for terminal output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  red: '\x1b[31m',
  magenta: '\x1b[35m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

// Step 1: Submit Order
log('📝 Step 1: Submitting market order...', 'cyan');
log(`   Token: SOL → USDC`, 'yellow');
log(`   Amount: 0.5 SOL\n`, 'yellow');

const orderData = JSON.stringify({
  tokenIn: 'SOL',
  tokenOut: 'USDC',
  amountIn: 0.5
});

const url = new URL(`${SERVER_URL}/api/orders/execute`);
const options = {
  hostname: url.hostname,
  port: url.port || (url.protocol === 'https:' ? 443 : 80),
  path: url.pathname,
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(orderData)
  }
};

const req = http.request(options, (res) => {
  let data = '';

  res.on('data', (chunk) => {
    data += chunk;
  });

  res.on('end', () => {
    if (res.statusCode === 202) {
      const response = JSON.parse(data);
      const orderId = response.orderId;
      
      log(`✅ Order submitted successfully!`, 'green');
      log(`   Order ID: ${orderId}\n`, 'yellow');
      
      // Step 2: Connect WebSocket
      log('🔌 Step 2: Connecting WebSocket...', 'cyan');
      log(`   URL: ${WS_URL}/api/orders/execute?orderId=${orderId}\n`, 'yellow');
      
      const ws = new WebSocket(`${WS_URL}/api/orders/execute?orderId=${orderId}`);
      
      let statusCount = 0;
      const statusHistory = [];
      
      ws.on('open', () => {
        log('✅ WebSocket connected!\n', 'green');
        log('📊 Step 3: Monitoring order lifecycle...\n', 'cyan');
        log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', 'blue');
      });
      
      ws.on('message', (data) => {
        try {
          const update = JSON.parse(data.toString());
          statusCount++;
          
          const status = update.status;
          const emoji = {
            'pending': '⏳',
            'routing': '🔍',
            'building': '🔨',
            'submitted': '📤',
            'confirmed': '✅',
            'failed': '❌'
          }[status] || '📌';
          
          statusHistory.push(status);
          
          log(`\n${emoji} Status Update #${statusCount}: ${status.toUpperCase()}`, 'magenta');
          
          if (update.dex) {
            log(`   DEX: ${update.dex}`, 'yellow');
          }
          
          if (update.effectivePrice) {
            log(`   Effective Price: ${update.effectivePrice}`, 'yellow');
          }
          
          if (update.executedPrice) {
            log(`   Executed Price: ${update.executedPrice}`, 'green');
          }
          
          if (update.txHash) {
            log(`   Transaction Hash: ${update.txHash}`, 'green');
          }
          
          if (update.error) {
            log(`   Error: ${update.error}`, 'red');
          }
          
          // Show status progression
          const progress = statusHistory.join(' → ');
          log(`   Progress: ${progress}`, 'cyan');
          
          // Final status
          if (status === 'confirmed' || status === 'failed') {
            log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', 'blue');
            log(`\n🎉 Order ${status === 'confirmed' ? 'completed' : 'failed'}!`, 
                status === 'confirmed' ? 'green' : 'red');
            log(`\n📈 Status History:`, 'cyan');
            statusHistory.forEach((s, i) => {
              log(`   ${i + 1}. ${s}`, 'yellow');
            });
            
            if (status === 'confirmed') {
              log(`\n💰 Final Result:`, 'green');
              log(`   Executed Price: ${update.executedPrice}`, 'green');
              log(`   Transaction: ${update.txHash}`, 'green');
            }
            
            log('\n✨ Demo completed!\n', 'cyan');
            ws.close();
            process.exit(0);
          }
        } catch (err) {
          log(`Error parsing message: ${err.message}`, 'red');
        }
      });
      
      ws.on('error', (error) => {
        log(`WebSocket error: ${error.message}`, 'red');
        process.exit(1);
      });
      
      ws.on('close', () => {
        if (statusCount === 0) {
          log('WebSocket closed before receiving updates', 'yellow');
        }
      });
      
      // Timeout after 30 seconds
      setTimeout(() => {
        if (ws.readyState === WebSocket.OPEN) {
          log('\n⏱️  Timeout: No updates received in 30 seconds', 'yellow');
          ws.close();
          process.exit(1);
        }
      }, 30000);
    } else {
      log(`❌ Failed to submit order: ${res.statusCode}`, 'red');
      log(`   Response: ${data}`, 'red');
      process.exit(1);
    }
  });
});

req.on('error', (error) => {
  log(`❌ Request error: ${error.message}`, 'red');
  log(`   Make sure the server is running on ${SERVER_URL}`, 'yellow');
  process.exit(1);
});

req.write(orderData);
req.end();

