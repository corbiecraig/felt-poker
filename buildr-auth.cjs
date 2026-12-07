const crypto = require('node:crypto');
const token = () => crypto.randomBytes(32).toString('base64url');
const BASE = 'https://buildr.bet/api/oidc';

function createBuildrAuth({clientId, redirectUri, fetchImpl = fetch, now = Date.now}) {
  const pending = new Map(), sessions = new Map();
  const origin = new URL(redirectUri).origin;
  const cookie = (name, value, seconds) => `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${seconds}`;
  const cookies = req => Object.fromEntries((req.headers.cookie || '').split(';').map(x => x.trim().split('=')));
  const send = (res, status, body, headers = {}) => {
    res.writeHead(status, {'Cache-Control':'no-store', 'Referrer-Policy':'no-referrer', 'Content-Type':'text/html; charset=utf-8', ...headers});
    res.end(body);
  };
  const go = (res, location, headers = {}) => send(res, 303, '', {Location:location, ...headers});
  const trim = map => { for (const [key, item] of map) if (item.expires <= now()) map.delete(key); };
  const page = message => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Felt</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#18231f;color:#f4f3e9;font:16px/1.5 system-ui}main{text-align:center;padding:32px;max-width:420px}h1{font-size:48px;font-weight:500}a{display:inline-block;padding:12px 24px;background:#d9dfb4;color:#18231f;border-radius:10px;text-decoration:none}p{color:#bac5be}</style><main><h1>felt.</h1><p>${message}</p><a href="/auth/login">Continue with Buildr</a><p>Play money. Experimental poker coaching.</p></main></html>`;
  async function json(url, options) {
    const response = await fetchImpl(url, {...options, redirect:'error', signal:AbortSignal.timeout(10000)});
    if (!response.ok) throw new Error('Buildr request rejected');
    return response.json();
  }
  return async function authorize(req, res, url) {
    trim(pending); trim(sessions);
    const c = cookies(req);
    if (url.pathname === '/auth/login' && req.method === 'GET') {
      if (pending.size >= 1000) { send(res, 503, page('Please try again shortly.')); return false; }
      const state = token(), verifier = token(), browser = token();
      pending.set(state, {verifier, browser, expires:now()+600000});
      const params = new URLSearchParams({client_id:clientId, redirect_uri:redirectUri, response_type:'code', scope:'openid profile email organization', state,
        code_challenge:crypto.createHash('sha256').update(verifier).digest('base64url'), code_challenge_method:'S256'});
      go(res, `${BASE}/auth?${params}`, {'Set-Cookie':cookie('__Host-felt-login', browser, 600)}); return false;
    }
    if (url.pathname === '/' && (url.searchParams.has('code') || url.searchParams.has('error'))) {
      const state = url.searchParams.get('state'), attempt = pending.get(state);
      if (!attempt || attempt.browser !== c['__Host-felt-login']) { send(res, 400, page('This sign-in link expired. Please try again.')); return false; }
      pending.delete(state);
      if (url.searchParams.has('error')) { send(res, 403, page('Sign-in was not completed.')); return false; }
      try {
        const tokens = await json(`${BASE}/token`, {method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded'}, body:new URLSearchParams({grant_type:'authorization_code', code:url.searchParams.get('code'), client_id:clientId, redirect_uri:redirectUri, code_verifier:attempt.verifier})});
        if (typeof tokens.access_token !== 'string' || tokens.token_type?.toLowerCase() !== 'bearer') throw new Error('Invalid token');
        const user = await json(`${BASE}/me`, {headers:{Authorization:`Bearer ${tokens.access_token}`}});
        if (typeof user.sub !== 'string' || !user.sub || user.membership_status !== 'ACTIVE' || !user.organization_id) throw new Error('No active membership');
        if (sessions.size >= 1000) throw new Error('Session capacity');
        const id = token(), lifetime = Math.min(3600, Math.max(1, Number(tokens.expires_in) || 3600));
        sessions.set(id, {accessToken:tokens.access_token, sub:user.sub, org:user.organization_id, expires:now()+lifetime*1000});
        go(res, '/', {'Set-Cookie':[cookie('__Host-felt-session', id, lifetime), cookie('__Host-felt-login', '', 0)]});
      } catch { send(res, 403, page('We could not confirm your Buildr access. Please try signing in again.')); }
      return false;
    }
    if (url.pathname === '/auth/logout') {
      if (req.method !== 'POST' || req.headers.origin !== origin) { send(res, 403, 'Request not allowed'); return false; }
      sessions.delete(c['__Host-felt-session']); go(res, '/', {'Set-Cookie':cookie('__Host-felt-session', '', 0)}); return false;
    }
    const session = sessions.get(c['__Host-felt-session']);
    if (!session) { send(res, 401, page('Sign in to take your seat.')); return false; }
    try {
      const user = await json(`${BASE}/me`, {headers:{Authorization:`Bearer ${session.accessToken}`}});
      if (user.sub !== session.sub || user.organization_id !== session.org || user.membership_status !== 'ACTIVE') throw new Error('Access changed');
      return true;
    } catch { sessions.delete(c['__Host-felt-session']); send(res, 403, page('Please sign in again to confirm your access.'), {'Set-Cookie':cookie('__Host-felt-session', '', 0)}); return false; }
  };
}
module.exports = {createBuildrAuth};
