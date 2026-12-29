// POST /api/memories/upload-url  { contentType, size }
//
// Returns a short-lived SAS write URL for one blob in the memories container.
// The blob name is server-generated so clients cannot overwrite each other or
// address an arbitrary path.
//
// The container is private, so all writes and reads ultimately go through SAS
// URLs issued here and in /api/memories/list.

import { allow, callerIp } from '../../lib/rateLimit.mjs';
import { blobUploadUrl, generateBlobName, isAllowedImage } from '../../lib/azureBlob.mjs';

// Phone photos sit around 3-8 MB after client-side compression, and a 15 s
// phone video is typically 20-30 MB. 50 MB gives both plenty of headroom
// without inviting abuse.
const MAX_BYTES = 50 * 1024 * 1024;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ status: 'method_not_allowed' });
  }

  // Generous but not unbounded, since the QR will be in the hands of hundreds
  // of guests, each uploading a handful of photos across the evening.
  if (!allow(`memories-upload:${callerIp(req)}`, 60, 10 * 60_000)) {
    return res.status(429).json({ status: 'slow_down' });
  }

  const body = typeof req.body === 'string' ? safeParse(req.body) : req.body ?? {};
  const contentType = String(body.contentType ?? '').trim().toLowerCase();
  const size = Number(body.size ?? 0);

  if (!isAllowedImage(contentType)) {
    return res.status(400).json({ status: 'bad_type' });
  }
  if (!Number.isFinite(size) || size <= 0 || size > MAX_BYTES) {
    return res.status(400).json({ status: 'too_big', maxBytes: MAX_BYTES });
  }

  const blobName = generateBlobName(contentType);
  try {
    const uploadUrl = blobUploadUrl(blobName);
    return res.status(200).json({ status: 'ok', uploadUrl, blobName });
  } catch (error) {
    console.error('Memories upload URL failed:', error.message);
    return res.status(503).json({ status: 'unavailable' });
  }
}

function safeParse(raw) {
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}
