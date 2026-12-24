const crypto = require('crypto');

const COOKIE_NAME = 'oz_sid';
const MAX_AGE = 1000 * 60 * 60 * 24 * 7;

function parseCookies(header) {
  const out = {};
  for (const part of String(header || '').split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try { out[key] = decodeURIComponent(val); } catch (e) { out[key] = val; }
  }
  return out;
}

function createSessionMiddleware(secret) {
  function sign(data) {
    return crypto.createHmac('sha256', secret).update(data).digest('base64url');
  }
  function encode(obj) {
    const clean = {};
    for (const [k, v] of Object.entries(obj)) {
      if (k !== '__destroy' && k !== 'destroy') clean[k] = v;
    }
    clean.exp = Date.now() + MAX_AGE;
    const body = Buffer.from(JSON.stringify(clean)).toString('base64url');
    return `${body}.${sign(body)}`;
  }
  function decode(raw) {
    const dot = String(raw || '').lastIndexOf('.');
    if (dot < 1) return null;
    const body = raw.slice(0, dot);
    const sig = raw.slice(dot + 1);
    const expected = sign(body);
    if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    try {
      const data = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
      if (!data.exp || data.exp < Date.now()) return null;
      return data;
    } catch (e) { return null; }
  }

  return function sessionMiddleware(req, res, next) {
    const cookies = parseCookies(req.headers.cookie);
    const data = decode(cookies[COOKIE_NAME]);
    req.session = data || {};
    req.session.save = (cb) => {
      const secure = req.secure || req.headers['x-forwarded-proto'] === 'https';
      const value = encode(req.session);
      res.setHeader('Set-Cookie', `${COOKIE_NAME}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(MAX_AGE / 1000)}${secure ? '; Secure' : ''}`);
      if (cb) cb();
    };
    req.session.destroy = (cb) => {
      const secure = req.secure || req.headers['x-forwarded-proto'] === 'https';
      res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? '; Secure' : ''}`);
      req.session = {};
      if (cb) cb();
    };
    const origEnd = res.end;
    res.end = function (...args) {
      if (!res.headersSent && !res.getHeader('Set-Cookie')) {
        const secure = req.secure || req.headers['x-forwarded-proto'] === 'https';
        if (data || Object.keys(req.session).length > 0) {
          res.setHeader('Set-Cookie', `${COOKIE_NAME}=${encode(req.session)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(MAX_AGE / 1000)}${secure ? '; Secure' : ''}`);
        }
      }
      return origEnd.apply(this, args);
    };
    next();
  };
}

module.exports = createSessionMiddleware;
