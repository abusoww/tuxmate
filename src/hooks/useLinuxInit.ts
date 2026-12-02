'use client';

import { useState, useMemo, useCallback, useEffect } from 'react';
import { distros, apps, type DistroId, isAppAvailable as globalIsAppAvailable } from '@/lib/data';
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
    getPackageName: (appId: string) => string | null;
    generatedCommand: string;
    selectedCount: number;
    availableCount: number;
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
    const [sharedRestoredCount, setSharedRestoredCount] = useState<number | null>(null);
    const [hydrated, setHydrated] = useState(false);

    useEffect(() => {
        try {
            const urlProfile =
                typeof window !== 'undefined' ? parseShareSearchParams(window.location.search) : null;

            if (urlProfile) {
                // eslint-disable-next-line react-hooks/set-state-in-effect
                setSelectedDistroState(urlProfile.distro);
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

            const resolvedDistro = savedDistro && distros.some(d => d.id === savedDistro) ? savedDistro : 'ubuntu';
            if (savedDistro && distros.some(d => d.id === savedDistro)) {
                setSelectedDistroState(resolvedDistro);
            }

            if (savedApps) {
                const appIds = JSON.parse(savedApps) as string[];
                const validApps = appIds.filter(id => {
                    const app = apps.find(a => a.id === id);
                    return !!app && globalIsAppAvailable(app, resolvedDistro);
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
        } catch {
            // Ignore storage quota/access errors
        }
    }, [selectedDistro, selectedApps, hasYayInstalled, selectedHelper, hasRpmFusionInstalled, hydrated]);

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

    const isAppAvailable = useCallback((appId: string): boolean => {
        const app = apps.find(a => a.id === appId);
        return !!app && globalIsAppAvailable(app, selectedDistro);
    }, [selectedDistro]);

    const getPackageName = useCallback((appId: string): string | null => {
        const app = apps.find(a => a.id === appId);
        return app?.targets[selectedDistro] ?? null;
    }, [selectedDistro]);

    const setSelectedDistro = useCallback((distroId: DistroId) => {
        setSelectedDistroState(distroId);
        setSelectedApps(prevSelected => {
            const next = new Set<string>();
            prevSelected.forEach(appId => {
                const app = apps.find(a => a.id === appId);
                if (app && globalIsAppAvailable(app, distroId)) {
                    next.add(appId);
                }
            });
            return next;
        });
    }, []);

    const toggleApp = useCallback((appId: string) => {
        const app = apps.find(a => a.id === appId);
        if (!app || !globalIsAppAvailable(app, selectedDistro)) return;

        setSelectedApps(prev => {
            const next = new Set(prev);
            if (next.has(appId)) next.delete(appId);
            else next.add(appId);
            return next;
        });
    }, [selectedDistro]);

    const selectAll = useCallback(() => {
        const allAvailable = apps
            .filter(app => globalIsAppAvailable(app, selectedDistro))
            .map(app => app.id);
        setSelectedApps(new Set(allAvailable));
    }, [selectedDistro]);

    const clearAll = useCallback(() => {
        setSelectedApps(new Set());
    }, []);

    const applyProfile = useCallback((profile: TuxMateProfile): number => {
        setSelectedDistroState(profile.distro);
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
        });
        const query = encodeShareSearchParams(profile);
        if (typeof window === 'undefined') return query;
        return `${window.location.origin}${window.location.pathname}${query}`;
    }, [selectedDistro, selectedApps, selectedHelper, hasYayInstalled, hasRpmFusionInstalled]);

    const exportProfileJson = useCallback((): string => {
        const profile = createProfile({
            distro: selectedDistro,
            selectedApps,
            aurHelper: selectedHelper,
            hasAurHelperInstalled: hasYayInstalled,
            hasRpmFusionInstalled,
        });
        return serializeProfile(profile);
    }, [selectedDistro, selectedApps, selectedHelper, hasYayInstalled, hasRpmFusionInstalled]);

    const availableCount = useMemo(() => {
        return apps.filter(app => globalIsAppAvailable(app, selectedDistro)).length;
    }, [selectedDistro]);

    const generatedCommand = useMemo(() => {
        return generateCommandline({
            distroId: selectedDistro,
            selectedAppIds: selectedApps,
            helper: selectedHelper,
            hasAurHelperInstalled: hasYayInstalled,
            hasRpmFusionInstalled,
        });
    }, [selectedDistro, selectedApps, selectedHelper, hasYayInstalled, hasRpmFusionInstalled]);

    return {
        selectedDistro,
        selectedApps,
        setSelectedDistro,
        toggleApp,
        selectAll,
        clearAll,
        isAppAvailable,
        getPackageName,
        generatedCommand,
        selectedCount: selectedApps.size,
        availableCount,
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
