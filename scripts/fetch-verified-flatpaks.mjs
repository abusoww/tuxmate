import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const API_ENDPOINT = 'https://flathub.org/api/v2/search';
const OUTPUT_FILE = path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    '../src/lib/verified-flatpaks.json'
);
const HITS_PER_PAGE = 250;
const MAX_RETRIES = 3;
const TIMEOUT_MS = 15_000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchWithRetry(url, options, retries = MAX_RETRIES) {
    try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
        const response = await fetch(url, { ...options, signal: controller.signal });
        clearTimeout(timer);

        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return await response.json();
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
    const data = await fetchWithRetry(API_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            query: '',
            filter: 'verification_verified=true',
            page,
            hitsPerPage: HITS_PER_PAGE,
        }),
    });

    return {
        ids: (data.hits || [])
            .filter((hit) => hit.verification_verified && hit.app_id)
            .map((hit) => hit.app_id),
        totalPages: data.totalPages || 0,
    };
}

async function main() {
    const firstPage = await fetchPage(1);
    const allApps = new Set(firstPage.ids);
    const totalPages = Math.min(firstPage.totalPages, 50);

    if (totalPages > 1) {
        const pages = Array.from({ length: totalPages - 1 }, (_, i) => i + 2);
        const results = await Promise.all(
            pages.map((p) => fetchPage(p).then((r) => r.ids).catch(() => []))
        );
        results.flat().forEach((id) => allApps.add(id));
    }

    const apps = Array.from(allApps).sort();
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
