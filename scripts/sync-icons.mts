import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APPS_DIR = path.join(ROOT, 'src/lib/apps');
const PUBLIC_ICONS_DIR = path.join(ROOT, 'public/icons');
const APPS_ICONS_DIR = path.join(PUBLIC_ICONS_DIR, 'apps');
const DISTROS_ICONS_DIR = path.join(PUBLIC_ICONS_DIR, 'distros');
const MANIFEST_PATH = path.join(ROOT, 'src/lib/icon-manifest.json');

interface IconifyDef {
    type: 'iconify';
    set: string;
    name: string;
    color?: string;
}

interface UrlIconDef {
    type: 'url';
    url: string;
}

type IconDef = IconifyDef | UrlIconDef;

interface AppRecord {
    id: string;
    name: string;
    icon: IconDef;
}

interface IconifyIconData {
    body: string;
    width?: number;
    height?: number;
    left?: number;
    top?: number;
    hFlip?: boolean;
    vFlip?: boolean;
    rotate?: number;
}

interface IconifyCollection {
    prefix: string;
    width?: number;
    height?: number;
    icons: Record<string, IconifyIconData>;
    aliases?: Record<string, { parent: string } & Partial<IconifyIconData>>;
}

const DISTRO_ICONS: Record<string, IconDef> = {
    ubuntu: { type: 'iconify', set: 'simple-icons', name: 'ubuntu', color: '#E95420' },
    debian: { type: 'iconify', set: 'simple-icons', name: 'debian', color: '#A81D33' },
    arch: { type: 'iconify', set: 'simple-icons', name: 'archlinux', color: '#1793D1' },
    fedora: { type: 'iconify', set: 'simple-icons', name: 'fedora', color: '#51A2DA' },
    opensuse: { type: 'iconify', set: 'simple-icons', name: 'opensuse', color: '#73BA25' },
    void: { type: 'iconify', set: 'simple-icons', name: 'voidlinux', color: '#478061' },
    chimera: { type: 'url', url: 'https://raw.githubusercontent.com/chimera-linux/chimera-artwork/master/icons/chimera-logo.svg' },
    nix: { type: 'iconify', set: 'simple-icons', name: 'nixos', color: '#5277C3' },
    flatpak: { type: 'iconify', set: 'simple-icons', name: 'flatpak', color: '#4A90D9' },
    snap: { type: 'iconify', set: 'simple-icons', name: 'snapcraft', color: '#82BEA0' },
    homebrew: { type: 'iconify', set: 'simple-icons', name: 'homebrew', color: '#FBB040' },
};

const forceDownload = process.argv.includes('--force');
const collectionCache = new Map<string, IconifyCollection>();

function loadCollection(set: string): IconifyCollection {
    const cached = collectionCache.get(set);
    if (cached) return cached;
    const mod = require(`@iconify-json/${set}/icons.json`) as IconifyCollection;
    collectionCache.set(set, mod);
    return mod;
}

function renderIconifySvg(def: IconifyDef): string | null {
    const col = loadCollection(def.set);
    let currentName = def.name;
    let iconData = col.icons[currentName];
    let mergedTransform: Partial<IconifyIconData> = {};

    // Follow chained aliases (bounded to prevent cycles) and merge transform flags
    for (let depth = 0; !iconData && col.aliases?.[currentName] && depth < 10; depth++) {
        const alias = col.aliases[currentName];
        mergedTransform = {
            ...alias,
            ...mergedTransform,
            hFlip: Boolean(alias.hFlip) !== Boolean(mergedTransform.hFlip),
            vFlip: Boolean(alias.vFlip) !== Boolean(mergedTransform.vFlip),
            rotate: ((alias.rotate ?? 0) + (mergedTransform.rotate ?? 0)) % 4,
        };
        currentName = alias.parent;
        iconData = col.icons[currentName];
    }
    if (!iconData) return null;

    const width = mergedTransform.width ?? iconData.width ?? col.width ?? 24;
    const height = mergedTransform.height ?? iconData.height ?? col.height ?? 24;
    const left = mergedTransform.left ?? iconData.left ?? 0;
    const top = mergedTransform.top ?? iconData.top ?? 0;
    const hFlip = Boolean(iconData.hFlip) !== Boolean(mergedTransform.hFlip);
    const vFlip = Boolean(iconData.vFlip) !== Boolean(mergedTransform.vFlip);
    const rotate = ((iconData.rotate ?? 0) + (mergedTransform.rotate ?? 0)) % 4;

    let body = iconData.body;
    if (def.color) {
        body = body.replaceAll('currentColor', def.color);
    }

    const transforms: string[] = [];
    if (rotate === 1) transforms.push(`translate(${height} 0) rotate(90)`);
    else if (rotate === 2) transforms.push(`translate(${width} ${height}) rotate(180)`);
    else if (rotate === 3) transforms.push(`translate(0 ${width}) rotate(270)`);
    if (hFlip) transforms.push(`translate(${width} 0) scale(-1 1)`);
    if (vFlip) transforms.push(`translate(0 ${height}) scale(1 -1)`);

    const viewW = rotate % 2 === 1 ? height : width;
    const viewH = rotate % 2 === 1 ? width : height;
    const wrappedBody = transforms.length > 0 ? `<g transform="${transforms.join(' ')}">${body}</g>` : body;

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${left} ${top} ${viewW} ${viewH}" width="${viewW}" height="${viewH}">${wrappedBody}</svg>\n`;
}

class IconSecurityError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'IconSecurityError';
    }
}

const UNSAFE_SVG_PATTERNS: Array<{ re: RegExp; label: string }> = [
    { re: /<(?:[a-z0-9_.-]+:)?script(?:[\s/>]|$)/i, label: '<script> tag' },
    { re: /<(?:[a-z0-9_.-]+:)?(?:foreignObject|iframe|embed|object)(?:[\s/>]|$)/i, label: 'embedded active content element' },
    { re: /<!ENTITY\b/i, label: 'XML ENTITY declaration' },
    { re: /<\?xml-stylesheet\b/i, label: 'XML stylesheet processing instruction' },
    { re: /\bon[a-z]+\s*=/i, label: 'inline event handler attribute' },
    { re: /<(?:[a-z0-9_.-]+:)?(?:set|animate)\b[^>]*\battributeName\s*=\s*["']\s*(?:xlink:)?href\b/i, label: 'SMIL href animation' },
    { re: /@import\b/i, label: 'CSS @import directive' },
    { re: /url\(\s*["']?\s*(?:https?:|\/\/|javascript:|vbscript:|data:(?:text\/html|image\/svg\+xml|application\/(?:x?html|xml)))/i, label: 'external or active CSS url()' },
    { re: /(?:href|xlink:href)\s*=\s*["']\s*(?:https?:|\/\/|javascript:|vbscript:|data:(?:text\/html|image\/svg\+xml|application\/(?:x?html|xml)))/i, label: 'external or active SVG href' },
];

function safeFromCodePoint(cp: number): string {
    if (!Number.isInteger(cp) || cp < 0 || cp > 0x10ffff) return '';
    return String.fromCodePoint(cp);
}

function decodeHtmlEntities(input: string): string {
    return input
        .replace(/&#x([0-9a-f]+);?/gi, (_, hex) => safeFromCodePoint(parseInt(hex, 16)))
        .replace(/&#([0-9]+);?/g, (_, dec) => safeFromCodePoint(parseInt(dec, 10)))
        .replace(/&colon;/gi, ':')
        .replace(/&tab;/gi, '\t')
        .replace(/&newline;/gi, '\n');
}

function decodeCssEscapes(input: string): string {
    return input.replace(/\\([0-9a-f]{1,6})\s?/gi, (_, hex) => safeFromCodePoint(parseInt(hex, 16)));
}

function detectExtension(contentType: string, buf: Buffer): string | null {
    const ct = contentType.toLowerCase();
    const head = buf.subarray(0, 1024).toString('utf8').trimStart();
    const headNoComments = head.replace(/^(?:<!--[\s\S]*?-->\s*)+/, '');
    const headLower = headNoComments.toLowerCase();

    if (ct.includes('text/html') || headLower.startsWith('<!doctype html') || headLower.startsWith('<html')) {
        return null;
    }
    if (
        headLower.startsWith('<svg') ||
        (headLower.startsWith('<?xml') && buf.toString('utf8').toLowerCase().includes('<svg')) ||
        (ct.includes('svg') && buf.toString('utf8').toLowerCase().includes('<svg'))
    ) {
        return 'svg';
    }
    if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
        return 'png';
    }
    if (buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
        return 'webp';
    }
    if (
        buf.length >= 12 &&
        buf.subarray(4, 8).toString('ascii') === 'ftyp' &&
        ['avif', 'avis', 'mif1'].includes(buf.subarray(8, 12).toString('ascii'))
    ) {
        return 'avif';
    }
    if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
        return 'jpg';
    }
    if (buf.length >= 4 && buf[0] === 0x00 && buf[1] === 0x00 && buf[2] === 0x01 && buf[3] === 0x00) {
        return 'ico';
    }

    return null;
}

function validateSvgSecurity(svgText: string, url: string): void {
    const decoded = decodeHtmlEntities(svgText);
    const cssDecoded = decodeCssEscapes(decoded);
    const compactSchemes = cssDecoded.replace(/[\u0000-\u0020]+/g, '');
    if (/(?:javascript|vbscript):|data:(?:text\/html|image\/svg\+xml|application\/(?:x?html|xml))/i.test(compactSchemes)) {
        throw new IconSecurityError(`Rejected SVG from ${url}: contains active script/data URI`);
    }
    for (const candidate of [svgText, decoded, cssDecoded]) {
        for (const { re, label } of UNSAFE_SVG_PATTERNS) {
            if (re.test(candidate)) {
                throw new IconSecurityError(`Rejected SVG from ${url}: contains ${label}`);
            }
        }
    }
}

function findExistingAppIcon(appId: string): string | null {
    if (!fs.existsSync(APPS_ICONS_DIR)) return null;
    for (const ext of ['svg', 'png', 'webp', 'avif', 'jpg', 'ico']) {
        const file = path.join(APPS_ICONS_DIR, `${appId}.${ext}`);
        if (fs.existsSync(file) && fs.statSync(file).size > 0) {
            return `/icons/apps/${appId}.${ext}`;
        }
    }
    return null;
}

async function fetchUrlIcon(url: string): Promise<{ ext: string; data: Buffer } | null> {
    for (let attempt = 1; attempt <= 3; attempt++) {
        try {
            const res = await fetch(url, {
                headers: {
                    'User-Agent': 'TuxMate-IconSync/1.0 (+https://github.com/abusoww/tuxmate)',
                    Accept: 'image/svg+xml,image/png,image/webp,image/*,*/*;q=0.8',
                },
                redirect: 'follow',
                signal: AbortSignal.timeout(15000),
            });
            if (!res.ok) {
                if (attempt < 3 && (res.status === 429 || res.status >= 500)) {
                    await new Promise((r) => setTimeout(r, 800 * attempt));
                    continue;
                }
                return null;
            }
            const buf = Buffer.from(await res.arrayBuffer());
            if (buf.length < 32) return null;
            const ext = detectExtension(res.headers.get('content-type') || '', buf);
            if (!ext) return null;
            if (ext === 'svg') {
                validateSvgSecurity(buf.toString('utf8'), url);
            }
            return { ext, data: buf };
        } catch (err) {
            if (err instanceof IconSecurityError) {
                console.error(`  [SEC] ${err.message}`);
                return null;
            }
            if (attempt === 3) {
                console.error(`  [ERR] ${url}: ${err instanceof Error ? err.message : String(err)}`);
                return null;
            }
            await new Promise((r) => setTimeout(r, 600 * attempt));
        }
    }
    return null;
}

function removeOtherExtensions(dir: string, id: string, keepExt: string) {
    for (const ext of ['svg', 'png', 'webp', 'avif', 'jpg', 'ico']) {
        if (ext === keepExt) continue;
        const candidate = path.join(dir, `${id}.${ext}`);
        if (fs.existsSync(candidate)) fs.unlinkSync(candidate);
    }
}

async function main() {
    fs.mkdirSync(APPS_ICONS_DIR, { recursive: true });
    fs.mkdirSync(DISTROS_ICONS_DIR, { recursive: true });

    const previousManifest: { urlSources?: Record<string, string> } = fs.existsSync(MANIFEST_PATH)
        ? (JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8')) as { urlSources?: Record<string, string> })
        : {};
    const prevUrlSources = previousManifest.urlSources ?? {};

    const manifest: { distros: Record<string, string>; apps: Record<string, string>; urlSources: Record<string, string> } = {
        distros: {},
        apps: {},
        urlSources: {},
    };
    const failures: string[] = [];

    // 1. Sync all distro icons from local Iconify JSON or official SVG URL
    for (const [distroId, def] of Object.entries(DISTRO_ICONS)) {
        if (def.type === 'iconify') {
            const svg = renderIconifySvg(def);
            if (!svg) {
                failures.push(`distro:${distroId} (${def.set}:${def.name} not found in @iconify-json/${def.set})`);
                continue;
            }
            fs.writeFileSync(path.join(DISTROS_ICONS_DIR, `${distroId}.svg`), svg, 'utf8');
            manifest.distros[distroId] = `/icons/distros/${distroId}.svg`;
        } else {
            const targetFile = path.join(DISTROS_ICONS_DIR, `${distroId}.svg`);
            const sourceKey = `distro:${distroId}`;
            const urlUnchanged = prevUrlSources[sourceKey] === def.url;
            if (!forceDownload && urlUnchanged && fs.existsSync(targetFile) && fs.statSync(targetFile).size > 0) {
                try {
                    validateSvgSecurity(fs.readFileSync(targetFile, 'utf8'), def.url);
                } catch (err) {
                    failures.push(`distro:${distroId} (${err instanceof Error ? err.message : String(err)})`);
                    continue;
                }
                manifest.distros[distroId] = `/icons/distros/${distroId}.svg`;
                manifest.urlSources[sourceKey] = def.url;
                continue;
            }
            const fetched = await fetchUrlIcon(def.url);
            if (!fetched || fetched.ext !== 'svg') {
                failures.push(`distro:${distroId} (failed to fetch valid SVG from ${def.url})`);
                continue;
            }
            fs.writeFileSync(targetFile, fetched.data);
            manifest.distros[distroId] = `/icons/distros/${distroId}.svg`;
            manifest.urlSources[sourceKey] = def.url;
        }
    }

    // 2. Load all app records
    const appFiles = fs.readdirSync(APPS_DIR).filter((f) => f.endsWith('.json')).sort();
    const allApps: AppRecord[] = [];
    for (const file of appFiles) {
        const list = JSON.parse(fs.readFileSync(path.join(APPS_DIR, file), 'utf8')) as AppRecord[];
        allApps.push(...list);
    }

    const iconifyApps = allApps.filter((a) => a.icon.type === 'iconify');
    const urlApps = allApps.filter((a) => a.icon.type === 'url');

    for (const app of iconifyApps) {
        const def = app.icon as IconifyDef;
        const svg = renderIconifySvg(def);
        if (!svg) {
            failures.push(`app:${app.id} (${def.set}:${def.name} not found in @iconify-json/${def.set})`);
            continue;
        }
        removeOtherExtensions(APPS_ICONS_DIR, app.id, 'svg');
        fs.writeFileSync(path.join(APPS_ICONS_DIR, `${app.id}.svg`), svg, 'utf8');
        manifest.apps[app.id] = `/icons/apps/${app.id}.svg`;
    }

    // Download URL icons concurrently in batches of 8
    const BATCH = 8;
    for (let i = 0; i < urlApps.length; i += BATCH) {
        const chunk = urlApps.slice(i, i + BATCH);
        await Promise.all(
            chunk.map(async (app) => {
                const def = app.icon as UrlIconDef;
                const urlUnchanged = prevUrlSources[app.id] === def.url;
                if (!forceDownload && urlUnchanged) {
                    const existing = findExistingAppIcon(app.id);
                    if (existing) {
                        if (existing.endsWith('.svg')) {
                            const diskFile = path.join(APPS_ICONS_DIR, path.basename(existing));
                            try {
                                validateSvgSecurity(fs.readFileSync(diskFile, 'utf8'), def.url);
                            } catch (err) {
                                failures.push(`app:${app.id} (${err instanceof Error ? err.message : String(err)})`);
                                return;
                            }
                        }
                        manifest.apps[app.id] = existing;
                        manifest.urlSources[app.id] = def.url;
                        return;
                    }
                }
                const fetched = await fetchUrlIcon(def.url);
                if (!fetched) {
                    failures.push(`app:${app.id} (failed to fetch ${def.url})`);
                    return;
                }
                removeOtherExtensions(APPS_ICONS_DIR, app.id, fetched.ext);
                fs.writeFileSync(path.join(APPS_ICONS_DIR, `${app.id}.${fetched.ext}`), fetched.data);
                manifest.apps[app.id] = `/icons/apps/${app.id}.${fetched.ext}`;
                manifest.urlSources[app.id] = def.url;
            })
        );
    }

    if (failures.length > 0) {
        console.error(`\nFailed to resolve ${failures.length} icon(s); aborting before pruning cached icons or updating manifest:`);
        for (const f of failures) console.error(`  - ${f}`);
        process.exit(1);
    }

    // 3. Prune orphaned files
    const validAppFiles = new Set(Object.values(manifest.apps).map((p) => path.basename(p)));
    for (const file of fs.readdirSync(APPS_ICONS_DIR)) {
        if (!validAppFiles.has(file)) {
            fs.unlinkSync(path.join(APPS_ICONS_DIR, file));
        }
    }
    const validDistroFiles = new Set(Object.values(manifest.distros).map((p) => path.basename(p)));
    for (const file of fs.readdirSync(DISTROS_ICONS_DIR)) {
        if (!validDistroFiles.has(file)) {
            fs.unlinkSync(path.join(DISTROS_ICONS_DIR, file));
        }
    }

    // 4. Write deterministic manifest
    const sortedManifest = {
        distros: Object.fromEntries(Object.entries(manifest.distros).sort(([a], [b]) => a.localeCompare(b))),
        apps: Object.fromEntries(Object.entries(manifest.apps).sort(([a], [b]) => a.localeCompare(b))),
        urlSources: Object.fromEntries(Object.entries(manifest.urlSources).sort(([a], [b]) => a.localeCompare(b))),
    };
    fs.writeFileSync(MANIFEST_PATH, `${JSON.stringify(sortedManifest, null, 2)}\n`, 'utf8');

    console.log(
        `Synced ${Object.keys(sortedManifest.distros).length} distro icons and ${Object.keys(sortedManifest.apps).length}/${allApps.length} app icons.`
    );
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
