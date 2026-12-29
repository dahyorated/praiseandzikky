// Regenerates public/qr-memories.png. Rerun this whenever the URL changes;
// otherwise the printed QR keeps pointing at the old one.
//
// Usage:  npm run qr

import { fileURLToPath } from 'node:url';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import QRCode from 'qrcode';

const TARGET_URL = 'https://www.praizandzikky.info/memories';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, '..', 'public');
const outFile = path.join(outDir, 'qr-memories.png');

await mkdir(outDir, { recursive: true });

// 800 px prints crisply at around 2 inches. Error correction M balances density
// against resilience to scuffs on a paper menu card.
await QRCode.toFile(outFile, TARGET_URL, {
  width: 800,
  margin: 2,
  errorCorrectionLevel: 'M',
  color: { dark: '#1a1a1a', light: '#ffffff' },
});

console.log(`Wrote ${outFile}`);
console.log(`Encodes ${TARGET_URL}`);
