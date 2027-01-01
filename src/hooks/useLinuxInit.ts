'use client';

import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { useIsomorphicLayoutEffect } from './useIsomorphicLayoutEffect';
import {
    distros,
    apps,
    FLATPAK_APP_ID,
    getUniversalTarget,
    supportsFlatpakFallback,
    isFlatpakFallbackApp,
    type DistroId,
    isAppAvailable as globalIsAppAvailable,
} from '@/lib/data';
import { isAurPackage } from '@/lib/aur';
import { isUnfreePackage } from '@/lib/nixUnfree';
import { isRpmFusionPackage } from '@/lib/rpmFusion';
import { generateCommandline } from '@/lib/generateInstallScript';
import type { NixOutputMode } from '@/lib/scripts';
import {
    createProfile,
    serializeProfile,
    encodeShareSearchParams,
    parseShareSearchParams,
    type TuxMateProfile,
} from '@/lib/profiles';

export interface SharedSetupInfo {
    distro: DistroId;
    appIds: string[];
    note?: string;
    useFlatpakFallback: boolean;
}

export interface UseLinuxInitReturn {
    selectedDistro: DistroId;
    selectedApps: Set<string>;
    setSelectedDistro: (distroId: DistroId) => void;
    toggleApp: (appId: string) => void;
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
    aurAppNames: string[];
    hasUnfreePackages: boolean;
    unfreeAppNames: string[];
    nixMode: NixOutputMode;
    setNixMode: (mode: NixOutputMode) => void;
    hasRpmFusionPackages: boolean;
    rpmFusionAppNames: string[];
    hasRpmFusionInstalled: boolean;
    setHasRpmFusionInstalled: (value: boolean) => void;
    applyProfile: (profile: TuxMateProfile) => number;
    buildShareUrl: (note?: string) => string;
    exportProfileJson: () => string;
    sharedSetup: SharedSetupInfo | null;
    dismissSharedSetup: () => void;
    isHydrated: boolean;
}

const STORAGE_KEY_DISTRO = 'tuxmate_distro';
const STORAGE_KEY_APPS = 'tuxmate_apps';
const STORAGE_KEY_YAY = 'tuxmate_aur_helper_installed';
const STORAGE_KEY_HELPER = 'tuxmate_selected_helper';
const STORAGE_KEY_RPMFUSION = 'tuxmate_rpmfusion_installed';
const STORAGE_KEY_FLATPAK_FALLBACK = 'tuxmate_flatpak_fallback';
const STORAGE_KEY_NIX_MODE = 'tuxmate_nix_mode';

function isNixOutputMode(value: string | null): value is NixOutputMode {
    return value === 'nixos' || value === 'home-manager' || value === 'shell';
}

const LEGACY_KEYS = {
    distro: 'linuxinit_distro',
    apps: 'linuxinit_apps',
    yay: 'linuxinit_yay_installed',
    helper: 'linuxinit_selected_helper',
};

const SHARE_PARAM_KEYS = ['distro', 'd', 'apps', 'a', 'helper', 'aurReady', 'rpmfReady', 'flatpak', 'nix', 'nixMode', 'note', 'title', 'n'];

export function useLinuxInit(): UseLinuxInitReturn {
    const [selectedDistro, setSelectedDistroState] = useState<DistroId>('ubuntu');
    const [selectedApps, setSelectedApps] = useState<Set<string>>(new Set());
    const [hasYayInstalled, setHasYayInstalled] = useState(false);
    const [selectedHelper, setSelectedHelper] = useState<'yay' | 'paru'>('yay');
    const [hasRpmFusionInstalled, setHasRpmFusionInstalled] = useState(false);
    const [useFlatpakFallbackState, setUseFlatpakFallbackState] = useState(false);
    const [nixMode, setNixMode] = useState<NixOutputMode>('nixos');
    const [sharedSetup, setSharedSetup] = useState<SharedSetupInfo | null>(null);
    const [hydrated, setHydrated] = useState(false);
    const restoredFromUrlRef = useRef(false);
    const selectedAppsRef = useRef<Set<string>>(selectedApps);

    useEffect(() => {
        selectedAppsRef.current = selectedApps;
    }, [selectedApps]);

    useIsomorphicLayoutEffect(() => {
        try {
            const savedYay = localStorage.getItem(STORAGE_KEY_YAY) ?? localStorage.getItem(LEGACY_KEYS.yay);
            const savedHelper = (localStorage.getItem(STORAGE_KEY_HELPER) ?? localStorage.getItem(LEGACY_KEYS.helper)) as 'yay' | 'paru' | null;
            const savedRpmFusion = localStorage.getItem(STORAGE_KEY_RPMFUSION);
            const savedNixMode = localStorage.getItem(STORAGE_KEY_NIX_MODE);

            const urlProfile =
                typeof window !== 'undefined' ? parseShareSearchParams(window.location.search) : null;

            if (urlProfile) {
                const urlFallback =
                    Boolean(urlProfile.settings?.useFlatpakFallback) ||
                    (supportsFlatpakFallback(urlProfile.distro) && urlProfile.apps.includes(FLATPAK_APP_ID));
                setSelectedDistroState(urlProfile.distro);
                setUseFlatpakFallbackState(urlFallback);
                setSelectedApps(new Set(urlProfile.apps));
                setSelectedHelper(
                    urlProfile.distro === 'arch'
                        ? (urlProfile.settings?.aurHelper ?? 'yay')
                        : (savedHelper === 'paru' ? 'paru' : 'yay')
                );
                setHasYayInstalled(
                    urlProfile.distro === 'arch'
                        ? (urlProfile.settings?.hasAurHelperInstalled ?? false)
                        : savedYay === 'true'
                );
                setHasRpmFusionInstalled(
                    urlProfile.distro === 'fedora'
                        ? (urlProfile.settings?.hasRpmFusionInstalled ?? false)
                        : savedRpmFusion === 'true'
                );
                if (urlProfile.distro === 'nix') {
                    setNixMode(urlProfile.settings?.nixMode ?? 'nixos');
                } else if (isNixOutputMode(savedNixMode)) {
                    setNixMode(savedNixMode);
                }
                if (urlProfile.apps.length > 0) {
                    setSharedSetup({
                        distro: urlProfile.distro,
                        appIds: urlProfile.apps,
                        note: urlProfile.note,
                        useFlatpakFallback: urlFallback,
                    });
                }
                restoredFromUrlRef.current = true;
                setHydrated(true);
                return;
            }

            const savedDistro = (localStorage.getItem(STORAGE_KEY_DISTRO) ?? localStorage.getItem(LEGACY_KEYS.distro)) as DistroId | null;
            const savedApps = localStorage.getItem(STORAGE_KEY_APPS) ?? localStorage.getItem(LEGACY_KEYS.apps);
            const savedFlatpakFallback = localStorage.getItem(STORAGE_KEY_FLATPAK_FALLBACK);

            const resolvedDistro = savedDistro && distros.some(d => d.id === savedDistro) ? savedDistro : 'ubuntu';
            if (savedDistro && distros.some(d => d.id === savedDistro)) {
                setSelectedDistroState(resolvedDistro);
            }

            const restoredFallback = savedFlatpakFallback === 'true';
            if (restoredFallback) setUseFlatpakFallbackState(true);

            if (savedApps) {
                try {
                    const parsedApps: unknown = JSON.parse(savedApps);
                    if (Array.isArray(parsedApps)) {
                        const appIds = parsedApps.filter((id): id is string => typeof id === 'string');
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
                } catch {
                    // Ignore malformed saved apps JSON without skipping other stored preferences
                }
            }

            if (savedYay === 'true') setHasYayInstalled(true);
            if (savedHelper === 'paru') setSelectedHelper('paru');
            if (savedRpmFusion === 'true') setHasRpmFusionInstalled(true);
            if (isNixOutputMode(savedNixMode)) setNixMode(savedNixMode);
        } catch {
            // Ignore storage access errors in restricted contexts
        }
        setHydrated(true);
    }, []);

    // Defer history cleanup until after hydration so React Strict Mode double-mount stays idempotent
    useEffect(() => {
        if (!hydrated || !restoredFromUrlRef.current || typeof window === 'undefined') return;
        restoredFromUrlRef.current = false;
        try {
            const url = new URL(window.location.href);
            let changed = false;
            for (const key of SHARE_PARAM_KEYS) {
                if (url.searchParams.has(key)) {
                    url.searchParams.delete(key);
                    changed = true;
                }
            }
            if (changed) {
                const nextUrl = `${url.pathname}${url.search}${url.hash}`;
                window.history.replaceState(window.history.state, '', nextUrl);
            }
        } catch {
            // Ignore history API restrictions
        }
    }, [hydrated]);

    useEffect(() => {
        if (!hydrated || sharedSetup) return;
        try {
            localStorage.setItem(STORAGE_KEY_DISTRO, selectedDistro);
            localStorage.setItem(STORAGE_KEY_APPS, JSON.stringify([...selectedApps]));
            localStorage.setItem(STORAGE_KEY_YAY, hasYayInstalled.toString());
            localStorage.setItem(STORAGE_KEY_HELPER, selectedHelper);
            localStorage.setItem(STORAGE_KEY_RPMFUSION, hasRpmFusionInstalled.toString());
            localStorage.setItem(STORAGE_KEY_FLATPAK_FALLBACK, useFlatpakFallbackState.toString());
            localStorage.setItem(STORAGE_KEY_NIX_MODE, nixMode);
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
        nixMode,
        hydrated,
        sharedSetup,
    ]);

    const useFlatpakFallback = supportsFlatpakFallback(selectedDistro) && useFlatpakFallbackState;

    const setUseFlatpakFallback = useCallback((enabled: boolean) => {
        setUseFlatpakFallbackState(enabled);
        if (!enabled) {
            setSelectedApps(prev => {
                const next = new Set<string>();
                prev.forEach(appId => {
                    // Keep flatpaksupport in sync so turning off Flatpak fallback does not re-enable it on reload.
                    if (appId === FLATPAK_APP_ID && supportsFlatpakFallback(selectedDistro)) return;
                    const app = apps.find(a => a.id === appId);
                    if (app && globalIsAppAvailable(app, selectedDistro, false)) {
                        next.add(appId);
                    }
                });
                selectedAppsRef.current = next;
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
        const universalTarget = getUniversalTarget(app, selectedDistro);
        if (universalTarget === 'npm' && app.targets.npm) {
            return `npm i -g ${app.targets.npm}`;
        }
        if (universalTarget === 'script' && app.targets.script) {
            return app.targets.script;
        }
        if (isFlatpakFallbackApp(app, selectedDistro, useFlatpakFallback)) {
            return app.targets.flatpak ?? null;
        }
        return null;
    }, [selectedDistro, useFlatpakFallback]);

    const setSelectedDistro = useCallback((distroId: DistroId) => {
        const hasFlatpakApp = selectedAppsRef.current.has(FLATPAK_APP_ID);
        const nextFallback = supportsFlatpakFallback(distroId) && (useFlatpakFallbackState || hasFlatpakApp);
        if (nextFallback && !useFlatpakFallbackState) {
            setUseFlatpakFallbackState(true);
        }
        setSelectedDistroState(distroId);
        setSelectedApps(prevSelected => {
            const next = new Set<string>();
            prevSelected.forEach(appId => {
                const app = apps.find(a => a.id === appId);
                if (app && globalIsAppAvailable(app, distroId, nextFallback)) {
                    next.add(appId);
                }
            });
            selectedAppsRef.current = next;
            return next;
        });
    }, [useFlatpakFallbackState]);

    const toggleApp = useCallback((appId: string) => {
        const app = apps.find(a => a.id === appId);
        if (!app || !globalIsAppAvailable(app, selectedDistro, useFlatpakFallback)) return;

        if (appId === FLATPAK_APP_ID && supportsFlatpakFallback(selectedDistro)) {
            const willSelectFlatpak = !selectedAppsRef.current.has(FLATPAK_APP_ID);
            if (willSelectFlatpak) {
                setUseFlatpakFallbackState(true);
                setSelectedApps(prev => {
                    const next = new Set(prev);
                    next.add(FLATPAK_APP_ID);
                    selectedAppsRef.current = next;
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
                    selectedAppsRef.current = next;
                    return next;
                });
            }
            return;
        }

        setSelectedApps(prev => {
            const next = new Set(prev);
            if (next.has(appId)) next.delete(appId);
            else next.add(appId);
            selectedAppsRef.current = next;
            return next;
        });
    }, [selectedDistro, useFlatpakFallback]);

    const enableFlatpakFallbackAndSelect = useCallback((appId: string) => {
        const app = apps.find(a => a.id === appId);
        if (!app || !supportsFlatpakFallback(selectedDistro)) return;
        if (!globalIsAppAvailable(app, selectedDistro, true)) return;
        setUseFlatpakFallbackState(true);
        setSelectedApps(prev => {
            const next = new Set(prev);
            next.add(appId);
            selectedAppsRef.current = next;
            return next;
        });
    }, [selectedDistro]);

    const clearAll = useCallback(() => {
        selectedAppsRef.current = new Set();
        setSelectedApps(new Set());
    }, []);

    const applyProfile = useCallback((profile: TuxMateProfile): number => {
        const nextFallback =
            supportsFlatpakFallback(profile.distro) &&
            (Boolean(profile.settings?.useFlatpakFallback) || profile.apps.includes(FLATPAK_APP_ID));
        const uniqueValid = new Set(
            profile.apps.filter(id => {
                const app = apps.find(a => a.id === id);
                return !!app && globalIsAppAvailable(app, profile.distro, nextFallback);
            })
        );
        setSelectedDistroState(profile.distro);
        setUseFlatpakFallbackState(nextFallback);
        setSelectedApps(uniqueValid);
        selectedAppsRef.current = uniqueValid;
        setSelectedHelper(profile.distro === 'arch' ? (profile.settings?.aurHelper ?? 'yay') : 'yay');
        setHasYayInstalled(profile.distro === 'arch' ? (profile.settings?.hasAurHelperInstalled ?? false) : false);
        setHasRpmFusionInstalled(profile.distro === 'fedora' ? (profile.settings?.hasRpmFusionInstalled ?? false) : false);
        if (profile.distro === 'nix') {
            setNixMode(profile.settings?.nixMode ?? 'nixos');
        }
        return uniqueValid.size;
    }, []);

    const buildShareUrl = useCallback((note?: string): string => {
        const profile = createProfile({
            distro: selectedDistro,
            selectedApps,
            note,
            aurHelper: selectedDistro === 'arch' ? selectedHelper : undefined,
            hasAurHelperInstalled: selectedDistro === 'arch' ? hasYayInstalled : undefined,
            hasRpmFusionInstalled: selectedDistro === 'fedora' ? hasRpmFusionInstalled : undefined,
            useFlatpakFallback,
            nixMode: selectedDistro === 'nix' ? nixMode : undefined,
        });
        const query = encodeShareSearchParams(profile);
        if (typeof window === 'undefined') return query;
        return `${window.location.origin}${window.location.pathname}${query}`;
    }, [selectedDistro, selectedApps, selectedHelper, hasYayInstalled, hasRpmFusionInstalled, useFlatpakFallback, nixMode]);

    const dismissSharedSetup = useCallback(() => {
        setSharedSetup(null);
    }, []);

    const exportProfileJson = useCallback((): string => {
        const profile = createProfile({
            distro: selectedDistro,
            selectedApps,
            aurHelper: selectedDistro === 'arch' ? selectedHelper : undefined,
            hasAurHelperInstalled: selectedDistro === 'arch' ? hasYayInstalled : undefined,
            hasRpmFusionInstalled: selectedDistro === 'fedora' ? hasRpmFusionInstalled : undefined,
            useFlatpakFallback,
            nixMode: selectedDistro === 'nix' ? nixMode : undefined,
        });
        return serializeProfile(profile);
    }, [selectedDistro, selectedApps, selectedHelper, hasYayInstalled, hasRpmFusionInstalled, useFlatpakFallback, nixMode]);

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
            nixMode,
        });
    }, [selectedDistro, selectedApps, selectedHelper, hasYayInstalled, hasRpmFusionInstalled, useFlatpakFallback, nixMode]);

    return {
        selectedDistro,
        selectedApps,
        setSelectedDistro,
        toggleApp,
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
        aurAppNames: aurPackageInfo.appNames,
        hasUnfreePackages: unfreePackageInfo.hasUnfree,
        unfreeAppNames: unfreePackageInfo.appNames,
        nixMode,
        setNixMode,
        hasRpmFusionPackages: rpmFusionInfo.hasRpmFusion,
        rpmFusionAppNames: rpmFusionInfo.appNames,
        hasRpmFusionInstalled,
        setHasRpmFusionInstalled,
        applyProfile,
        buildShareUrl,
        exportProfileJson,
        sharedSetup,
        dismissSharedSetup,
        isHydrated: hydrated,
    };
}
