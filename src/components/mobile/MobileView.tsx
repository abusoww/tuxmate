'use client';

import { useState, useMemo, useCallback } from 'react';
import { categories, type AppData, type Category, type DistroId } from '@/lib/data';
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
    buildShareUrl: () => string;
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
    isVerified: (distro: DistroId, packageName: string) => boolean;
    getVerificationSource: (distro: DistroId, packageName: string) => 'flathub' | 'snap' | null;
}

export function MobileView({
    groups,
    allGroups,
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
    buildShareUrl,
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
    isVerified,
    getVerificationSource,
}: MobileViewProps) {
    const [activeFilter, setActiveFilter] = useState<MobileCategoryFilter>('all');
    const [searchOpen, setSearchOpen] = useState(false);
    const [distroSheetOpen, setDistroSheetOpen] = useState(false);
    const [commandSheetOpen, setCommandSheetOpen] = useState(false);
    const [menuSheetOpen, setMenuSheetOpen] = useState(false);
    const [inspectedApp, setInspectedApp] = useState<AppData | null>(null);

    const effectiveFilter: MobileCategoryFilter =
        activeFilter === 'selected' && selectedCount === 0 ? 'all' : activeFilter;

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

    const handleSelectFilter = useCallback((filter: MobileCategoryFilter) => {
        setActiveFilter(filter);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }, []);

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

    const hasRepoOptions = hasAurPackages || hasRpmFusionPackages || hasUnfreePackages;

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
                activeFilter={effectiveFilter}
                onSelectFilter={handleSelectFilter}
                onOpenDistroSheet={handleOpenDistroSheet}
                onOpenMenuSheet={handleOpenMenuSheet}
            />

            <main className="flex-1 min-w-0">
                <MobileAppList
                    groups={groups}
                    activeFilter={effectiveFilter}
                    searchQuery={searchQuery}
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
                    onResetFilter={() => setActiveFilter('all')}
                />
            </main>

            <MobileBottomDock
                selectedCount={selectedCount}
                selectedDistro={selectedDistro}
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
                buildShareUrl={buildShareUrl}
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
