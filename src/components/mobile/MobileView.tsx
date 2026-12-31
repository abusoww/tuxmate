'use client';

import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { categories, distros, type AppData, type Category, type DistroId } from '@/lib/data';
import type { DistroAliasMatch } from '@/lib/distroAliases';
import type { NixOutputMode } from '@/lib/scripts';
import { analytics } from '@/lib/analytics';
import { MobileHeader, type MobileCategoryFilter } from './MobileHeader';
import { MobileAppList } from './MobileAppList';
import { MobileBottomDock } from './MobileBottomDock';
import { MobileDistroSheet } from './MobileDistroSheet';
import { MobileCommandSheet } from './MobileCommandSheet';
import { MobileUnavailableSheet } from './MobileUnavailableSheet';
import { MobileMenuSheet } from './MobileMenuSheet';

interface MobileViewProps {
    groups: Array<{ category: Category; apps: AppData[] }>;
    allGroups: Array<{ category: Category; apps: AppData[] }>;
    distroSuggestion?: DistroAliasMatch | null;
    selectedDistro: DistroId;
    onDistroSelect: (id: DistroId) => void;
    selectedApps: Set<string>;
    selectedCount: number;
    availableCount: number;
    isAppAvailable: (id: string) => boolean;
    isFlatpakFallback: (id: string) => boolean;
    getPackageName: (id: string) => string | null;
    toggleApp: (id: string) => void;
    clearAll: () => void;
    enableFlatpakFallbackAndSelect: (id: string) => void;
    command: string;
    copied: boolean;
    linkCopied: boolean;
    onCopy: () => void;
    onDownload: () => void;
    onShareLink: () => void;
    onExportProfile: () => void;
    onImportProfile: () => void;
    onSheetOpen: () => void;
    onNotify: (message: string, tone?: 'ok' | 'err') => void;
    searchQuery: string;
    onSearchChange: (query: string) => void;
    useFlatpakFallback: boolean;
    setUseFlatpakFallback: (value: boolean) => void;
    flatpakFallbackUnlockCount: number;
    hasFlatpakFallbackPackages: boolean;
    flatpakFallbackAppNames: string[];
    hasAurPackages: boolean;
    aurAppNames: string[];
    selectedHelper: 'yay' | 'paru';
    setSelectedHelper: (helper: 'yay' | 'paru') => void;
    hasYayInstalled: boolean;
    setHasYayInstalled: (value: boolean) => void;
    hasRpmFusionPackages: boolean;
    rpmFusionAppNames: string[];
    hasRpmFusionInstalled: boolean;
    setHasRpmFusionInstalled: (value: boolean) => void;
    hasUnfreePackages: boolean;
    unfreeAppNames: string[];
    nixMode: NixOutputMode;
    setNixMode: (mode: NixOutputMode) => void;
    isVerified: (distro: DistroId, packageName: string) => boolean;
    getVerificationSource: (distro: DistroId, packageName: string) => 'flathub' | 'snap' | null;
}

export function MobileView({
    groups,
    allGroups,
    distroSuggestion,
    selectedDistro,
    onDistroSelect,
    selectedApps,
    selectedCount,
    availableCount,
    isAppAvailable,
    isFlatpakFallback,
    getPackageName,
    toggleApp,
    clearAll,
    enableFlatpakFallbackAndSelect,
    command,
    copied,
    linkCopied,
    onCopy,
    onDownload,
    onShareLink,
    onExportProfile,
    onImportProfile,
    onSheetOpen,
    onNotify,
    searchQuery,
    onSearchChange,
    useFlatpakFallback,
    setUseFlatpakFallback,
    flatpakFallbackUnlockCount,
    hasFlatpakFallbackPackages,
    flatpakFallbackAppNames,
    hasAurPackages,
    aurAppNames,
    selectedHelper,
    setSelectedHelper,
    hasYayInstalled,
    setHasYayInstalled,
    hasRpmFusionPackages,
    rpmFusionAppNames,
    hasRpmFusionInstalled,
    setHasRpmFusionInstalled,
    hasUnfreePackages,
    unfreeAppNames,
    nixMode,
    setNixMode,
    isVerified,
    getVerificationSource,
}: MobileViewProps) {
    const [filterMode, setFilterMode] = useState<'all' | 'selected'>('all');
    const [activeCategory, setActiveCategory] = useState<Category | null>(null);
    const [collapsedCategories, setCollapsedCategories] = useState<Set<Category>>(() => new Set());
    const [searchOpen, setSearchOpen] = useState(false);
    const [distroSheetOpen, setDistroSheetOpen] = useState(false);
    const [commandSheetOpen, setCommandSheetOpen] = useState(false);
    const [menuSheetOpen, setMenuSheetOpen] = useState(false);
    const [inspectedApp, setInspectedApp] = useState<AppData | null>(null);

    const sectionRefs = useRef<Map<Category, HTMLElement>>(new Map());
    const scrollLockUntilRef = useRef(0);
    const [pendingScrollCategory, setPendingScrollCategory] = useState<Category | null>(null);

    useEffect(() => {
        if (selectedCount === 0) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setCommandSheetOpen(prev => (prev ? false : prev));
            setFilterMode(prev => (prev === 'selected' ? 'all' : prev));
        }
    }, [selectedCount]);

    useEffect(() => {
        if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
        const mq = window.matchMedia('(min-width: 768px)');
        const onChange = (e: MediaQueryListEvent) => {
            if (!e.matches) return;
            setDistroSheetOpen(false);
            setCommandSheetOpen(false);
            setMenuSheetOpen(false);
            setInspectedApp(null);
        };
        mq.addEventListener('change', onChange);
        return () => mq.removeEventListener('change', onChange);
    }, []);

    const effectiveFilterMode: 'all' | 'selected' =
        filterMode === 'selected' && selectedCount === 0 ? 'all' : filterMode;
    const activeTab: MobileCategoryFilter =
        effectiveFilterMode === 'selected' ? 'selected' : (activeCategory ?? 'all');

    const registerSectionRef = useCallback((category: Category, el: HTMLElement | null) => {
        if (el) sectionRefs.current.set(category, el);
        else sectionRefs.current.delete(category);
    }, []);

    const toggleCategoryCollapsed = useCallback((category: Category) => {
        setCollapsedCategories(prev => {
            const next = new Set(prev);
            if (next.has(category)) next.delete(category);
            else next.add(category);
            return next;
        });
    }, []);

    useEffect(() => {
        if (effectiveFilterMode !== 'all' || searchQuery.trim().length > 0) return;

        let rafId: number | null = null;

        const updateActiveCategory = () => {
            rafId = null;
            if (Date.now() < scrollLockUntilRef.current) return;

            if (window.scrollY < 16) {
                setActiveCategory(null);
                return;
            }

            // When scrolled to the very bottom, highlight the final visible category.
            const nearBottom =
                window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24;
            if (nearBottom && groups.length > 0) {
                const last = groups[groups.length - 1].category;
                setActiveCategory(prev => (prev === last ? prev : last));
                return;
            }

            // Track whichever visible section has crossed just beneath the sticky ~100px mobile header.
            // Keep threshold comfortably past scroll-mt-[106px] so smooth-scroll landings stay on the chosen tab.
            const threshold = 156;
            let current: Category | null = null;
            for (const group of groups) {
                const el = sectionRefs.current.get(group.category);
                if (!el) continue;
                const rect = el.getBoundingClientRect();
                if (rect.height === 0 && rect.width === 0) continue;
                if (rect.top <= threshold) {
                    current = group.category;
                } else {
                    break;
                }
            }

            if (!current && groups.length > 0) {
                current = groups[0].category;
            }
            setActiveCategory(prev => (prev === current ? prev : current));
        };

        const onScroll = () => {
            if (rafId !== null) return;
            rafId = requestAnimationFrame(updateActiveCategory);
        };

        window.addEventListener('scroll', onScroll, { passive: true });
        return () => {
            window.removeEventListener('scroll', onScroll);
            if (rafId !== null) cancelAnimationFrame(rafId);
        };
    }, [effectiveFilterMode, searchQuery, groups]);

    const selectedCountByCategory = useMemo(() => {
        const counts = Object.fromEntries(categories.map(c => [c, 0])) as Record<Category, number>;
        for (const group of allGroups) {
            let count = 0;
            for (const app of group.apps) {
                if (selectedApps.has(app.id)) count += 1;
            }
            counts[group.category] = count;
        }
        return counts;
    }, [allGroups, selectedApps]);

    const searchMatchCount = useMemo(
        () => groups.reduce((sum, g) => sum + g.apps.length, 0),
        [groups]
    );

    useEffect(() => {
        if (!pendingScrollCategory || effectiveFilterMode !== 'all') return;
        let frame1 = 0;
        let frame2 = 0;
        frame1 = requestAnimationFrame(() => {
            frame2 = requestAnimationFrame(() => {
                const target = sectionRefs.current.get(pendingScrollCategory);
                target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                setPendingScrollCategory(null);
            });
        });
        return () => {
            cancelAnimationFrame(frame1);
            cancelAnimationFrame(frame2);
        };
    }, [pendingScrollCategory, effectiveFilterMode]);

    const handleSelectFilter = useCallback((filter: MobileCategoryFilter) => {
        if (filter === 'all') {
            scrollLockUntilRef.current = Date.now() + 750;
            setPendingScrollCategory(null);
            setFilterMode('all');
            setActiveCategory(null);
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return;
        }

        if (filter === 'selected') {
            setPendingScrollCategory(null);
            setFilterMode('selected');
            setActiveCategory(null);
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return;
        }

        scrollLockUntilRef.current = Date.now() + 900;
        setFilterMode('all');
        setActiveCategory(filter);
        setCollapsedCategories(prev => {
            if (!prev.has(filter)) return prev;
            const next = new Set(prev);
            next.delete(filter);
            return next;
        });
        setPendingScrollCategory(filter);
    }, []);

    const handleSwitchDistroFromSearch = useCallback((id: DistroId) => {
        onDistroSelect(id);
        onSearchChange('');
        setSearchOpen(false);
        const name = distros.find(d => d.id === id)?.name;
        if (name) analytics.distroSelected(name);
    }, [onDistroSelect, onSearchChange]);

    const handleOpenDistroSheet = useCallback(() => {
        onSheetOpen();
        setDistroSheetOpen(true);
    }, [onSheetOpen]);

    const handleOpenCommandSheet = useCallback(() => {
        if (selectedCount === 0) return;
        onSheetOpen();
        setCommandSheetOpen(true);
    }, [onSheetOpen, selectedCount]);

    const handleOpenMenuSheet = useCallback(() => {
        onSheetOpen();
        setMenuSheetOpen(true);
    }, [onSheetOpen]);

    const handleInspectUnavailable = useCallback((app: AppData) => {
        onSheetOpen();
        setInspectedApp(app);
    }, [onSheetOpen]);

    const handleEnableFlatpakAndSelect = useCallback((app: AppData) => {
        enableFlatpakFallbackAndSelect(app.id);
        onNotify(`Enabled Flatpak fallback & selected ${app.name}`);
    }, [enableFlatpakFallbackAndSelect, onNotify]);

    const hasRepoOptions = hasAurPackages || hasRpmFusionPackages || hasUnfreePackages || selectedDistro === 'nix';

    return (
        <div className="md:hidden flex-1 flex flex-col min-w-0">
            <MobileHeader
                selectedDistro={selectedDistro}
                useFlatpakFallback={useFlatpakFallback}
                selectedCount={selectedCount}
                selectedCountByCategory={selectedCountByCategory}
                searchQuery={searchQuery}
                onSearchChange={onSearchChange}
                searchOpen={searchOpen}
                onSearchOpenChange={setSearchOpen}
                searchMatchCount={searchMatchCount}
                searchCategoryCount={groups.length}
                activeFilter={activeTab}
                onSelectFilter={handleSelectFilter}
                onOpenDistroSheet={handleOpenDistroSheet}
                onOpenMenuSheet={handleOpenMenuSheet}
            />

            <main className="flex-1 min-w-0">
                <MobileAppList
                    groups={groups}
                    filterMode={effectiveFilterMode}
                    collapsedCategories={collapsedCategories}
                    onToggleCategory={toggleCategoryCollapsed}
                    registerSectionRef={registerSectionRef}
                    searchQuery={searchQuery}
                    distroSuggestion={distroSuggestion}
                    onSwitchDistro={handleSwitchDistroFromSearch}
                    selectedDistro={selectedDistro}
                    selectedApps={selectedApps}
                    isAppAvailable={isAppAvailable}
                    isFlatpakFallback={isFlatpakFallback}
                    useFlatpakFallback={useFlatpakFallback}
                    isVerified={isVerified}
                    getVerificationSource={getVerificationSource}
                    onToggleApp={toggleApp}
                    onInspectUnavailable={handleInspectUnavailable}
                    onClearSearch={() => {
                        onSearchChange('');
                        setSearchOpen(false);
                    }}
                    onResetFilter={() => {
                        setFilterMode('all');
                        setActiveCategory(null);
                    }}
                />
            </main>

            <MobileBottomDock
                selectedCount={selectedCount}
                selectedDistro={selectedDistro}
                nixMode={nixMode}
                command={command}
                copied={copied}
                hasRepoOptions={hasRepoOptions}
                onCopy={onCopy}
                onOpenCommandSheet={handleOpenCommandSheet}
            />

            <MobileDistroSheet
                isOpen={distroSheetOpen}
                onClose={() => setDistroSheetOpen(false)}
                selectedDistro={selectedDistro}
                availableCount={availableCount}
                onSelectDistro={onDistroSelect}
                useFlatpakFallback={useFlatpakFallback}
                setUseFlatpakFallback={setUseFlatpakFallback}
                flatpakFallbackUnlockCount={flatpakFallbackUnlockCount}
                hasFlatpakFallbackPackages={hasFlatpakFallbackPackages}
                flatpakFallbackAppNames={flatpakFallbackAppNames}
            />

            <MobileCommandSheet
                isOpen={commandSheetOpen}
                onClose={() => setCommandSheetOpen(false)}
                command={command}
                selectedApps={selectedApps}
                selectedCount={selectedCount}
                distroId={selectedDistro}
                copied={copied}
                linkCopied={linkCopied}
                onCopyCommand={onCopy}
                onDownload={onDownload}
                onShareLink={onShareLink}
                onToggleApp={toggleApp}
                onClearAll={clearAll}
                getPackageName={getPackageName}
                hasAurPackages={hasAurPackages}
                aurAppNames={aurAppNames}
                hasYayInstalled={hasYayInstalled}
                setHasYayInstalled={setHasYayInstalled}
                selectedHelper={selectedHelper}
                setSelectedHelper={setSelectedHelper}
                hasRpmFusionPackages={hasRpmFusionPackages}
                rpmFusionAppNames={rpmFusionAppNames}
                hasRpmFusionInstalled={hasRpmFusionInstalled}
                setHasRpmFusionInstalled={setHasRpmFusionInstalled}
                hasUnfreePackages={hasUnfreePackages}
                unfreeAppNames={unfreeAppNames}
                nixMode={nixMode}
                setNixMode={setNixMode}
                useFlatpakFallback={useFlatpakFallback}
                hasFlatpakFallbackPackages={hasFlatpakFallbackPackages}
                flatpakFallbackAppNames={flatpakFallbackAppNames}
                onNotify={onNotify}
            />

            <MobileUnavailableSheet
                app={inspectedApp}
                onClose={() => setInspectedApp(null)}
                selectedDistro={selectedDistro}
                useFlatpakFallback={useFlatpakFallback}
                onEnableFlatpakAndSelect={handleEnableFlatpakAndSelect}
            />

            <MobileMenuSheet
                isOpen={menuSheetOpen}
                onClose={() => setMenuSheetOpen(false)}
                selectedCount={selectedCount}
                onImportProfile={onImportProfile}
                onExportProfile={onExportProfile}
            />
        </div>
    );
}
