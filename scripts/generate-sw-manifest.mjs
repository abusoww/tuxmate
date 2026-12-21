import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT_DIR, 'out');
const INDEX_HTML = path.join(OUT_DIR, 'index.html');
const MANIFEST_PATH = path.join(OUT_DIR, 'sw-assets.json');

async function main() {
    const html = await fs.readFile(INDEX_HTML, 'utf8');
    const assetMatches = html.match(/\/_next\/static\/[^"'\s)>]+/g) ?? [];
    const assets = Array.from(new Set(assetMatches))
        .filter((asset) => !asset.endsWith('.map'))
        .sort();

    if (assets.length === 0) {
        throw new Error('No /_next/static assets discovered in out/index.html');
    }

    const buildId = crypto
        .createHash('sha256')
        .update(assets.join('\n'))
        .digest('hex')
        .slice(0, 12);

    const payload = { buildId, assets };
    await fs.writeFile(MANIFEST_PATH, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
    console.log(`Generated out/sw-assets.json (buildId=${buildId}, ${assets.length} static assets).`);
}

main().catch((err) => {
    console.error('Failed to generate service worker asset manifest:', err);
    process.exit(1);
});
