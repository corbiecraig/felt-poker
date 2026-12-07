const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const {createBuildrAuth} = require('./buildr-auth.cjs');
const authorize = createBuildrAuth({clientId:'cmxdq3trb000fjk08de26br50', redirectUri:'https://felt-web-production.up.railway.app/'});
const page = fs.readFileSync(path.join(__dirname, 'dist/index.html'));
http.createServer(async (req, res) => {
  let url;
  try { url = new URL(req.url, 'http://localhost'); } catch { res.writeHead(400); return res.end('Invalid request'); }
  const pathname = url.pathname;
  if (req.method === 'POST' && pathname === '/auth/logout') { await authorize(req,res,url); return; }
  if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405); return res.end(); }
  if (!['/', '/index.html', '/health', '/auth/login'].includes(pathname)) { res.writeHead(404); return res.end('Not found'); }
  const health = pathname === '/health';
  if (!health && !await authorize(req,res,url)) return;
  res.writeHead(200, {'Content-Type': health ? 'text/plain' : 'text/html; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cache-Control':'no-store'});
  res.end(req.method === 'HEAD' ? undefined : health ? 'ok' : page);
}).listen(Number(process.env.PORT || 8080), '0.0.0.0');
