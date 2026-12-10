import {
    apps,
    distros,
    FLATPAK_APP_ID,
    isAppAvailable,
    supportsFlatpakFallback,
    type DistroId,
} from './data';

export const MAX_SHARE_NOTE_LENGTH = 80;

export function sanitizeShareNote(raw: unknown): string | undefined {
    if (typeof raw !== 'string') return undefined;
    const cleaned = raw
        .replace(/[\u0000-\u001F\u007F]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, MAX_SHARE_NOTE_LENGTH)
        .trim();
    return cleaned.length > 0 ? cleaned : undefined;
}

export interface TuxMateProfile {
    version: 1;
    distro: DistroId;
    apps: string[];
    note?: string;
    settings?: {
        aurHelper?: 'yay' | 'paru';
        hasAurHelperInstalled?: boolean;
        hasRpmFusionInstalled?: boolean;
        useFlatpakFallback?: boolean;
    };
}

const VALID_DISTROS = new Set<DistroId>(distros.map((d) => d.id));
const VALID_APP_IDS = new Set<string>(apps.map((a) => a.id));

function filterValidAppsForDistro(
    appIds: Iterable<string>,
    distro: DistroId,
    useFlatpakFallback = false
): string[] {
    const rawList = Array.from(appIds).filter((id): id is string => typeof id === 'string').map((s) => s.trim());
    const effectiveFallback =
        supportsFlatpakFallback(distro) && (useFlatpakFallback || rawList.includes(FLATPAK_APP_ID));

    const unique = new Set<string>();
    for (const id of rawList) {
        if (!VALID_APP_IDS.has(id)) continue;
        const app = apps.find((a) => a.id === id);
        if (app && isAppAvailable(app, distro, effectiveFallback)) {
            unique.add(id);
        }
    }
    return Array.from(unique).sort();
}

export function createProfile(input: {
    distro: DistroId;
    selectedApps: Iterable<string>;
    note?: string;
    aurHelper?: 'yay' | 'paru';
    hasAurHelperInstalled?: boolean;
    hasRpmFusionInstalled?: boolean;
    useFlatpakFallback?: boolean;
}): TuxMateProfile {
    const validApps = filterValidAppsForDistro(
        input.selectedApps,
        input.distro,
        Boolean(input.useFlatpakFallback)
    );
    const note = sanitizeShareNote(input.note);
    const settings: NonNullable<TuxMateProfile['settings']> = {};

    if (input.aurHelper === 'yay' || input.aurHelper === 'paru') {
        settings.aurHelper = input.aurHelper;
    }
    if (typeof input.hasAurHelperInstalled === 'boolean') {
        settings.hasAurHelperInstalled = input.hasAurHelperInstalled;
    }
    if (typeof input.hasRpmFusionInstalled === 'boolean') {
        settings.hasRpmFusionInstalled = input.hasRpmFusionInstalled;
    }
    if (supportsFlatpakFallback(input.distro) && (input.useFlatpakFallback || validApps.includes(FLATPAK_APP_ID))) {
        settings.useFlatpakFallback = true;
    }

    return {
        version: 1,
        distro: input.distro,
        apps: validApps,
        ...(note ? { note } : {}),
        ...(Object.keys(settings).length > 0 ? { settings } : {}),
    };
}

export function serializeProfile(profile: TuxMateProfile): string {
    return `${JSON.stringify(profile, null, 2)}\n`;
}

export function parseProfileJson(raw: string): TuxMateProfile {
    let parsed: unknown;
    try {
        parsed = JSON.parse(raw);
    } catch {
        throw new Error('Invalid JSON file.');
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Profile must be a JSON object.');
    }

    const record = parsed as Record<string, unknown>;
    const rawDistro = typeof record.distro === 'string' ? (record.distro.trim().toLowerCase() as DistroId) : null;
    if (!rawDistro || !VALID_DISTROS.has(rawDistro)) {
        throw new Error('Profile contains an unsupported or missing "distro" field.');
    }

    if (!Array.isArray(record.apps)) {
        throw new Error('Profile must include an "apps" array.');
    }

    const rawSettings =
        record.settings && typeof record.settings === 'object' && !Array.isArray(record.settings)
            ? (record.settings as Record<string, unknown>)
            : {};

    const useFlatpakFallback =
        typeof rawSettings.useFlatpakFallback === 'boolean' ? rawSettings.useFlatpakFallback : undefined;

    const validApps = filterValidAppsForDistro(record.apps as string[], rawDistro, Boolean(useFlatpakFallback));

    return createProfile({
        distro: rawDistro,
        selectedApps: validApps,
        note: sanitizeShareNote(record.note),
        aurHelper:
            rawSettings.aurHelper === 'paru'
                ? 'paru'
                : rawSettings.aurHelper === 'yay'
                  ? 'yay'
                  : undefined,
        hasAurHelperInstalled:
            typeof rawSettings.hasAurHelperInstalled === 'boolean'
                ? rawSettings.hasAurHelperInstalled
                : undefined,
        hasRpmFusionInstalled:
            typeof rawSettings.hasRpmFusionInstalled === 'boolean'
                ? rawSettings.hasRpmFusionInstalled
                : undefined,
        useFlatpakFallback,
    });
}

export function encodeShareSearchParams(profile: TuxMateProfile): string {
    const params = new URLSearchParams();
    params.set('distro', profile.distro);
    if (profile.apps.length > 0) {
        params.set('apps', profile.apps.join(','));
    }
    if (profile.distro === 'arch') {
        if (profile.settings?.aurHelper === 'paru') {
            params.set('helper', 'paru');
        }
        if (profile.settings?.hasAurHelperInstalled) {
            params.set('aurReady', '1');
        }
    }
    if (profile.distro === 'fedora' && profile.settings?.hasRpmFusionInstalled) {
        params.set('rpmfReady', '1');
    }
    if (supportsFlatpakFallback(profile.distro) && profile.settings?.useFlatpakFallback) {
        params.set('flatpak', '1');
    }
    const note = sanitizeShareNote(profile.note);
    if (note) {
        params.set('note', note);
    }

    return `?${params.toString().replace(/%2C/gi, ',')}`;
}

export function parseShareSearchParams(search: string): TuxMateProfile | null {
    const clean = search.startsWith('?') ? search.slice(1) : search;
    if (!clean) return null;

    const params = new URLSearchParams(clean);
    const distroParam = params.get('distro') ?? params.get('d');
    const appsParam = params.get('apps') ?? params.get('a');

    if (distroParam === null && appsParam === null) return null;

    const normalizedDistro = distroParam !== null ? distroParam.trim().toLowerCase() : null;
    if (normalizedDistro !== null && !VALID_DISTROS.has(normalizedDistro as DistroId)) {
        return null;
    }

    const distro: DistroId = (normalizedDistro as DistroId | null) ?? 'ubuntu';
    const rawIds = appsParam ? appsParam.split(',').map((s) => s.trim()).filter(Boolean) : [];
    const helperParam = params.get('helper');
    const useFlatpakFallback = params.get('flatpak') === '1' ? true : undefined;
    const note = sanitizeShareNote(params.get('note') ?? params.get('title') ?? params.get('n'));

    const profile = createProfile({
        distro,
        selectedApps: rawIds,
        note,
        aurHelper: helperParam === 'paru' ? 'paru' : helperParam === 'yay' ? 'yay' : undefined,
        hasAurHelperInstalled: params.get('aurReady') === '1' ? true : undefined,
        hasRpmFusionInstalled: params.get('rpmfReady') === '1' ? true : undefined,
        useFlatpakFallback,
    });

    // Reject unrelated ?a=... query params that do not resolve to any real app
    if (normalizedDistro === null && profile.apps.length === 0) {
        return null;
    }

    return profile;
}
