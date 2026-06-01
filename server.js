const http = require('http');
const PORT = process.env.PORT || 3000;

const signals = [];
let lastId = 0;

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') { res.writeHead(200); res.end(); return; }

  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, msg: 'TraderFlow Webhook Relay OK', total: signals.length }));
    return;
  }

  if (req.method === 'POST' && req.url === '/webhook') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const payload = JSON.parse(body);
        lastId++;
        const senal = { ...payload, id: lastId, received_at: new Date().toISOString(), procesada: false };
        signals.unshift(senal);
        if (signals.length > 1000) signals.pop();
        console.log(`📡 Señal #${lastId} recibida:`, JSON.stringify(payload));
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, id: lastId }));
      } catch(e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'JSON inválido' }));
      }
    });
    return;
  }

  // TraderFlow consulta señales nuevas desde un ID
  if (req.method === 'GET' && req.url.startsWith('/signals')) {
    const urlParams = new URL(req.url, 'http://localhost');
    const sinceId = parseInt(urlParams.searchParams.get('since_id') || '0');
    const nuevas = signals.filter(s => s.id > sinceId && !s.procesada);
    // Marcar como procesadas
    nuevas.forEach(s => { s.procesada = true; });
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, signals: nuevas, total: nuevas.length }));
    return;
  }

  res.writeHead(404); res.end('Not found');
});

server.listen(PORT, () => console.log(`🚀 Servidor webhook en puerto ${PORT}`));
