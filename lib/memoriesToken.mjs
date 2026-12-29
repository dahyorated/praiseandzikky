// Signed proof that a reception code was verified. /api/memories/list refuses
// to return photos without one.
//
// Uses its own secret so neither memory tokens nor RSVP tokens can be mistaken
// for the other, even though both are HMAC-SHA256 over a similar body.

import crypto from 'node:crypto';

const TTL_MS = 24 * 60 * 60 * 1000;

function secret() {
  const value = process.env.MEMORIES_TOKEN_SECRET;
  if (!value) throw new Error('MEMORIES_TOKEN_SECRET is not set');
  return value;
}

function sign(body) {
  return crypto.createHmac('sha256', secret()).update(body).digest('base64url');
}

export function issueToken(code) {
  const body = Buffer.from(`${code}|${Date.now() + TTL_MS}`).toString('base64url');
  return `${body}.${sign(body)}`;
}

export function verifyToken(token) {
  const [body, signature] = String(token ?? '').split('.');
  if (!body || !signature) return { valid: false };

  const expected = sign(body);
  const given = Buffer.from(signature);
  const wanted = Buffer.from(expected);
  if (given.length !== wanted.length || !crypto.timingSafeEqual(given, wanted)) {
    return { valid: false };
  }

  const decoded = Buffer.from(body, 'base64url').toString('utf8');
  const split = decoded.lastIndexOf('|');
  if (split === -1) return { valid: false };

  const expiry = Number(decoded.slice(split + 1));
  if (!Number.isFinite(expiry) || Date.now() > expiry) return { valid: false };

  return { valid: true, code: decoded.slice(0, split) };
}
