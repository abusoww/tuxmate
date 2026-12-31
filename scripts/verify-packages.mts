import { execFileSync } from 'node:child_process';
import dns from 'node:dns';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

dns.setDefaultResultOrder('ipv4first');

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APPS_DIR = path.join(ROOT_DIR, 'src/lib/apps');
const AUR_FILE = path.join(ROOT_DIR, 'src/lib/aur-packages.json');
const NIX_UNFREE_FILE = path.join(ROOT_DIR, 'src/lib/nix-unfree.json');
const RPMFUSION_FILE = path.join(ROOT_DIR, 'src/lib/fedora-rpmfusion.json');
const CHIMERA_USER_FILE = path.join(ROOT_DIR, 'src/lib/chimera-user.json');
const VERIFIED_SNAPS_FILE = path.join(ROOT_DIR, 'src/lib/verified-snaps.json');
const SAFE_SNAP_NAME_RE = /^[a-z0-9][a-z0-9-]*$/;

const USER_AGENT = 'tuxmate-verifier/2.0 (+https://github.com/abusoww/tuxmate)';
const AUR_SUFFIXES = ['-bin', '-git', '-appimage'];

interface AppEntry {
    id: string;
    name: string;
    category: string;
    file: string;
    targets: Record<string, string | undefined>;
}

interface Finding {
    severity: 'error' | 'warning';
    distro: string;
    appId: string;
    appName: string;
    file: string;
    target: string;
    reason: string;
}

function decompressZstd(buf: Buffer): Buffer {
    const nativeZstd = (zlib as unknown as { zstdDecompressSync?: (input: Buffer) => Buffer }).zstdDecompressSync;
    if (typeof nativeZstd === 'function') {
        return nativeZstd(buf);
    }
    return execFileSync('zstd', ['-dc'], { input: buf, maxBuffer: 512 * 1024 * 1024 });
}

async function fetchWithRetry(url: string, init: RequestInit = {}, retries = 3, timeoutMs = 45_000): Promise<Response> {
    for (let attempt = 0; attempt <= retries; attempt++) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
            const headers = new Headers(init.headers);
            if (!headers.has('User-Agent')) headers.set('User-Agent', USER_AGENT);
            const res = await fetch(url, { ...init, headers, signal: controller.signal });
            clearTimeout(timer);
            if (res.status === 404 || res.ok) return res;
            if (attempt === retries) return res;
            if (res.status === 429) {
                await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
                continue;
            }
        } catch (err) {
            clearTimeout(timer);
            if (attempt === retries) throw err;
        }
        await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
    }
    throw new Error(`Unreachable retry loop for ${url}`);
}

async function fetchDecompressedText(url: string, retries = 3, timeoutMs = 120_000): Promise<string> {
    for (let attempt = 0; attempt <= retries; attempt++) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
            const res = await fetch(url, {
                headers: { 'User-Agent': USER_AGENT },
                signal: controller.signal,
            });
            if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
            const rawBuf = Buffer.from(await res.arrayBuffer());
            clearTimeout(timer);

            const encoding = res.headers.get('content-encoding')?.toLowerCase() ?? '';
            if (rawBuf.length >= 4 && rawBuf[0] === 0x28 && rawBuf[1] === 0xb5 && rawBuf[2] === 0x2f && rawBuf[3] === 0xfd) {
                return decompressZstd(rawBuf).toString('utf8');
            }
            if (rawBuf.length >= 2 && rawBuf[0] === 0x1f && rawBuf[1] === 0x8b) {
                return zlib.gunzipSync(rawBuf).toString('utf8');
            }
            if (
                rawBuf.length >= 6 &&
                rawBuf[0] === 0xfd &&
                rawBuf[1] === 0x37 &&
                rawBuf[2] === 0x7a &&
                rawBuf[3] === 0x58 &&
                rawBuf[4] === 0x5a &&
                rawBuf[5] === 0x00
            ) {
                return execFileSync('xz', ['-dc'], { input: rawBuf, maxBuffer: 512 * 1024 * 1024 }).toString('utf8');
            }
            if (url.endsWith('.br') && !encoding.includes('br')) {
                return zlib.brotliDecompressSync(rawBuf).toString('utf8');
            }
            return rawBuf.toString('utf8');
        } catch (err) {
            clearTimeout(timer);
            if (attempt === retries) throw err;
            await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
        }
    }
    throw new Error(`Unreachable download loop for ${url}`);
}

async function mapConcurrent<T, R>(items: T[], limit: number, worker: (item: T) => Promise<R>): Promise<R[]> {
    const results: R[] = new Array(items.length);
    let idx = 0;
    const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
        while (true) {
            const current = idx++;
            if (current >= items.length) break;
            results[current] = await worker(items[current]);
        }
    });
    await Promise.all(runners);
    return results;
}

async function loadApps(): Promise<AppEntry[]> {
    const files = (await fs.readdir(APPS_DIR)).filter((f) => f.endsWith('.json')).sort();
    const entries: AppEntry[] = [];
    for (const file of files) {
        const raw = JSON.parse(await fs.readFile(path.join(APPS_DIR, file), 'utf8'));
        for (const item of raw) {
            entries.push({
                id: item.id,
                name: item.name,
                category: item.category,
                file: `src/lib/apps/${file}`,
                targets: item.targets || {},
            });
        }
    }
    return entries;
}

interface ArchRepoDbIndex {
    realNames: Set<string>;
    virtualProviders: Map<string, Set<string>>;
}

async function loadArchRepoDb(urls: string[]): Promise<ArchRepoDbIndex> {
    const realNames = new Set<string>();
    const virtualProviders = new Map<string, Set<string>>();
    await Promise.all(
        urls.map(async (url) => {
            const content = await fetchDecompressedText(url, 3, 60_000);
            const lines = content.split('\n');
            let mode: 'none' | 'name' | 'provides' = 'none';
            let currentPkg = '';

            for (const rawLine of lines) {
                const clean = rawLine.replace(/\0/g, '').trim();
                if (!clean) {
                    mode = 'none';
                    continue;
                }
                if (clean.endsWith('%NAME%')) {
                    mode = 'name';
                    continue;
                }
                if (clean.endsWith('%PROVIDES%')) {
                    mode = 'provides';
                    continue;
                }
                if (clean.startsWith('%') && clean.endsWith('%')) {
                    mode = 'none';
                    continue;
                }
                if (mode === 'name') {
                    currentPkg = clean;
                    realNames.add(clean);
                    mode = 'none';
                } else if (mode === 'provides' && currentPkg) {
                    const base = clean.split(/[<>=]/)[0].trim();
                    if (base && base !== currentPkg) {
                        let providers = virtualProviders.get(base);
                        if (!providers) {
                            providers = new Set<string>();
                            virtualProviders.set(base, providers);
                        }
                        providers.add(currentPkg);
                    }
                }
            }
        })
    );
    return { realNames, virtualProviders };
}

interface DebPackagesIndex {
    realPackages: Set<string>;
    virtualProviders: Map<string, Set<string>>;
}

async function loadDebPackagesIndex(urls: string[]): Promise<DebPackagesIndex> {
    const realPackages = new Set<string>();
    const virtualProviders = new Map<string, Set<string>>();
    await Promise.all(
        urls.map(async (url) => {
            const content = await fetchDecompressedText(url, 3, 90_000);
            const lines = content.split('\n');
            let currentPkg = '';
            for (const line of lines) {
                if (line.startsWith('Package: ')) {
                    currentPkg = line.slice(9).trim();
                    if (currentPkg) realPackages.add(currentPkg);
                } else if (line.startsWith('Provides: ') && currentPkg) {
                    const parts = line.slice(10).split(',');
                    for (const part of parts) {
                        const virtualPkg = part.trim().split(/\s|\(/)[0];
                        if (virtualPkg) {
                            let providers = virtualProviders.get(virtualPkg);
                            if (!providers) {
                                providers = new Set<string>();
                                virtualProviders.set(virtualPkg, providers);
                            }
                            providers.add(currentPkg);
                        }
                    }
                } else if (line.trim() === '') {
                    currentPkg = '';
                }
            }
        })
    );
    return { realPackages, virtualProviders };
}

interface RpmPrimaryMetadata {
    names: Set<string>;
    provides: Set<string>;
}

async function loadRpmPrimaryMetadata(repomdUrls: Array<string | string[]>): Promise<RpmPrimaryMetadata> {
    const names = new Set<string>();
    const provides = new Set<string>();
    await Promise.all(
        repomdUrls.map(async (entry) => {
            const candidates = Array.isArray(entry) ? entry : [entry];
            let content: string | null = null;
            let lastErr: unknown;

            for (const repomdUrl of candidates) {
                try {
                    const xml = await fetchDecompressedText(repomdUrl, 2, 25_000);
                    const match = xml.match(/<data\s+type="primary"\s*>[\s\S]*?<location\s+href="([^"]+)"/);
                    if (!match) throw new Error(`No <data type="primary"> location in ${repomdUrl}`);

                    const baseUrl = repomdUrl.replace(/repodata\/repomd\.xml$/, '');
                    const primaryUrl = `${baseUrl}${match[1]}`;
                    content = await fetchDecompressedText(primaryUrl, 2, 120_000);
                    break;
                } catch (err) {
                    lastErr = err;
                }
            }

            if (content === null) {
                throw lastErr instanceof Error ? lastErr : new Error(`Failed to fetch RPM metadata from ${candidates.join(', ')}`);
            }

            const pkgNameRegex = /<name>([^<]+)<\/name>/g;
            const providesBlockRegex = /<rpm:provides>([\s\S]*?)<\/rpm:provides>/g;
            const entryRegex = /<rpm:entry name="([^"()]+)"/g;

            let m: RegExpExecArray | null;
            while ((m = pkgNameRegex.exec(content)) !== null) {
                names.add(m[1].trim());
            }
            while ((m = providesBlockRegex.exec(content)) !== null) {
                const block = m[1];
                entryRegex.lastIndex = 0;
                let em: RegExpExecArray | null;
                while ((em = entryRegex.exec(block)) !== null) {
                    provides.add(em[1].trim());
                }
            }
        })
    );
    if (names.size < 100) {
        throw new Error(`RPM primary metadata parsed unexpectedly small (${names.size} packages)`);
    }
    return { names, provides };
}

async function verifyArch(apps: AppEntry[], findings: Finding[]): Promise<void> {
    const archApps = apps.filter((a) => a.targets.arch);
    const uniquePkgs = Array.from(new Set(archApps.map((a) => a.targets.arch!)));
    const aurConfig = JSON.parse(await fs.readFile(AUR_FILE, 'utf8')) as { packages: string[] };
    const aurAllowlist = new Set(aurConfig.packages);

    const [officialExisting, multilibExisting, aurExisting] = await Promise.all([
        loadArchRepoDb([
            'https://geo.mirror.pkgbuild.com/core/os/x86_64/core.db',
            'https://geo.mirror.pkgbuild.com/extra/os/x86_64/extra.db',
        ]),
        loadArchRepoDb([
            'https://geo.mirror.pkgbuild.com/multilib/os/x86_64/multilib.db',
        ]),
        (async () => {
            const set = new Set<string>();
            for (let i = 0; i < uniquePkgs.length; i += 120) {
                const chunk = uniquePkgs.slice(i, i + 120);
                const qs = chunk.map((p) => `arg[]=${encodeURIComponent(p)}`).join('&');
                const res = await fetchWithRetry(`https://aur.archlinux.org/rpc/v5/info?${qs}`);
                if (!res.ok) {
                    throw new Error(`Failed to fetch AUR RPC info: HTTP ${res.status}`);
                }
                const data = (await res.json()) as { results?: Array<{ Name: string }> };
                for (const item of data.results || []) {
                    set.add(item.Name);
                }
            }
            return set;
        })(),
    ]);

    for (const app of archApps) {
        const pkg = app.targets.arch!;
        const inOfficial = officialExisting.realNames.has(pkg);
        const officialVirtualProviders = officialExisting.virtualProviders.get(pkg);
        const inMultilib = multilibExisting.realNames.has(pkg);
        const inAur = aurExisting.has(pkg);
        const detectedAsAur = aurAllowlist.has(pkg) || AUR_SUFFIXES.some((s) => pkg.endsWith(s));

        if (!inOfficial && !inAur) {
            findings.push({
                severity: 'error',
                distro: 'arch',
                appId: app.id,
                appName: app.name,
                file: app.file,
                target: pkg,
                reason: officialVirtualProviders && officialVirtualProviders.size > 0
                    ? `Virtual provide in Arch official repos (provided by: ${Array.from(officialVirtualProviders).sort().join(', ')}); use concrete package name so pacman -Qi skip checks work`
                    : inMultilib
                        ? 'Package is only in Arch [multilib], which is disabled by default on clean Arch installs'
                        : 'Not found in Arch official repositories (core/extra) or AUR',
            });
            continue;
        }

        if (inOfficial && detectedAsAur) {
            findings.push({
                severity: 'warning',
                distro: 'arch',
                appId: app.id,
                appName: app.name,
                file: app.file,
                target: pkg,
                reason: 'Exists in Arch official repos but is classified as AUR (remove from aur-packages.json or check suffix)',
            });
        } else if (!inOfficial && inAur && !detectedAsAur) {
            findings.push({
                severity: 'error',
                distro: 'arch',
                appId: app.id,
                appName: app.name,
                file: app.file,
                target: pkg,
                reason: 'AUR-only package missing from src/lib/aur-packages.json (pacman -S will fail)',
            });
        }
    }

    const usedArchSet = new Set(uniquePkgs);
    for (const entry of aurConfig.packages) {
        if (!usedArchSet.has(entry)) {
            findings.push({
                severity: 'warning',
                distro: 'arch',
                appId: '_metadata',
                appName: 'aur-packages.json',
                file: 'src/lib/aur-packages.json',
                target: entry,
                reason: 'Unused entry in src/lib/aur-packages.json',
            });
        }
    }
}

async function verifyUbuntuAndDebian(apps: AppEntry[], findings: Finding[], runUbuntu: boolean, runDebian: boolean): Promise<void> {
    const checkDebTarget = (
        distro: 'ubuntu' | 'debian',
        repoLabel: string,
        index: DebPackagesIndex,
        app: AppEntry,
        pkg: string
    ) => {
        if (index.realPackages.has(pkg)) return;
        const providers = index.virtualProviders.get(pkg);
        if (!providers || providers.size === 0) {
            findings.push({
                severity: 'error',
                distro,
                appId: app.id,
                appName: app.name,
                file: app.file,
                target: pkg,
                reason: `Not found in ${repoLabel}`,
            });
        } else if (providers.size > 1) {
            findings.push({
                severity: 'error',
                distro,
                appId: app.id,
                appName: app.name,
                file: app.file,
                target: pkg,
                reason: `Ambiguous virtual package in ${repoLabel} (provided by: ${Array.from(providers).sort().join(', ')})`,
            });
        } else {
            const [realPkg] = Array.from(providers);
            findings.push({
                severity: 'error',
                distro,
                appId: app.id,
                appName: app.name,
                file: app.file,
                target: pkg,
                reason: `Virtual package in ${repoLabel}; use real package '${realPkg}' so dpkg skip checks work`,
            });
        }
    };

    if (runUbuntu) {
        const ubuntuIndex = await loadDebPackagesIndex([
            'https://archive.ubuntu.com/ubuntu/dists/resolute/main/binary-amd64/Packages.gz',
            'https://archive.ubuntu.com/ubuntu/dists/resolute/universe/binary-amd64/Packages.gz',
            'https://archive.ubuntu.com/ubuntu/dists/resolute/multiverse/binary-amd64/Packages.gz',
        ]);
        for (const app of apps) {
            const pkg = app.targets.ubuntu;
            if (pkg) checkDebTarget('ubuntu', 'Ubuntu 26.04 LTS (main/universe/multiverse)', ubuntuIndex, app, pkg);
        }
    }

    if (runDebian) {
        const debianIndex = await loadDebPackagesIndex([
            'https://deb.debian.org/debian/dists/trixie/main/binary-amd64/Packages.gz',
        ]);
        for (const app of apps) {
            const pkg = app.targets.debian;
            if (pkg) checkDebTarget('debian', 'Debian 13 Stable (trixie main)', debianIndex, app, pkg);
        }
    }
}

async function verifyFedora(apps: AppEntry[], findings: Finding[]): Promise<void> {
    const fedoraApps = apps.filter((a) => a.targets.fedora);
    const uniquePkgs = Array.from(new Set(fedoraApps.map((a) => a.targets.fedora!)));
    const rpmFusionConfig = JSON.parse(await fs.readFile(RPMFUSION_FILE, 'utf8')) as { packages: string[] };
    const rpmFusionAllowlist = new Set(rpmFusionConfig.packages);

    const [official, rpmFusion] = await Promise.all([
        loadRpmPrimaryMetadata([
            'https://dl.fedoraproject.org/pub/fedora/linux/releases/44/Everything/x86_64/os/repodata/repomd.xml',
            'https://dl.fedoraproject.org/pub/fedora/linux/updates/44/Everything/x86_64/repodata/repomd.xml',
        ]),
        loadRpmPrimaryMetadata([
            [
                'https://download1.rpmfusion.org/free/fedora/releases/44/Everything/x86_64/os/repodata/repomd.xml',
                'https://mirror.fcix.net/rpmfusion/free/fedora/releases/44/Everything/x86_64/os/repodata/repomd.xml',
                'https://mirrors.ocf.berkeley.edu/rpmfusion/free/fedora/releases/44/Everything/x86_64/os/repodata/repomd.xml',
            ],
            [
                'https://download1.rpmfusion.org/free/fedora/updates/44/x86_64/repodata/repomd.xml',
                'https://mirror.fcix.net/rpmfusion/free/fedora/updates/44/x86_64/repodata/repomd.xml',
                'https://mirrors.ocf.berkeley.edu/rpmfusion/free/fedora/updates/44/x86_64/repodata/repomd.xml',
            ],
            [
                'https://download1.rpmfusion.org/nonfree/fedora/releases/44/Everything/x86_64/os/repodata/repomd.xml',
                'https://mirror.fcix.net/rpmfusion/nonfree/fedora/releases/44/Everything/x86_64/os/repodata/repomd.xml',
                'https://mirrors.ocf.berkeley.edu/rpmfusion/nonfree/fedora/releases/44/Everything/x86_64/os/repodata/repomd.xml',
            ],
            [
                'https://download1.rpmfusion.org/nonfree/fedora/updates/44/x86_64/repodata/repomd.xml',
                'https://mirror.fcix.net/rpmfusion/nonfree/fedora/updates/44/x86_64/repodata/repomd.xml',
                'https://mirrors.ocf.berkeley.edu/rpmfusion/nonfree/fedora/updates/44/x86_64/repodata/repomd.xml',
            ],
        ]),
    ]);

    for (const app of fedoraApps) {
        const pkg = app.targets.fedora!;
        const inOfficial = official.names.has(pkg) || official.provides.has(pkg);
        const inRpmFusion = rpmFusion.names.has(pkg) || rpmFusion.provides.has(pkg);

        if (!inOfficial && !inRpmFusion) {
            findings.push({
                severity: 'error',
                distro: 'fedora',
                appId: app.id,
                appName: app.name,
                file: app.file,
                target: pkg,
                reason: 'Not found in Fedora 44 official repos or RPM Fusion (free/nonfree)',
            });
            continue;
        }

        if (!inOfficial && inRpmFusion && !rpmFusionAllowlist.has(pkg)) {
            findings.push({
                severity: 'error',
                distro: 'fedora',
                appId: app.id,
                appName: app.name,
                file: app.file,
                target: pkg,
                reason: 'Requires RPM Fusion but is missing from src/lib/fedora-rpmfusion.json',
            });
        } else if (inOfficial && rpmFusionAllowlist.has(pkg)) {
            findings.push({
                severity: 'warning',
                distro: 'fedora',
                appId: app.id,
                appName: app.name,
                file: app.file,
                target: pkg,
                reason: 'Exists in Fedora official repos; does not need fedora-rpmfusion.json',
            });
        }
    }

    const usedFedoraSet = new Set(uniquePkgs);
    for (const entry of rpmFusionConfig.packages) {
        if (!usedFedoraSet.has(entry)) {
            findings.push({
                severity: 'warning',
                distro: 'fedora',
                appId: '_metadata',
                appName: 'fedora-rpmfusion.json',
                file: 'src/lib/fedora-rpmfusion.json',
                target: entry,
                reason: 'Unused entry in src/lib/fedora-rpmfusion.json',
            });
        }
    }
}

async function verifyOpenSUSE(apps: AppEntry[], findings: Finding[]): Promise<void> {
    const suse = await loadRpmPrimaryMetadata([
        [
            'https://cdn.opensuse.org/tumbleweed/repo/oss/repodata/repomd.xml',
            'https://download.opensuse.org/tumbleweed/repo/oss/repodata/repomd.xml',
        ],
        [
            'https://cdn.opensuse.org/tumbleweed/repo/non-oss/repodata/repomd.xml',
            'https://download.opensuse.org/tumbleweed/repo/non-oss/repodata/repomd.xml',
        ],
    ]);

    for (const app of apps) {
        const pkg = app.targets.opensuse;
        if (!pkg) continue;
        if (!suse.names.has(pkg) && !suse.provides.has(pkg)) {
            findings.push({
                severity: 'error',
                distro: 'opensuse',
                appId: app.id,
                appName: app.name,
                file: app.file,
                target: pkg,
                reason: 'Not found in openSUSE Tumbleweed (oss/non-oss)',
            });
        }
    }
}

function extractTarEntryText(tarBuf: Buffer, targetName: string): string {
    let offset = 0;
    while (offset + 512 <= tarBuf.length) {
        const header = tarBuf.subarray(offset, offset + 512);
        if (header.every((b) => b === 0)) break;
        const rawName = header.subarray(0, 100).toString('utf8').replace(/\0.*$/, '');
        const prefix = header.subarray(345, 500).toString('utf8').replace(/\0.*$/, '');
        const fullName = prefix ? `${prefix}/${rawName}` : rawName;
        const typeFlag = header[156];
        const rawSize = header.subarray(124, 136).toString('ascii').replace(/\0.*$/, '').trim();
        const size = parseInt(rawSize, 8) || 0;
        const dataStart = offset + 512;
        if (size < 0 || dataStart + size > tarBuf.length) {
            throw new Error(`Truncated tar entry '${fullName}' in archive`);
        }
        const isRegularFile = typeFlag === 0 || typeFlag === 0x30;
        if (isRegularFile && (fullName === targetName || fullName.endsWith(`/${targetName}`))) {
            return tarBuf.subarray(dataStart, dataStart + size).toString('utf8');
        }
        offset = dataStart + Math.ceil(size / 512) * 512;
    }
    throw new Error(`Entry '${targetName}' not found in tar archive`);
}

async function verifyVoid(apps: AppEntry[], findings: Finding[]): Promise<void> {
    const res = await fetchWithRetry('https://repo-default.voidlinux.org/current/x86_64-repodata', {}, 3, 120_000);
    if (!res.ok) throw new Error(`HTTP ${res.status} fetching Void x86_64-repodata`);
    const rawBuf = Buffer.from(await res.arrayBuffer());
    const tarBuf = decompressZstd(rawBuf);
    const plistXml = extractTarEntryText(tarBuf, 'index.plist');

    const voidPackages = new Set<string>();
    const topKeyRe = /^\t<key>([^<]+)<\/key>$/gm;
    let m: RegExpExecArray | null;
    while ((m = topKeyRe.exec(plistXml)) !== null) {
        voidPackages.add(m[1]);
    }
    if (voidPackages.size < 5000) {
        throw new Error(`Void repodata index parsed unexpectedly small (${voidPackages.size} packages)`);
    }

    for (const app of apps) {
        const pkg = app.targets.void;
        if (!pkg) continue;
        if (!voidPackages.has(pkg)) {
            findings.push({
                severity: 'error',
                distro: 'void',
                appId: app.id,
                appName: app.name,
                file: app.file,
                target: pkg,
                reason: 'Not found in Void Linux official current repository',
            });
        }
    }
}

async function loadChimeraApkIndex(url: string): Promise<Set<string>> {
    const res = await fetchWithRetry(url, {}, 3, 120_000);
    if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
    const raw = Buffer.from(await res.arrayBuffer());
    if (raw.length < 16) {
        throw new Error(`Truncated Chimera APKINDEX for ${url}`);
    }

    const magic = raw.subarray(0, 4).toString('ascii');
    let buf: Buffer;
    if (magic === 'ADBd') {
        buf = zlib.inflateRawSync(raw.subarray(4));
    } else if (magic === 'ADB.') {
        buf = raw;
    } else if (magic === 'ADBc') {
        const alg = raw[4];
        const payload = raw.subarray(6);
        if (alg === 0) buf = payload;
        else if (alg === 1) buf = zlib.inflateRawSync(payload);
        else if (alg === 2) buf = decompressZstd(payload);
        else throw new Error(`Unsupported ADBc compression algorithm ${alg} for ${url}`);
    } else {
        throw new Error(`Unexpected Chimera APKINDEX format '${magic}' for ${url}`);
    }

    if (buf.length < 16 || buf.subarray(0, 8).toString('ascii') !== 'ADB.indx') {
        throw new Error(`Unexpected Chimera ADB schema for ${url}`);
    }

    // Walk ADB blocks from offset 8 (8-byte aligned) to find ADB_BLOCK_ADB (type 0) dynamically.
    let blockBase = -1;
    let blockEnd = -1;
    let pos = 8;
    while (pos + 4 <= buf.length) {
        const hdr = buf.readUInt32LE(pos);
        let blockType = hdr >>> 30;
        let totalSize = hdr & 0x3fffffff;
        let hdrLen = 4;
        if (blockType === 3) {
            if (pos + 16 > buf.length) break;
            blockType = totalSize;
            totalSize = Number(buf.readBigUInt64LE(pos + 8));
            hdrLen = 16;
        }
        if (totalSize < hdrLen || pos + totalSize > buf.length) break;
        if (blockType === 0) {
            blockBase = pos + hdrLen;
            blockEnd = pos + totalSize;
            break;
        }
        pos += Math.ceil(totalSize / 8) * 8;
    }
    if (blockBase < 0 || blockBase + 8 > blockEnd) {
        throw new Error(`Missing ADB_BLOCK_ADB in Chimera APKINDEX for ${url}`);
    }

    const readVal = (val: number): string | null => {
        const type = val >>> 28;
        const off = (val & 0x0fffffff) + blockBase;
        if (off < blockBase || off >= blockEnd) return null;
        if (type === 0x8) {
            const len = buf[off];
            if (off + 1 + len > blockEnd) return null;
            return buf.subarray(off + 1, off + 1 + len).toString('utf8');
        }
        if (type === 0x9) {
            if (off + 2 > blockEnd) return null;
            const len = buf.readUInt16LE(off);
            if (off + 2 + len > blockEnd) return null;
            return buf.subarray(off + 2, off + 2 + len).toString('utf8');
        }
        if (type === 0xa) {
            if (off + 4 > blockEnd) return null;
            const len = buf.readUInt32LE(off);
            if (off + 4 + len > blockEnd) return null;
            return buf.subarray(off + 4, off + 4 + len).toString('utf8');
        }
        return null;
    };
    const readList = (val: number): number[] => {
        const type = val >>> 28;
        const off = (val & 0x0fffffff) + blockBase;
        if ((type !== 0xd && type !== 0xe) || off < blockBase || off + 4 > blockEnd) return [];
        const cnt = buf.readUInt32LE(off);
        if (cnt === 0 || off + cnt * 4 > blockEnd) return [];
        const out: number[] = [];
        for (let i = 1; i < cnt; i++) out.push(buf.readUInt32LE(off + i * 4));
        return out;
    };

    const rootFields = readList(buf.readUInt32LE(blockBase + 4));
    const pkgVals = readList(rootFields[1] ?? 0);
    const names = new Set<string>();
    for (const pv of pkgVals) {
        const fields = readList(pv);
        const name = fields.length > 0 ? readVal(fields[0]) : null;
        if (name) names.add(name);
    }
    return names;
}

async function verifyChimera(apps: AppEntry[], findings: Finding[]): Promise<void> {
    const [mainPkgs, userPkgs] = await Promise.all([
        loadChimeraApkIndex('https://repo.chimera-linux.org/current/main/x86_64/APKINDEX.tar.gz'),
        loadChimeraApkIndex('https://repo.chimera-linux.org/current/user/x86_64/APKINDEX.tar.gz'),
    ]);
    if (mainPkgs.size < 3000 || userPkgs.size < 1000) {
        throw new Error(`Chimera APKINDEX parsed unexpectedly small (main=${mainPkgs.size}, user=${userPkgs.size})`);
    }

    const userConfig = JSON.parse(await fs.readFile(CHIMERA_USER_FILE, 'utf8')) as { packages: string[] };
    const listedUser = new Set(userConfig.packages);
    const usedChimeraTargets = new Set<string>();

    for (const app of apps) {
        const pkg = app.targets.chimera;
        if (!pkg) continue;
        usedChimeraTargets.add(pkg);

        const inMain = mainPkgs.has(pkg);
        const inUser = userPkgs.has(pkg);

        if (!inMain && !inUser) {
            findings.push({
                severity: 'error',
                distro: 'chimera',
                appId: app.id,
                appName: app.name,
                file: app.file,
                target: pkg,
                reason: 'Not found in Chimera Linux official main or user repositories',
            });
            continue;
        }

        if (!inMain && inUser && !listedUser.has(pkg)) {
            findings.push({
                severity: 'error',
                distro: 'chimera',
                appId: app.id,
                appName: app.name,
                file: app.file,
                target: pkg,
                reason: 'Requires Chimera user repo (chimera-repo-user) but missing from src/lib/chimera-user.json',
            });
        } else if (inMain && listedUser.has(pkg)) {
            findings.push({
                severity: 'warning',
                distro: 'chimera',
                appId: app.id,
                appName: app.name,
                file: 'src/lib/chimera-user.json',
                target: pkg,
                reason: 'Listed in chimera-user.json but already available in Chimera main repository',
            });
        }
    }

    for (const entry of userConfig.packages) {
        if (!usedChimeraTargets.has(entry)) {
            findings.push({
                severity: 'warning',
                distro: 'chimera',
                appId: '_metadata',
                appName: 'chimera-user.json',
                file: 'src/lib/chimera-user.json',
                target: entry,
                reason: 'Unused entry in src/lib/chimera-user.json',
            });
        }
    }
}

async function verifyNix(apps: AppEntry[], findings: Finding[]): Promise<void> {
    const raw = await fetchDecompressedText('https://channels.nixos.org/nixos-unstable/packages.json.br', 3, 120_000);
    const data = JSON.parse(raw) as {
        packages: Record<string, {
            meta?: {
                broken?: boolean;
                unfree?: boolean;
                insecure?: boolean;
                knownVulnerabilities?: string[];
                unsupported?: boolean;
                platforms?: unknown[];
            };
        }>;
    };
    const nixPackages = data.packages || {};

    const unfreeConfig = JSON.parse(await fs.readFile(NIX_UNFREE_FILE, 'utf8')) as { packages: string[] };
    const unfreeSet = new Set(unfreeConfig.packages.map((p) => p.trim().toLowerCase()));
    const matchesUnfree = (pkg: string) => unfreeSet.has(pkg.trim().toLowerCase());

    const usedNixTargets = new Set<string>();

    const supportsLinuxX64 = (platforms?: unknown[]): boolean => {
        if (!Array.isArray(platforms) || platforms.length === 0) return true;
        return platforms.some((pl) => {
            if (typeof pl === 'string') return pl === 'x86_64-linux' || pl === 'i686-linux';
            if (pl && typeof pl === 'object') {
                const rec = pl as { kernel?: { name?: string }; cpu?: { family?: string; name?: string } };
                if (rec.kernel?.name && rec.kernel.name !== 'linux') return false;
                if (rec.cpu) {
                    return rec.cpu.family === 'x86' || rec.cpu.name === 'x86_64' || rec.cpu.name === 'i686';
                }
                return rec.kernel?.name === 'linux';
            }
            return false;
        });
    };

    for (const app of apps) {
        const pkg = app.targets.nix;
        if (!pkg) continue;
        usedNixTargets.add(pkg.trim().toLowerCase());

        const entry = nixPackages[pkg];
        if (!entry) {
            findings.push({
                severity: 'error',
                distro: 'nix',
                appId: app.id,
                appName: app.name,
                file: app.file,
                target: pkg,
                reason: 'Attribute not found in nixos-unstable',
            });
            continue;
        }

        if (entry.meta?.broken) {
            findings.push({
                severity: 'error',
                distro: 'nix',
                appId: app.id,
                appName: app.name,
                file: app.file,
                target: pkg,
                reason: 'Marked as meta.broken in nixos-unstable',
            });
        }

        if (entry.meta?.insecure || (entry.meta?.knownVulnerabilities?.length ?? 0) > 0) {
            findings.push({
                severity: 'error',
                distro: 'nix',
                appId: app.id,
                appName: app.name,
                file: app.file,
                target: pkg,
                reason: 'Marked as meta.insecure / knownVulnerabilities in nixos-unstable',
            });
        }

        if (entry.meta?.unsupported) {
            findings.push({
                severity: 'error',
                distro: 'nix',
                appId: app.id,
                appName: app.name,
                file: app.file,
                target: pkg,
                reason: 'Marked as meta.unsupported in nixos-unstable',
            });
        }

        if (!supportsLinuxX64(entry.meta?.platforms)) {
            findings.push({
                severity: 'error',
                distro: 'nix',
                appId: app.id,
                appName: app.name,
                file: app.file,
                target: pkg,
                reason: 'Package meta.platforms does not support x86_64-linux',
            });
        }

        if (entry.meta?.unfree && !matchesUnfree(pkg)) {
            findings.push({
                severity: 'error',
                distro: 'nix',
                appId: app.id,
                appName: app.name,
                file: app.file,
                target: pkg,
                reason: 'Package is meta.unfree in Nixpkgs but missing from src/lib/nix-unfree.json',
            });
        } else if (!entry.meta?.unfree && matchesUnfree(pkg)) {
            findings.push({
                severity: 'warning',
                distro: 'nix',
                appId: app.id,
                appName: app.name,
                file: 'src/lib/nix-unfree.json',
                target: pkg,
                reason: 'Listed in nix-unfree.json but meta.unfree is not true in nixos-unstable',
            });
        }
    }

    for (const entry of unfreeConfig.packages) {
        const low = entry.trim().toLowerCase();
        if (!usedNixTargets.has(low)) {
            findings.push({
                severity: 'warning',
                distro: 'nix',
                appId: '_metadata',
                appName: 'nix-unfree.json',
                file: 'src/lib/nix-unfree.json',
                target: entry,
                reason: 'Unused entry in src/lib/nix-unfree.json',
            });
        }
    }
}

async function verifyFlatpak(apps: AppEntry[], findings: Finding[]): Promise<void> {
    const res = await fetchWithRetry('https://flathub.org/api/v2/appstream');
    if (!res.ok) throw new Error(`Failed to fetch Flathub appstream: HTTP ${res.status}`);
    const ids = new Set((await res.json()) as string[]);

    for (const app of apps) {
        const pkg = app.targets.flatpak;
        if (pkg && !ids.has(pkg)) {
            findings.push({
                severity: 'error',
                distro: 'flatpak',
                appId: app.id,
                appName: app.name,
                file: app.file,
                target: pkg,
                reason: 'App ID not found on Flathub',
            });
        }
    }
}

async function verifySnap(apps: AppEntry[], findings: Finding[]): Promise<void> {
    const snapApps = apps.filter((a) => a.targets.snap);
    const verifiedConfig = JSON.parse(await fs.readFile(VERIFIED_SNAPS_FILE, 'utf8')) as { apps: string[] };
    const verifiedAllowlist = new Set(verifiedConfig.apps);
    const usedSnapNames = new Set<string>();

    await mapConcurrent(snapApps, 5, async (app) => {
        const raw = app.targets.snap!;
        const parts = raw.trim().split(/\s+/);
        const snapName = parts[0];
        const validFormat =
            SAFE_SNAP_NAME_RE.test(snapName) &&
            (parts.length === 1 || (parts.length === 2 && parts[1] === '--classic'));

        if (!validFormat) {
            findings.push({
                severity: 'error',
                distro: 'snap',
                appId: app.id,
                appName: app.name,
                file: app.file,
                target: raw,
                reason: 'Invalid Snap target format (only "<name>" or "<name> --classic" is allowed)',
            });
            return;
        }

        usedSnapNames.add(snapName);
        const hasClassicFlag = parts.length === 2 && parts[1] === '--classic';

        const res = await fetchWithRetry(
            `https://api.snapcraft.io/v2/snaps/info/${encodeURIComponent(snapName)}?fields=confinement,publisher`,
            { headers: { 'Snap-Device-Series': '16' } }
        );

        if (!res.ok) {
            findings.push({
                severity: 'error',
                distro: 'snap',
                appId: app.id,
                appName: app.name,
                file: app.file,
                target: raw,
                reason: res.status === 404
                    ? `Snap '${snapName}' does not exist in Snap Store`
                    : `Snap Store lookup failed with HTTP ${res.status}; not verified`,
            });
            return;
        }

        const info = (await res.json()) as {
            'default-track'?: string | null;
            snap?: {
                publisher?: { validation?: string; username?: string };
            };
            'channel-map'?: Array<{
                channel?: { risk?: string; architecture?: string; track?: string; branch?: string | null };
                confinement?: string;
            }>;
        };

        const defaultTrack = info['default-track'] || 'latest';
        const channels = info['channel-map'] || [];
        const matchingChannels = channels.filter(
            (c) =>
                c.channel?.risk === 'stable' &&
                c.channel?.architecture === 'amd64' &&
                (c.channel?.track || 'latest') === defaultTrack &&
                !c.channel?.branch
        );
        if (matchingChannels.length === 0) {
            findings.push({
                severity: 'error',
                distro: 'snap',
                appId: app.id,
                appName: app.name,
                file: app.file,
                target: raw,
                reason: `No amd64 stable channel published on default track '${defaultTrack}' in Snap Store`,
            });
            return;
        }

        const requiresClassic = matchingChannels.some((c) => c.confinement === 'classic');
        if (requiresClassic && !hasClassicFlag) {
            findings.push({
                severity: 'error',
                distro: 'snap',
                appId: app.id,
                appName: app.name,
                file: app.file,
                target: raw,
                reason: 'Snap uses classic confinement; target must include --classic',
            });
        } else if (!requiresClassic && hasClassicFlag) {
            findings.push({
                severity: 'warning',
                distro: 'snap',
                appId: app.id,
                appName: app.name,
                file: app.file,
                target: raw,
                reason: 'Snap uses strict confinement; remove unnecessary --classic flag',
            });
        }

        const isApiVerified = info.snap?.publisher?.validation === 'verified';
        if (verifiedAllowlist.has(snapName) && !isApiVerified) {
            findings.push({
                severity: 'error',
                distro: 'snap',
                appId: app.id,
                appName: app.name,
                file: 'src/lib/verified-snaps.json',
                target: snapName,
                reason: `Listed in verified-snaps.json but publisher validation is '${info.snap?.publisher?.validation ?? 'unknown'}'`,
            });
        } else if (!verifiedAllowlist.has(snapName) && isApiVerified) {
            findings.push({
                severity: 'warning',
                distro: 'snap',
                appId: app.id,
                appName: app.name,
                file: 'src/lib/verified-snaps.json',
                target: snapName,
                reason: 'Officially verified publisher on Snap Store; add to src/lib/verified-snaps.json',
            });
        }
    });

    for (const entry of verifiedConfig.apps) {
        if (!usedSnapNames.has(entry)) {
            findings.push({
                severity: 'warning',
                distro: 'snap',
                appId: '_metadata',
                appName: 'verified-snaps.json',
                file: 'src/lib/verified-snaps.json',
                target: entry,
                reason: 'Unused entry in src/lib/verified-snaps.json',
            });
        }
    }
}

async function verifyHomebrew(apps: AppEntry[], findings: Finding[]): Promise<void> {
    const brewApps = apps.filter((a) => a.targets.homebrew);
    await mapConcurrent(brewApps, 20, async (app) => {
        const raw = app.targets.homebrew!;
        const isCask = raw.startsWith('--cask ');
        const name = isCask ? raw.slice(7) : raw;
        const kind = isCask ? 'cask' : 'formula';
        if (raw !== raw.trim() || name !== name.trim() || !name || /\s/.test(name)) {
            findings.push({
                severity: 'error',
                distro: 'homebrew',
                appId: app.id,
                appName: app.name,
                file: app.file,
                target: raw,
                reason: 'Invalid Homebrew target spacing or format',
            });
            return;
        }

        const res = await fetchWithRetry(`https://formulae.brew.sh/api/${kind}/${encodeURIComponent(name)}.json`);
        if (!res.ok) {
            findings.push({
                severity: 'error',
                distro: 'homebrew',
                appId: app.id,
                appName: app.name,
                file: app.file,
                target: raw,
                reason: res.status === 404
                    ? `Homebrew ${kind} '${name}' not found`
                    : `Homebrew API lookup failed with HTTP ${res.status}; not verified`,
            });
            return;
        }

        const meta = (await res.json()) as {
            deprecated?: boolean;
            deprecation_reason?: string;
            disabled?: boolean;
            disable_reason?: string;
            requirements?: Array<{ name?: string }>;
            depends_on?: { linux?: unknown };
        };

        if (meta.disabled) {
            findings.push({
                severity: 'error',
                distro: 'homebrew',
                appId: app.id,
                appName: app.name,
                file: app.file,
                target: raw,
                reason: `Homebrew ${kind} is disabled (${meta.disable_reason || 'unsupported'})`,
            });
        } else if (
            (!isCask && Array.isArray(meta.requirements) && meta.requirements.some((r) => r?.name === 'linux')) ||
            (isCask && Boolean(meta.depends_on?.linux))
        ) {
            findings.push({
                severity: 'error',
                distro: 'homebrew',
                appId: app.id,
                appName: app.name,
                file: app.file,
                target: raw,
                reason: `Homebrew ${kind} is Linux-only (fails unconditionally on macOS)`,
            });
        } else if (meta.deprecated) {
            findings.push({
                severity: 'warning',
                distro: 'homebrew',
                appId: app.id,
                appName: app.name,
                file: app.file,
                target: raw,
                reason: `Homebrew ${kind} is deprecated (${meta.deprecation_reason || 'deprecated'})`,
            });
        }
    });
}

const KNOWN_DISTROS = new Set([
    'arch',
    'ubuntu',
    'debian',
    'fedora',
    'opensuse',
    'void',
    'chimera',
    'nix',
    'flatpak',
    'snap',
    'homebrew',
]);

async function main() {
    const args = process.argv.slice(2);
    const jsonOutput = args.includes('--json');
    const distroFlag = args.find((a) => a.startsWith('--distro='));
    let selectedDistros: Set<string> | null = null;
    if (distroFlag) {
        const rawList = distroFlag
            .slice('--distro='.length)
            .split(',')
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean);
        if (rawList.length === 0) {
            throw new Error(`Invalid --distro flag '${distroFlag}'. Expected one or more of: ${Array.from(KNOWN_DISTROS).join(', ')}`);
        }
        const unknown = rawList.filter((d) => !KNOWN_DISTROS.has(d));
        if (unknown.length > 0) {
            throw new Error(`Unknown distro(s) in --distro: ${unknown.join(', ')}. Valid values: ${Array.from(KNOWN_DISTROS).join(', ')}`);
        }
        selectedDistros = new Set(rawList);
    }
    const shouldRun = (d: string) => !selectedDistros || selectedDistros.has(d);

    const startTime = Date.now();
    const apps = await loadApps();
    const findings: Finding[] = [];

    if (!jsonOutput) {
        console.log(`Verifying ${apps.length} apps across official upstream indexes...`);
    }

    const taskFns: Array<() => Promise<void>> = [];
    if (shouldRun('arch')) taskFns.push(() => verifyArch(apps, findings));
    if (shouldRun('ubuntu') || shouldRun('debian')) {
        taskFns.push(() => verifyUbuntuAndDebian(apps, findings, shouldRun('ubuntu'), shouldRun('debian')));
    }
    if (shouldRun('fedora')) taskFns.push(() => verifyFedora(apps, findings));
    if (shouldRun('opensuse')) taskFns.push(() => verifyOpenSUSE(apps, findings));
    if (shouldRun('void')) taskFns.push(() => verifyVoid(apps, findings));
    if (shouldRun('chimera')) taskFns.push(() => verifyChimera(apps, findings));
    if (shouldRun('nix')) taskFns.push(() => verifyNix(apps, findings));
    if (shouldRun('flatpak')) taskFns.push(() => verifyFlatpak(apps, findings));
    if (shouldRun('snap')) taskFns.push(() => verifySnap(apps, findings));
    if (shouldRun('homebrew')) taskFns.push(() => verifyHomebrew(apps, findings));
    if (!selectedDistros) {
        taskFns.push(async () => {
            const npmApps = apps.filter((a) => a.targets.npm);
            await mapConcurrent(npmApps, 8, async (app) => {
                const pkg = app.targets.npm!;
                const res = await fetchWithRetry(`https://registry.npmjs.org/${pkg}`);
                if (!res.ok) {
                    findings.push({
                        severity: 'error',
                        distro: 'npm',
                        appId: app.id,
                        appName: app.name,
                        file: app.file,
                        target: pkg,
                        reason: `npm package '${pkg}' lookup failed with HTTP ${res.status}`,
                    });
                }
            });

            const scriptApps = apps.filter((a) => a.targets.script);
            await mapConcurrent(scriptApps, 4, async (app) => {
                const raw = app.targets.script!;
                const urlMatch = raw.match(/https:\/\/\S+/);
                if (!urlMatch) {
                    findings.push({
                        severity: 'error',
                        distro: 'script',
                        appId: app.id,
                        appName: app.name,
                        file: app.file,
                        target: raw,
                        reason: 'Script target missing https:// URL',
                    });
                    return;
                }
                const res = await fetchWithRetry(urlMatch[0]);
                if (!res.ok) {
                    findings.push({
                        severity: 'error',
                        distro: 'script',
                        appId: app.id,
                        appName: app.name,
                        file: app.file,
                        target: raw,
                        reason: `Installer URL returned HTTP ${res.status}`,
                    });
                    return;
                }
                const body = await res.text();
                if (!body.trimStart().startsWith('#!')) {
                    findings.push({
                        severity: 'warning',
                        distro: 'script',
                        appId: app.id,
                        appName: app.name,
                        file: app.file,
                        target: raw,
                        reason: 'Installer URL response does not start with a shebang (#!)',
                    });
                }
            });
        });
    }

    await mapConcurrent(taskFns, 3, (fn) => fn());

    findings.sort((a, b) =>
        a.distro.localeCompare(b.distro) ||
        a.severity.localeCompare(b.severity) ||
        a.appId.localeCompare(b.appId)
    );

    const errors = findings.filter((f) => f.severity === 'error');
    const warnings = findings.filter((f) => f.severity === 'warning');
    const elapsedSec = ((Date.now() - startTime) / 1000).toFixed(1);

    if (jsonOutput) {
        console.log(
            JSON.stringify(
                {
                    checkedApps: apps.length,
                    elapsedSeconds: Number(elapsedSec),
                    errorCount: errors.length,
                    warningCount: warnings.length,
                    findings,
                },
                null,
                2
            )
        );
    } else {
        if (findings.length === 0) {
            console.log(`All package targets verified cleanly across ${apps.length} apps in ${elapsedSec}s.`);
        } else {
            for (const f of findings) {
                const tag = f.severity === 'error' ? 'ERROR' : 'WARN ';
                console.log(`[${tag}] [${f.distro.padEnd(8)}] ${f.appId.padEnd(18)} (${f.target}) -> ${f.reason}`);
            }
            console.log(
                `\nCompleted in ${elapsedSec}s: ${errors.length} error(s), ${warnings.length} warning(s).`
            );
        }
    }

    if (errors.length > 0) {
        process.exitCode = 1;
    }
}

main().catch((err) => {
    console.error('Verifier failed:', err);
    process.exit(2);
});
