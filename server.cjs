const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const page = fs.readFileSync(path.join(__dirname, 'docs/index.html'));
http.createServer((req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405); return res.end(); }
  if (!['/', '/index.html', '/health'].includes(pathname)) { res.writeHead(404); return res.end('Not found'); }
  const health = pathname === '/health';
  res.writeHead(200, {'Content-Type': health ? 'text/plain' : 'text/html; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer'});
  res.end(req.method === 'HEAD' ? undefined : health ? 'ok' : page);
}).listen(Number(process.env.PORT || 8080), '0.0.0.0');
