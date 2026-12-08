'use client';

import { useState, useMemo, useCallback, useEffect } from 'react';
import {
    distros,
    apps,
    FLATPAK_APP_ID,
    supportsFlatpakFallback,
    isFlatpakFallbackApp,
    type DistroId,
    isAppAvailable as globalIsAppAvailable,
} from '@/lib/data';
import { isAurPackage } from '@/lib/aur';
import { isUnfreePackage } from '@/lib/nixUnfree';
import { isRpmFusionPackage } from '@/lib/rpmFusion';
import { generateCommandline } from '@/lib/generateInstallScript';
import {
    createProfile,
    serializeProfile,
    encodeShareSearchParams,
    parseShareSearchParams,
    type TuxMateProfile,
} from '@/lib/profiles';

export { isAurPackage, AUR_PATTERNS, KNOWN_AUR_PACKAGES } from '@/lib/aur';

export interface UseLinuxInitReturn {
    selectedDistro: DistroId;
    selectedApps: Set<string>;
    setSelectedDistro: (distroId: DistroId) => void;
    toggleApp: (appId: string) => void;
    selectAll: () => void;
    clearAll: () => void;
    isAppAvailable: (appId: string) => boolean;
    isFlatpakFallback: (appId: string) => boolean;
    getPackageName: (appId: string) => string | null;
    generatedCommand: string;
    selectedCount: number;
    availableCount: number;
    flatpakFallbackUnlockCount: number;
    useFlatpakFallback: boolean;
    setUseFlatpakFallback: (value: boolean) => void;
    enableFlatpakFallbackAndSelect: (appId: string) => void;
    hasFlatpakFallbackPackages: boolean;
    flatpakFallbackAppNames: string[];
    hasYayInstalled: boolean;
    setHasYayInstalled: (value: boolean) => void;
    selectedHelper: 'yay' | 'paru';
    setSelectedHelper: (helper: 'yay' | 'paru') => void;
    hasAurPackages: boolean;
    aurPackageNames: string[];
    aurAppNames: string[];
    hasUnfreePackages: boolean;
    unfreeAppNames: string[];
    hasRpmFusionPackages: boolean;
    rpmFusionAppNames: string[];
    hasRpmFusionInstalled: boolean;
    setHasRpmFusionInstalled: (value: boolean) => void;
    applyProfile: (profile: TuxMateProfile) => number;
    buildShareUrl: () => string;
    exportProfileJson: () => string;
    sharedRestoredCount: number | null;
    isHydrated: boolean;
}

const STORAGE_KEY_DISTRO = 'tuxmate_distro';
const STORAGE_KEY_APPS = 'tuxmate_apps';
const STORAGE_KEY_YAY = 'tuxmate_aur_helper_installed';
const STORAGE_KEY_HELPER = 'tuxmate_selected_helper';
const STORAGE_KEY_RPMFUSION = 'tuxmate_rpmfusion_installed';
const STORAGE_KEY_FLATPAK_FALLBACK = 'tuxmate_flatpak_fallback';

const LEGACY_KEYS = {
    distro: 'linuxinit_distro',
    apps: 'linuxinit_apps',
    yay: 'linuxinit_yay_installed',
    helper: 'linuxinit_selected_helper',
};

export function useLinuxInit(): UseLinuxInitReturn {
    const [selectedDistro, setSelectedDistroState] = useState<DistroId>('ubuntu');
    const [selectedApps, setSelectedApps] = useState<Set<string>>(new Set());
    const [hasYayInstalled, setHasYayInstalled] = useState(false);
    const [selectedHelper, setSelectedHelper] = useState<'yay' | 'paru'>('yay');
    const [hasRpmFusionInstalled, setHasRpmFusionInstalled] = useState(false);
    const [useFlatpakFallbackState, setUseFlatpakFallbackState] = useState(false);
    const [sharedRestoredCount, setSharedRestoredCount] = useState<number | null>(null);
    const [hydrated, setHydrated] = useState(false);

    useEffect(() => {
        try {
            const urlProfile =
                typeof window !== 'undefined' ? parseShareSearchParams(window.location.search) : null;

            if (urlProfile) {
                const urlFallback =
                    Boolean(urlProfile.settings?.useFlatpakFallback) ||
                    (supportsFlatpakFallback(urlProfile.distro) && urlProfile.apps.includes(FLATPAK_APP_ID));
                // eslint-disable-next-line react-hooks/set-state-in-effect
                setSelectedDistroState(urlProfile.distro);
                setUseFlatpakFallbackState(urlFallback);
                setSelectedApps(new Set(urlProfile.apps));
                if (urlProfile.settings?.aurHelper) {
                    setSelectedHelper(urlProfile.settings.aurHelper);
                }
                if (typeof urlProfile.settings?.hasAurHelperInstalled === 'boolean') {
                    setHasYayInstalled(urlProfile.settings.hasAurHelperInstalled);
                }
                if (typeof urlProfile.settings?.hasRpmFusionInstalled === 'boolean') {
                    setHasRpmFusionInstalled(urlProfile.settings.hasRpmFusionInstalled);
                }
                setSharedRestoredCount(urlProfile.apps.length);
                window.history.replaceState({}, '', window.location.pathname);
                setHydrated(true);
                return;
            }

            const savedDistro = (localStorage.getItem(STORAGE_KEY_DISTRO) ?? localStorage.getItem(LEGACY_KEYS.distro)) as DistroId | null;
            const savedApps = localStorage.getItem(STORAGE_KEY_APPS) ?? localStorage.getItem(LEGACY_KEYS.apps);
            const savedYay = localStorage.getItem(STORAGE_KEY_YAY) ?? localStorage.getItem(LEGACY_KEYS.yay);
            const savedHelper = (localStorage.getItem(STORAGE_KEY_HELPER) ?? localStorage.getItem(LEGACY_KEYS.helper)) as 'yay' | 'paru' | null;
            const savedRpmFusion = localStorage.getItem(STORAGE_KEY_RPMFUSION);
            const savedFlatpakFallback = localStorage.getItem(STORAGE_KEY_FLATPAK_FALLBACK);

            const resolvedDistro = savedDistro && distros.some(d => d.id === savedDistro) ? savedDistro : 'ubuntu';
            if (savedDistro && distros.some(d => d.id === savedDistro)) {
                setSelectedDistroState(resolvedDistro);
            }

            const restoredFallback = savedFlatpakFallback === 'true';
            if (restoredFallback) setUseFlatpakFallbackState(true);

            if (savedApps) {
                const appIds = JSON.parse(savedApps) as string[];
                const effectiveFallback =
                    supportsFlatpakFallback(resolvedDistro) && (restoredFallback || appIds.includes(FLATPAK_APP_ID));
                if (effectiveFallback && !restoredFallback) {
                    setUseFlatpakFallbackState(true);
                }
                const validApps = appIds.filter(id => {
                    const app = apps.find(a => a.id === id);
                    return !!app && globalIsAppAvailable(app, resolvedDistro, effectiveFallback);
                });
                setSelectedApps(new Set(validApps));
            }

            if (savedYay === 'true') setHasYayInstalled(true);
            if (savedHelper === 'paru') setSelectedHelper('paru');
            if (savedRpmFusion === 'true') setHasRpmFusionInstalled(true);
        } catch {
            // Ignore storage access errors in restricted contexts
        }
        setHydrated(true);
    }, []);

    useEffect(() => {
        if (!hydrated) return;
        try {
            localStorage.setItem(STORAGE_KEY_DISTRO, selectedDistro);
            localStorage.setItem(STORAGE_KEY_APPS, JSON.stringify([...selectedApps]));
            localStorage.setItem(STORAGE_KEY_YAY, hasYayInstalled.toString());
            localStorage.setItem(STORAGE_KEY_HELPER, selectedHelper);
            localStorage.setItem(STORAGE_KEY_RPMFUSION, hasRpmFusionInstalled.toString());
            localStorage.setItem(STORAGE_KEY_FLATPAK_FALLBACK, useFlatpakFallbackState.toString());
        } catch {
            // Ignore storage quota/access errors
        }
    }, [
        selectedDistro,
        selectedApps,
        hasYayInstalled,
        selectedHelper,
        hasRpmFusionInstalled,
        useFlatpakFallbackState,
        hydrated,
    ]);

    const useFlatpakFallback = supportsFlatpakFallback(selectedDistro) && useFlatpakFallbackState;

    const setUseFlatpakFallback = useCallback((enabled: boolean) => {
        setUseFlatpakFallbackState(enabled);
        if (!enabled) {
            setSelectedApps(prev => {
                const next = new Set<string>();
                prev.forEach(appId => {
                    const app = apps.find(a => a.id === appId);
                    if (app && globalIsAppAvailable(app, selectedDistro, false)) {
                        next.add(appId);
                    }
                });
                return next;
            });
        }
    }, [selectedDistro]);

    const aurPackageInfo = useMemo(() => {
        if (selectedDistro !== 'arch') {
            return { hasAur: false, packages: [] as string[], appNames: [] as string[] };
        }

        const aurPkgs: string[] = [];
        const aurAppNames: string[] = [];
        selectedApps.forEach(appId => {
            const app = apps.find(a => a.id === appId);
            const pkg = app?.targets.arch;
            if (app && pkg && isAurPackage(pkg)) {
                aurPkgs.push(pkg);
                aurAppNames.push(app.name);
            }
        });

        return { hasAur: aurPkgs.length > 0, packages: aurPkgs, appNames: aurAppNames };
    }, [selectedDistro, selectedApps]);

    const unfreePackageInfo = useMemo(() => {
        if (selectedDistro !== 'nix') {
            return { hasUnfree: false, appNames: [] as string[] };
        }

        const unfreeAppNames: string[] = [];
        selectedApps.forEach(appId => {
            const app = apps.find(a => a.id === appId);
            const pkg = app?.targets.nix;
            if (app && pkg && isUnfreePackage(pkg)) {
                unfreeAppNames.push(app.name);
            }
        });

        return { hasUnfree: unfreeAppNames.length > 0, appNames: unfreeAppNames };
    }, [selectedDistro, selectedApps]);

    const rpmFusionInfo = useMemo(() => {
        if (selectedDistro !== 'fedora') {
            return { hasRpmFusion: false, appNames: [] as string[] };
        }

        const rpmFusionAppNames: string[] = [];
        selectedApps.forEach(appId => {
            const app = apps.find(a => a.id === appId);
            const pkg = app?.targets.fedora;
            if (app && pkg && isRpmFusionPackage(pkg)) {
                rpmFusionAppNames.push(app.name);
            }
        });

        return { hasRpmFusion: rpmFusionAppNames.length > 0, appNames: rpmFusionAppNames };
    }, [selectedDistro, selectedApps]);

    const flatpakFallbackInfo = useMemo(() => {
        if (!useFlatpakFallback) {
            return { hasFallback: false, appNames: [] as string[] };
        }

        const names: string[] = [];
        selectedApps.forEach(appId => {
            const app = apps.find(a => a.id === appId);
            if (app && isFlatpakFallbackApp(app, selectedDistro, true)) {
                names.push(app.name);
            }
        });

        return { hasFallback: names.length > 0, appNames: names };
    }, [selectedDistro, selectedApps, useFlatpakFallback]);

    const isAppAvailable = useCallback((appId: string): boolean => {
        const app = apps.find(a => a.id === appId);
        return !!app && globalIsAppAvailable(app, selectedDistro, useFlatpakFallback);
    }, [selectedDistro, useFlatpakFallback]);

    const isFlatpakFallback = useCallback((appId: string): boolean => {
        const app = apps.find(a => a.id === appId);
        return !!app && isFlatpakFallbackApp(app, selectedDistro, useFlatpakFallback);
    }, [selectedDistro, useFlatpakFallback]);

    const getPackageName = useCallback((appId: string): string | null => {
        const app = apps.find(a => a.id === appId);
        if (!app) return null;
        if (app.targets[selectedDistro]) return app.targets[selectedDistro] ?? null;
        if (isFlatpakFallbackApp(app, selectedDistro, useFlatpakFallback)) {
            return app.targets.flatpak ?? null;
        }
        return null;
    }, [selectedDistro, useFlatpakFallback]);

    const setSelectedDistro = useCallback((distroId: DistroId) => {
        const nextFallback = supportsFlatpakFallback(distroId) && useFlatpakFallbackState;
        setSelectedDistroState(distroId);
        setSelectedApps(prevSelected => {
            const next = new Set<string>();
            prevSelected.forEach(appId => {
                const app = apps.find(a => a.id === appId);
                if (app && globalIsAppAvailable(app, distroId, nextFallback)) {
                    next.add(appId);
                }
            });
            return next;
        });
    }, [useFlatpakFallbackState]);

    const toggleApp = useCallback((appId: string) => {
        const app = apps.find(a => a.id === appId);
        if (!app || !globalIsAppAvailable(app, selectedDistro, useFlatpakFallback)) return;

        if (appId === FLATPAK_APP_ID && supportsFlatpakFallback(selectedDistro)) {
            const willSelectFlatpak = !selectedApps.has(FLATPAK_APP_ID);
            if (willSelectFlatpak) {
                setUseFlatpakFallbackState(true);
                setSelectedApps(prev => {
                    const next = new Set(prev);
                    next.add(FLATPAK_APP_ID);
                    return next;
                });
            } else {
                setUseFlatpakFallbackState(false);
                setSelectedApps(prev => {
                    const next = new Set<string>();
                    prev.forEach(id => {
                        if (id === FLATPAK_APP_ID) return;
                        const candidate = apps.find(a => a.id === id);
                        if (candidate && globalIsAppAvailable(candidate, selectedDistro, false)) {
                            next.add(id);
                        }
                    });
                    return next;
                });
            }
            return;
        }

        setSelectedApps(prev => {
            const next = new Set(prev);
            if (next.has(appId)) next.delete(appId);
            else next.add(appId);
            return next;
        });
    }, [selectedDistro, useFlatpakFallback, selectedApps]);

    const enableFlatpakFallbackAndSelect = useCallback((appId: string) => {
        const app = apps.find(a => a.id === appId);
        if (!app || !supportsFlatpakFallback(selectedDistro)) return;
        setUseFlatpakFallbackState(true);
        if (globalIsAppAvailable(app, selectedDistro, true)) {
            setSelectedApps(prev => {
                const next = new Set(prev);
                next.add(appId);
                return next;
            });
        }
    }, [selectedDistro]);

    const selectAll = useCallback(() => {
        const allAvailable = apps
            .filter(app => globalIsAppAvailable(app, selectedDistro, useFlatpakFallback))
            .map(app => app.id);
        setSelectedApps(new Set(allAvailable));
    }, [selectedDistro, useFlatpakFallback]);

    const clearAll = useCallback(() => {
        setSelectedApps(new Set());
    }, []);

    const applyProfile = useCallback((profile: TuxMateProfile): number => {
        const nextFallback =
            Boolean(profile.settings?.useFlatpakFallback) ||
            (supportsFlatpakFallback(profile.distro) && profile.apps.includes(FLATPAK_APP_ID));
        setSelectedDistroState(profile.distro);
        setUseFlatpakFallbackState(nextFallback);
        setSelectedApps(new Set(profile.apps));
        if (profile.settings?.aurHelper) {
            setSelectedHelper(profile.settings.aurHelper);
        }
        if (typeof profile.settings?.hasAurHelperInstalled === 'boolean') {
            setHasYayInstalled(profile.settings.hasAurHelperInstalled);
        }
        if (typeof profile.settings?.hasRpmFusionInstalled === 'boolean') {
            setHasRpmFusionInstalled(profile.settings.hasRpmFusionInstalled);
        }
        return profile.apps.length;
    }, []);

    const buildShareUrl = useCallback((): string => {
        const profile = createProfile({
            distro: selectedDistro,
            selectedApps,
            aurHelper: selectedHelper,
            hasAurHelperInstalled: hasYayInstalled,
            hasRpmFusionInstalled,
            useFlatpakFallback,
        });
        const query = encodeShareSearchParams(profile);
        if (typeof window === 'undefined') return query;
        return `${window.location.origin}${window.location.pathname}${query}`;
    }, [selectedDistro, selectedApps, selectedHelper, hasYayInstalled, hasRpmFusionInstalled, useFlatpakFallback]);

    const exportProfileJson = useCallback((): string => {
        const profile = createProfile({
            distro: selectedDistro,
            selectedApps,
            aurHelper: selectedHelper,
            hasAurHelperInstalled: hasYayInstalled,
            hasRpmFusionInstalled,
            useFlatpakFallback,
        });
        return serializeProfile(profile);
    }, [selectedDistro, selectedApps, selectedHelper, hasYayInstalled, hasRpmFusionInstalled, useFlatpakFallback]);

    const availableCount = useMemo(() => {
        return apps.filter(app => globalIsAppAvailable(app, selectedDistro, useFlatpakFallback)).length;
    }, [selectedDistro, useFlatpakFallback]);

    const flatpakFallbackUnlockCount = useMemo(() => {
        if (!supportsFlatpakFallback(selectedDistro)) return 0;
        return apps.filter(app => isFlatpakFallbackApp(app, selectedDistro, true)).length;
    }, [selectedDistro]);

    const generatedCommand = useMemo(() => {
        return generateCommandline({
            distroId: selectedDistro,
            selectedAppIds: selectedApps,
            helper: selectedHelper,
            hasAurHelperInstalled: hasYayInstalled,
            hasRpmFusionInstalled,
            useFlatpakFallback,
        });
    }, [selectedDistro, selectedApps, selectedHelper, hasYayInstalled, hasRpmFusionInstalled, useFlatpakFallback]);

    return {
        selectedDistro,
        selectedApps,
        setSelectedDistro,
        toggleApp,
        selectAll,
        clearAll,
        isAppAvailable,
        isFlatpakFallback,
        getPackageName,
        generatedCommand,
        selectedCount: selectedApps.size,
        availableCount,
        flatpakFallbackUnlockCount,
        useFlatpakFallback,
        setUseFlatpakFallback,
        enableFlatpakFallbackAndSelect,
        hasFlatpakFallbackPackages: flatpakFallbackInfo.hasFallback,
        flatpakFallbackAppNames: flatpakFallbackInfo.appNames,
        hasYayInstalled,
        setHasYayInstalled,
        selectedHelper,
        setSelectedHelper,
        hasAurPackages: aurPackageInfo.hasAur,
        aurPackageNames: aurPackageInfo.packages,
        aurAppNames: aurPackageInfo.appNames,
        hasUnfreePackages: unfreePackageInfo.hasUnfree,
        unfreeAppNames: unfreePackageInfo.appNames,
        hasRpmFusionPackages: rpmFusionInfo.hasRpmFusion,
        rpmFusionAppNames: rpmFusionInfo.appNames,
        hasRpmFusionInstalled,
        setHasRpmFusionInstalled,
        applyProfile,
        buildShareUrl,
        exportProfileJson,
        sharedRestoredCount,
        isHydrated: hydrated,
    };
}
