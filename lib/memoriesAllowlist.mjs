// The list of codes allowed to view the photo wall. Stored as plain text in
// the memories container at the path below, so new codes can be added by
// editing the file and uploading it over the old one in the Azure portal.
// No redeploy, no Firebase touch.
//
// Format: one code per line. Case-insensitive. A leading '#' on the code is
// tolerated. Blank lines and whole-line comments starting with '#' are
// ignored, so the couple can label groups ("# wedding party", "# plus ones")
// and leave notes.

import { readBlobText } from './azureBlob.mjs';

const ALLOWLIST_BLOB = 'codes.txt';
const CACHE_MS = 60 * 1000;

let cached = null;

/** @returns {Promise<Set<string>>} every allowed code, upper-cased. */
export async function loadAllowedCodes() {
  if (cached && cached.loadedAt > Date.now() - CACHE_MS) {
    return cached.value;
  }

  const text = await readBlobText(ALLOWLIST_BLOB);
  const codes = new Set();
  if (text) {
    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      // A trailing comment like "PEABCD  # Grandma" stays out of the code itself.
      const value = line.split(/\s+#/)[0].trim().replace(/^#/, '').toUpperCase();
      if (value) codes.add(value);
    }
  }

  cached = { value: codes, loadedAt: Date.now() };
  return codes;
}

/** Test-only hook so a test can force a reload. */
export function clearAllowedCodesCache() {
  cached = null;
}
