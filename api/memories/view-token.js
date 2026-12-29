// POST /api/memories/view-token  { code }
//
// Returns an HMAC token if the code is on the allowlist (a text file stored
// in the memories container). The token lets the client call /api/memories/list
// without repeating the lookup on every scroll.
//
// Codes are case-insensitive and tolerant of a leading '#' since guests may
// copy them with or without the hash from the RSVP confirmation email.

import { allow, callerIp } from '../../lib/rateLimit.mjs';
import { loadAllowedCodes } from '../../lib/memoriesAllowlist.mjs';
import { issueToken } from '../../lib/memoriesToken.mjs';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ status: 'method_not_allowed' });
  }

  if (!allow(`memories-view:${callerIp(req)}`, 10, 60_000)) {
    return res.status(429).json({ status: 'slow_down' });
  }

  const body = typeof req.body === 'string' ? safeParse(req.body) : req.body ?? {};
  const raw = typeof body.code === 'string' ? body.code : '';
  const code = raw.trim().replace(/^#/, '').toUpperCase().slice(0, 40);

  if (!code) {
    return res.status(400).json({ status: 'bad_code' });
  }

  let valid;
  try {
    const codes = await loadAllowedCodes();
    valid = codes.has(code);
  } catch (error) {
    console.error('Allowlist unavailable:', error.message);
    return res.status(503).json({ status: 'unavailable' });
  }

  if (!valid) {
    return res.status(401).json({ status: 'bad_code' });
  }

  return res.status(200).json({ status: 'ok', token: issueToken(code) });
}

function safeParse(raw) {
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}
