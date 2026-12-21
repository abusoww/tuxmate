import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const API_ENDPOINT = 'https://flathub.org/api/v2/collection/verified';
const OUTPUT_FILE = path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    '../src/lib/verified-flatpaks.json'
);
const HITS_PER_PAGE = 250;
const MIN_EXPECTED_APPS = 500;
const MAX_RETRIES = 3;
const TIMEOUT_MS = 15_000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchWithRetry(url, options = {}, retries = MAX_RETRIES) {
    try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
        try {
            const response = await fetch(url, {
                ...options,
                headers: {
                    'User-Agent': 'TuxMate-FlatpakSync/2.0 (+https://github.com/abusoww/tuxmate)',
                    ...(options.headers || {}),
                },
                signal: controller.signal,
            });
            if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
            return await response.json();
        } finally {
            clearTimeout(timer);
        }
    } catch (error) {
        if (retries > 0) {
            const delay = 1000 * (MAX_RETRIES - retries + 1);
            await sleep(delay);
            return fetchWithRetry(url, options, retries - 1);
        }
        throw error;
    }
}

async function fetchPage(page) {
    const url = `${API_ENDPOINT}?page=${page}&per_page=${HITS_PER_PAGE}`;
    const data = await fetchWithRetry(url);

    return {
        ids: (data.hits || [])
            .filter((hit) => hit.verification_verified && hit.app_id)
            .map((hit) => hit.app_id),
        totalPages: data.totalPages || 0,
    };
}

async function main() {
    const firstPage = await fetchPage(1);
    if (firstPage.totalPages > 50) {
        throw new Error(`Flathub returned ${firstPage.totalPages} pages (> 50 safety cap); raise pagination limit.`);
    }
    const allApps = new Set(firstPage.ids);
    const totalPages = firstPage.totalPages;

    if (totalPages > 1) {
        const pages = Array.from({ length: totalPages - 1 }, (_, i) => i + 2);
        const results = await Promise.all(pages.map((p) => fetchPage(p).then((r) => r.ids)));
        results.flat().forEach((id) => allApps.add(id));
    }

    const apps = Array.from(allApps).sort();
    if (apps.length < MIN_EXPECTED_APPS) {
        throw new Error(
            `Refusing to overwrite verified-flatpaks.json with only ${apps.length} entries (expected >= ${MIN_EXPECTED_APPS})`
        );
    }

    await fs.writeFile(
        OUTPUT_FILE,
        `${JSON.stringify({ count: apps.length, apps }, null, 2)}\n`
    );
    console.log(`Synced ${apps.length} verified Flathub apps.`);
}

main().catch((err) => {
    console.error('Failed to sync verified Flathub apps:', err);
    process.exit(1);
});
