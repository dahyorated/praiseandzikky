// GET /api/memories/list?token=...
//
// Returns every uploaded photo with a short read SAS on each. The token comes
// from /api/memories/view-token and is verified on every request so an expired
// token stops serving new URLs even though the old ones in the browser's cache
// may still be valid until the SAS expires.

import { allow, callerIp } from '../../lib/rateLimit.mjs';
import { verifyToken } from '../../lib/memoriesToken.mjs';
import { listBlobs, blobReadUrl } from '../../lib/azureBlob.mjs';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ status: 'method_not_allowed' });
  }

  if (!allow(`memories-list:${callerIp(req)}`, 30, 60_000)) {
    return res.status(429).json({ status: 'slow_down' });
  }

  const token =
    typeof req.query?.token === 'string'
      ? req.query.token
      : Array.isArray(req.query?.token)
      ? req.query.token[0]
      : '';
  const check = verifyToken(token);
  if (!check.valid) {
    return res.status(401).json({ status: 'expired' });
  }

  let blobs;
  try {
    blobs = await listBlobs();
  } catch (error) {
    console.error('List memories failed:', error.message);
    return res.status(503).json({ status: 'unavailable' });
  }

  // The container also holds the allowlist (codes.txt) and may hold other
  // config in future. Only photos and videos belong in the gallery, and only
  // those should get a read SAS handed to the client.
  blobs = blobs.filter((blob) => {
    const ct = (blob.contentType ?? '').toLowerCase();
    return ct.startsWith('image/') || ct.startsWith('video/');
  });

  // Newest first so a guest returning to the page sees whatever just went up.
  blobs.sort((a, b) => (b.lastModified ?? '').localeCompare(a.lastModified ?? ''));

  const photos = blobs.map((blob) => ({
    name: blob.name,
    url: blobReadUrl(blob.name),
    uploadedAt: blob.lastModified,
    contentType: blob.contentType,
    size: blob.size,
  }));

  return res.status(200).json({ status: 'ok', photos });
}
