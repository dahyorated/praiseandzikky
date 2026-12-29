// Azure Blob service SAS signing and container listing, hand-rolled against
// the REST API at version 2020-12-06. Matches the project's style of talking
// to Firebase and Resend directly, without SDKs.
//
// SAS tokens are issued server-side for a single named blob at a time. Writes
// are short lived so a leaked URL expires quickly, reads live an hour so a
// gallery holds up while the guest scrolls. The container is private and nothing
// here ever reaches the browser.

import crypto from 'node:crypto';

const API_VERSION = '2020-12-06';

function azureConfig() {
  const account = process.env.AZURE_STORAGE_ACCOUNT;
  const container = process.env.AZURE_STORAGE_CONTAINER;
  const key = process.env.AZURE_STORAGE_KEY;
  if (!account || !container || !key) {
    throw new Error('AZURE_STORAGE_ACCOUNT, AZURE_STORAGE_CONTAINER and AZURE_STORAGE_KEY must all be set');
  }
  return { account, container, key };
}

// ISO 8601 with second precision, as the SAS spec requires. Fractional seconds
// make Azure reject the signature.
function isoSecond(date) {
  return date.toISOString().replace(/\.\d+Z$/, 'Z');
}

function sign(key, stringToSign) {
  return crypto
    .createHmac('sha256', Buffer.from(key, 'base64'))
    .update(stringToSign, 'utf8')
    .digest('base64');
}

// Service SAS v2020-12-06 string-to-sign. Fields we do not set are blank, but
// the newline positions still matter.
function serviceSas({ account, container, key, blobName, permissions, resource, expiresInSeconds }) {
  // One minute of back-dating absorbs small clock drift between us and Azure.
  const start = isoSecond(new Date(Date.now() - 60_000));
  const expiry = isoSecond(new Date(Date.now() + expiresInSeconds * 1000));
  const canonicalizedResource = blobName
    ? `/blob/${account}/${container}/${blobName}`
    : `/blob/${account}/${container}`;

  const stringToSign = [
    permissions,
    start,
    expiry,
    canonicalizedResource,
    '', // signedIdentifier
    '', // signedIP
    'https',
    API_VERSION,
    resource,
    '', // signedSnapshotTime
    '', // signedEncryptionScope
    '', // rscc (Cache-Control)
    '', // rscd (Content-Disposition)
    '', // rsce (Content-Encoding)
    '', // rscl (Content-Language)
    '', // rsct (Content-Type)
  ].join('\n');

  const sig = sign(key, stringToSign);
  return new URLSearchParams({
    sv: API_VERSION,
    sp: permissions,
    st: start,
    se: expiry,
    sr: resource,
    spr: 'https',
    sig,
  }).toString();
}

/** Short lived PUT URL for a single blob. */
export function blobUploadUrl(blobName, { expiresInSeconds = 300 } = {}) {
  const { account, container, key } = azureConfig();
  const sas = serviceSas({
    account, container, key, blobName,
    permissions: 'cw',
    resource: 'b',
    expiresInSeconds,
  });
  return `https://${account}.blob.core.windows.net/${container}/${encodeURIComponent(blobName)}?${sas}`;
}

/** Hour long GET URL, used as the <img src> in the gallery. */
export function blobReadUrl(blobName, { expiresInSeconds = 3600 } = {}) {
  const { account, container, key } = azureConfig();
  const sas = serviceSas({
    account, container, key, blobName,
    permissions: 'r',
    resource: 'b',
    expiresInSeconds,
  });
  return `https://${account}.blob.core.windows.net/${container}/${encodeURIComponent(blobName)}?${sas}`;
}

/**
 * Lists every blob in the container. Pagination is deferred until a wedding
 * actually generates more than a thousand photos; List Blobs returns 5000 per
 * page by default, we cap at 1000 for predictable response sizes.
 */
export async function listBlobs() {
  const { account, container, key } = azureConfig();
  const sas = serviceSas({
    account, container, key,
    permissions: 'l',
    resource: 'c',
    expiresInSeconds: 60,
  });
  const url = `https://${account}.blob.core.windows.net/${container}?restype=container&comp=list&maxresults=1000&${sas}`;

  const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`List blobs failed with ${response.status}: ${body.slice(0, 200)}`);
  }
  const xml = await response.text();

  // Azure's list XML is stable, so pulling fields out of each <Blob>...</Blob>
  // block with small regexes is enough and avoids pulling in an XML parser.
  const blobs = [];
  const blockRe = /<Blob>([\s\S]*?)<\/Blob>/g;
  let match;
  while ((match = blockRe.exec(xml)) !== null) {
    const block = match[1];
    const name = block.match(/<Name>([^<]+)<\/Name>/)?.[1];
    if (!name) continue;
    const lastModified = block.match(/<Last-Modified>([^<]+)<\/Last-Modified>/)?.[1] ?? '';
    const contentType = block.match(/<Content-Type>([^<]*)<\/Content-Type>/)?.[1] ?? '';
    const size = Number(block.match(/<Content-Length>([^<]+)<\/Content-Length>/)?.[1] ?? 0);
    blobs.push({ name, lastModified, contentType, size });
  }
  return blobs;
}

/**
 * Fetches the UTF-8 contents of a single blob. Returns null if the blob does
 * not exist, so a missing allowlist reads as "nobody is on it" rather than an
 * error that locks viewing down entirely.
 */
export async function readBlobText(blobName) {
  const { account, container, key } = azureConfig();
  const sas = serviceSas({
    account, container, key, blobName,
    permissions: 'r',
    resource: 'b',
    expiresInSeconds: 60,
  });
  const url = `https://${account}.blob.core.windows.net/${container}/${encodeURIComponent(blobName)}?${sas}`;

  const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (response.status === 404) return null;
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`Read ${blobName} failed with ${response.status}: ${body.slice(0, 200)}`);
  }
  return response.text();
}

const EXTENSIONS = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/heic': '.heic',
  'image/heif': '.heif',
  // Videos. iPhone cameras hand us video/quicktime (.mov); Android and most
  // web recorders send video/mp4 or video/webm.
  'video/mp4': '.mp4',
  'video/quicktime': '.mov',
  'video/webm': '.webm',
};

export function extensionFor(contentType) {
  return EXTENSIONS[String(contentType ?? '').toLowerCase()] ?? '.bin';
}

export function isAllowedImage(contentType) {
  const value = String(contentType ?? '').toLowerCase();
  return value in EXTENSIONS;
}

export function isVideo(contentType) {
  return String(contentType ?? '').toLowerCase().startsWith('video/');
}

/** Server-generated so clients cannot overwrite each other or trip path parsing. */
export function generateBlobName(contentType) {
  return `${crypto.randomUUID()}${extensionFor(contentType)}`;
}
