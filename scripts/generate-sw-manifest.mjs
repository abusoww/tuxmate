import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT_DIR, 'out');
const INDEX_HTML = path.join(OUT_DIR, 'index.html');
const MANIFEST_PATH = path.join(OUT_DIR, 'sw-assets.json');
const OUT_SW_PATH = path.join(OUT_DIR, 'sw.js');
const REQUIRED_SHELL_FILES = ['index.html', '404.html', 'sw.js', 'manifest.json', 'og-image.png'];
const SW_BUILD_ID_PLACEHOLDER = '__TUXMATE_BUILD_ID__';

async function main() {
    for (const relPath of REQUIRED_SHELL_FILES) {
        await fs.access(path.join(OUT_DIR, relPath));
    }

    const html = await fs.readFile(INDEX_HTML, 'utf8');
    const assetMatches = html.match(/\/_next\/static\/[^"'\s)>\\]+/g) ?? [];
    const assets = Array.from(new Set(assetMatches))
        .filter((asset) => !asset.endsWith('.map'))
        .sort();

    if (assets.length === 0) {
        throw new Error('No /_next/static assets discovered in out/index.html');
    }

    for (const assetUrl of assets) {
        const diskPath = path.join(OUT_DIR, assetUrl.replace(/^\//, ''));
        await fs.access(diskPath);
    }

    const buildId = crypto
        .createHash('sha256')
        .update(assets.join('\n'))
        .digest('hex')
        .slice(0, 12);

    const payload = { buildId, assets };
    await fs.writeFile(MANIFEST_PATH, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');

    const swSource = await fs.readFile(OUT_SW_PATH, 'utf8');
    if (!swSource.includes(SW_BUILD_ID_PLACEHOLDER)) {
        throw new Error(`Missing ${SW_BUILD_ID_PLACEHOLDER} placeholder in out/sw.js`);
    }
    const stampedSw = swSource.replaceAll(SW_BUILD_ID_PLACEHOLDER, buildId);
    await fs.writeFile(OUT_SW_PATH, stampedSw, 'utf8');

    console.log(`Generated out/sw-assets.json and stamped out/sw.js (buildId=${buildId}, ${assets.length} verified static assets).`);
}

main().catch((err) => {
    console.error('Failed to generate service worker asset manifest:', err);
    process.exit(1);
});
