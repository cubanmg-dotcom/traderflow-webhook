const http = require('http');
const https = require('https');

const PORT = process.env.PORT || 3000;
const TRADERFLOW_URL = process.env.TRADERFLOW_URL || '';

function forwardToTraderFlow(payload) {
  if (!TRADERFLOW_URL) return;
  try {
    const data = JSON.stringify(payload);
    const url = new URL(TRADERFLOW_URL);
    const lib = url.protocol === 'https:' ? https : http;
    const req = lib.request({
      hostname: url.hostname,
      port: url.port || (url.protocol === 'https:' ? 443 : 80),
      path: '/webhook',
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) }
    }, (res) => {
      console.log('TraderFlow respondió:', res.statusCode);
    });
    req.write(data);
    req.end();
  } catch(e) { console.error('Error forwarding:', e.message); }
}

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') { res.writeHead(200); res.end(); return; }

  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, msg: 'TraderFlow Webhook Relay OK', time: new Date().toISOString() }));
    return;
  }

  if (req.method === 'POST' && req.url === '/webhook') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const payload = JSON.parse(body);
        console.log('📡 Señal recibida:', JSON.stringify(payload));
        // Guardar en memoria temporal
        signals.unshift({ ...payload, received_at: new Date().toISOString() });
        if (signals.length > 1000) signals.pop();
        // Reenviar a TraderFlow si está configurado
        forwardToTraderFlow(payload);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, received: true }));
      } catch(e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'JSON inválido' }));
      }
    });
    return;
  }

  if (req.method === 'GET' && req.url === '/signals') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, signals, total: signals.length }));
    return;
  }

  res.writeHead(404); res.end('Not found');
});

const signals = [];
server.listen(PORT, () => console.log(`🚀 Servidor webhook en puerto ${PORT}`));
