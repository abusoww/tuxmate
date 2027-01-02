'use client';

import { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Search, X, PanelLeftOpen, Upload, ExternalLink } from 'lucide-react';

import { useLinuxInit } from '@/hooks/useLinuxInit';
import { useIsomorphicLayoutEffect } from '@/hooks/useIsomorphicLayoutEffect';
import { useTooltip } from '@/hooks/useTooltip';
import { useKeyboardNavigation, type NavItem } from '@/hooks/useKeyboardNavigation';
import { useVerification } from '@/hooks/useVerification';
import { useTheme } from '@/hooks/useTheme';
import { categories, distros, getAppsByCategory, getUniversalTarget, supportsFlatpakFallback, apps as allApps, type DistroId } from '@/lib/data';
import { findDistroAlias } from '@/lib/distroAliases';
import { generateInstallScript } from '@/lib/generateInstallScript';
import { inspectProfileImport } from '@/lib/profiles';
import { copyToClipboard } from '@/lib/clipboard';
import { useTopmostDialog } from '@/lib/dialog';
import { buildAppRequestUrl } from '@/lib/utils';
import { analytics } from '@/lib/analytics';

import { ThemeToggle } from '@/components/ui/theme-toggle';
import { HowItWorks, GitHubLink, ContributeLink } from '@/components/header';
import { DistroSelector, DistroIcon } from '@/components/distro';
import { CategorySection } from '@/components/app';
import { CommandFooter, CommandDrawer } from '@/components/command';
import { ShareSetupModal, SharedSetupModal } from '@/components/share';
import { Tooltip } from '@/components/common';
import { Sidebar } from '@/components/sidebar';
import { MobileView } from '@/components/mobile';
import { shouldIgnoreShortcut } from '@/lib/keyboard';

const INTRO_READY_MAX_MS = 220;
const INTRO_SETTLE_MS = 780;

type BootWindow = Window & { __tuxBootTimer?: ReturnType<typeof setTimeout> };

function cancelBootTimer() {
    if (typeof window === 'undefined') return;
    const win = window as BootWindow;
    if (win.__tuxBootTimer !== undefined) {
        clearTimeout(win.__tuxBootTimer);
        delete win.__tuxBootTimer;
    }
}

function clearBootGuard() {
    cancelBootTimer();
    if (typeof document !== 'undefined') {
        delete document.documentElement.dataset.tuxBoot;
    }
}

function waitForPriorityImage(img: HTMLImageElement, signal: AbortSignal): Promise<void> {
    if (img.complete) {
        if (img.naturalWidth > 0 && typeof img.decode === 'function') {
            return img.decode().catch(() => {});
        }
        return Promise.resolve();
    }
    return new Promise<void>((resolve) => {
        if (signal.aborted) {
            resolve();
            return;
        }
        const cleanup = () => {
            img.removeEventListener('load', onLoad);
            img.removeEventListener('error', onError);
            signal.removeEventListener('abort', onError);
        };
        const onError = () => {
            cleanup();
            resolve();
        };
        const onLoad = () => {
            cleanup();
            if (typeof img.decode === 'function') {
                img.decode().catch(() => {}).finally(resolve);
            } else {
                resolve();
            }
        };
        img.addEventListener('load', onLoad, { once: true });
        img.addEventListener('error', onError, { once: true });
        signal.addEventListener('abort', onError, { once: true });
    });
}

function computeColumnsForWidth(width: number, sidebarCollapsed: boolean): number {
    if (width < 640) return 1;
    if (width < 1024) return 2;
    if (width < 1340) return sidebarCollapsed ? 3 : 2;
    if (width < 1660) return sidebarCollapsed ? 4 : 3;
    return sidebarCollapsed ? 5 : 4;
}

export default function Home() {
    const {
        tooltip,
        show: showTooltip,
        hide: hideTooltip,
        dismissNow: dismissTooltip,
        tooltipMouseEnter,
        tooltipMouseLeave,
        tooltipFocus,
        tooltipBlur,
        setTooltipRef,
    } = useTooltip();
    const { theme, toggle: toggleTheme } = useTheme();
    const { isVerified, getVerificationSource } = useVerification();

    const {
        selectedDistro,
        selectedApps,
        setSelectedDistro,
        toggleApp,
        clearAll,
        isAppAvailable,
        isFlatpakFallback,
        getPackageName,
        generatedCommand,
        selectedCount,
        availableCount,
        flatpakFallbackUnlockCount,
        useFlatpakFallback,
        setUseFlatpakFallback,
        enableFlatpakFallbackAndSelect,
        hasFlatpakFallbackPackages,
        flatpakFallbackAppNames,
        hasYayInstalled,
        setHasYayInstalled,
        hasAurPackages,
        aurAppNames,
        selectedHelper,
        setSelectedHelper,
        hasRpmFusionPackages,
        rpmFusionAppNames,
        hasRpmFusionInstalled,
        setHasRpmFusionInstalled,
        hasUnfreePackages,
        unfreeAppNames,
        nixMode,
        setNixMode,
        applyProfile,
        buildShareUrl,
        exportProfileJson,
        sharedSetup,
        dismissSharedSetup,
        isHydrated,
    } = useLinuxInit();

    const [searchQuery, setSearchQuery] = useState('');
    const [introPhase, setIntroPhase] = useState<'pending' | 'playing' | 'done'>('pending');
    const sidebarSearchRef = useRef<HTMLInputElement>(null);
    const headerSearchRef = useRef<HTMLInputElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [shareModalOpen, setShareModalOpen] = useState(false);
    const [copied, setCopied] = useState(false);
    const [linkCopied, setLinkCopied] = useState(false);
    const [activeShortcut, setActiveShortcut] = useState<string | null>(null);
    const [toast, setToast] = useState<{ id: number; text: string; tone: 'ok' | 'err'; closing?: boolean } | null>(null);
    const toastSeqRef = useRef(0);
    const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const toastExitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const linkCopyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const shortcutTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const activeDialog = useTopmostDialog();
    const [columnCount, setColumnCount] = useState(3);

    // Disarm the head failsafe synchronously once hydrated so it can never race with the readiness check;
    // if it already timed out on a slow network or reduced motion is preferred, latch straight to 'done'.
    useIsomorphicLayoutEffect(() => {
        if (!isHydrated) return;
        cancelBootTimer();
        const reducedMotion =
            typeof window.matchMedia === 'function' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (document.documentElement.dataset.tuxBoot === 'timed-out' || reducedMotion) {
            clearBootGuard();
            setIntroPhase('done');
        }
    }, [isHydrated]);

    // Remove the pre-paint boot guard synchronously after React commits data-intro="playing" or "done" so there is never a 1-frame flash.
    useIsomorphicLayoutEffect(() => {
        if (introPhase !== 'pending') {
            clearBootGuard();
        }
    }, [introPhase]);

    useEffect(() => {
        if (!isHydrated || introPhase !== 'pending') return;

        let cancelled = false;
        let maxWaitTimer: ReturnType<typeof setTimeout> | null = null;
        let rafId: number | null = null;
        const abortController = new AbortController();

        const priorityImages = Array.from(
            document.querySelectorAll<HTMLImageElement>('img[data-priority-icon="true"]')
        ).filter((img) => img.offsetParent !== null);

        const fontReady =
            document.fonts && typeof document.fonts.ready?.then === 'function'
                ? document.fonts.ready.then(() => undefined).catch(() => undefined)
                : Promise.resolve();

        const mediaReady = Promise.all([
            fontReady,
            ...priorityImages.map((img) => waitForPriorityImage(img, abortController.signal)),
        ]);

        const ceiling = new Promise<void>((resolve) => {
            maxWaitTimer = setTimeout(resolve, INTRO_READY_MAX_MS);
        });

        void Promise.race([mediaReady, ceiling]).then(() => {
            abortController.abort();
            if (maxWaitTimer !== null) {
                clearTimeout(maxWaitTimer);
                maxWaitTimer = null;
            }
            if (cancelled) return;
            rafId = requestAnimationFrame(() => {
                if (cancelled) return;
                setIntroPhase(prev => (prev === 'done' ? 'done' : 'playing'));
            });
        });

        return () => {
            cancelled = true;
            abortController.abort();
            if (maxWaitTimer !== null) clearTimeout(maxWaitTimer);
            if (rafId !== null) cancelAnimationFrame(rafId);
        };
    }, [isHydrated, introPhase]);

    useEffect(() => {
        if (introPhase !== 'playing') return;
        const timer = setTimeout(() => setIntroPhase('done'), INTRO_SETTLE_MS);
        return () => clearTimeout(timer);
    }, [introPhase]);

    const handleSearchChange = useCallback((query: string) => {
        if (query.trim().length > 0) setIntroPhase('done');
        setSearchQuery(query);
    }, []);

    const handleDistroSelect = useCallback((distroId: DistroId) => {
        setIntroPhase('done');
        setSelectedDistro(distroId);
    }, [setSelectedDistro]);

    useEffect(() => {
        return () => {
            if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
            if (toastExitTimerRef.current) clearTimeout(toastExitTimerRef.current);
            if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
            if (linkCopyTimerRef.current) clearTimeout(linkCopyTimerRef.current);
            if (shortcutTimerRef.current) clearTimeout(shortcutTimerRef.current);
        };
    }, []);

    const showToast = useCallback((text: string, tone: 'ok' | 'err' = 'ok') => {
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        if (toastExitTimerRef.current) clearTimeout(toastExitTimerRef.current);
        toastSeqRef.current += 1;
        setToast({ id: toastSeqRef.current, text, tone, closing: false });
        toastTimerRef.current = setTimeout(() => {
            toastTimerRef.current = null;
            setToast(prev => (prev ? { ...prev, closing: true } : null));
            toastExitTimerRef.current = setTimeout(() => {
                toastExitTimerRef.current = null;
                setToast(null);
            }, 160);
        }, 2640);
    }, []);

    // The toast is portaled into the dialog open when it appeared, so one shown before a dialog opens or closes
    // would end up behind the modal or be removed with it: clear it instead.
    const clearToast = useCallback(() => {
        if (toastTimerRef.current) {
            clearTimeout(toastTimerRef.current);
            toastTimerRef.current = null;
        }
        if (toastExitTimerRef.current) {
            clearTimeout(toastExitTimerRef.current);
            toastExitTimerRef.current = null;
        }
        setToast(null);
    }, []);
    const setPreviewOpen = useCallback((open: boolean) => {
        clearToast();
        setDrawerOpen(open);
    }, [clearToast]);

    const pulseShortcut = useCallback((key: string) => {
        setActiveShortcut(key);
        if (shortcutTimerRef.current) clearTimeout(shortcutTimerRef.current);
        shortcutTimerRef.current = setTimeout(() => setActiveShortcut(null), 160);
    }, []);

    useEffect(() => {
        if (selectedCount === 0) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setDrawerOpen(prev => (prev ? false : prev));
            setShareModalOpen(prev => (prev ? false : prev));
        }
    }, [selectedCount]);

    useEffect(() => {
        dismissTooltip();
    }, [searchQuery, selectedDistro, drawerOpen, shareModalOpen, sidebarCollapsed, dismissTooltip]);

    useIsomorphicLayoutEffect(() => {
        const updateColumns = () => {
            setColumnCount(computeColumnsForWidth(window.innerWidth, sidebarCollapsed));
        };
        updateColumns();
        window.addEventListener('resize', updateColumns);
        return () => window.removeEventListener('resize', updateColumns);
    }, [sidebarCollapsed]);

    const currentDistro = useMemo(
        () => distros.find(d => d.id === selectedDistro),
        [selectedDistro]
    );
    const distroColor = currentDistro?.color || 'var(--accent)';

    const handleCopy = useCallback(async () => {
        if (selectedCount === 0) return;
        const ok = await copyToClipboard(generatedCommand);
        if (!ok) {
            showToast('Clipboard blocked. Copy manually from Preview.', 'err');
            return;
        }
        setCopied(true);
        analytics.commandCopied(currentDistro?.name || selectedDistro, selectedCount);
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        copyTimerRef.current = setTimeout(() => setCopied(false), 2500);
    }, [generatedCommand, selectedCount, currentDistro, selectedDistro, showToast]);

    const handleDownload = useCallback(() => {
        if (selectedCount === 0) return;
        const script = generateInstallScript({
            distroId: selectedDistro,
            selectedAppIds: selectedApps,
            helper: selectedHelper,
            hasAurHelperInstalled: hasYayInstalled,
            hasRpmFusionInstalled,
            useFlatpakFallback,
            nixMode,
        });
        const isNixFile = selectedDistro === 'nix' && nixMode !== 'shell';
        const filename = selectedDistro === 'nix'
            ? (nixMode === 'home-manager' ? 'home.nix' : nixMode === 'shell' ? 'tuxmate-nix.sh' : 'configuration.nix')
            : `tuxmate-${selectedDistro}.sh`;
        const blob = new Blob([script], { type: isNixFile ? 'text/plain' : 'text/x-shellscript' });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = filename;
        anchor.style.display = 'none';
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
        analytics.scriptDownloaded(currentDistro?.name || selectedDistro, selectedCount);
    }, [selectedCount, selectedDistro, selectedApps, selectedHelper, hasYayInstalled, hasRpmFusionInstalled, useFlatpakFallback, nixMode, currentDistro]);

    const handleEnableFlatpakFromTooltip = useCallback((appId: string) => {
        enableFlatpakFallbackAndSelect(appId);
        dismissTooltip();
        const appName = allApps.find(a => a.id === appId)?.name;
        if (appName) {
            showToast(`Enabled Flatpak fallback & selected ${appName}`);
        }
    }, [enableFlatpakFallbackAndSelect, dismissTooltip, showToast]);

    const handleOpenShareModal = useCallback(() => {
        if (selectedCount === 0) return;
        clearToast();
        setDrawerOpen(false);
        setShareModalOpen(true);
    }, [selectedCount, clearToast]);

    const handleShareLinkCopied = useCallback(() => {
        setLinkCopied(true);
        showToast('Shareable setup URL copied to clipboard');
        if (linkCopyTimerRef.current) clearTimeout(linkCopyTimerRef.current);
        linkCopyTimerRef.current = setTimeout(() => setLinkCopied(false), 2500);
    }, [showToast]);

    const handleExportProfile = useCallback(() => {
        if (selectedCount === 0) return;
        const json = exportProfileJson();
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `tuxmate-${selectedDistro}-profile.json`;
        anchor.style.display = 'none';
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
        showToast(`Exported tuxmate-${selectedDistro}-profile.json`);
    }, [selectedCount, exportProfileJson, selectedDistro, showToast]);

    const handleTriggerImport = useCallback(() => {
        fileInputRef.current?.click();
    }, []);

    const handleFileImportChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;

        if (file.size > 1024 * 1024) {
            showToast('Profile file is too large (max 1 MB).', 'err');
            return;
        }

        try {
            const raw = await file.text();
            const { profile, rawAppCount, droppedCount } = inspectProfileImport(raw);
            const distroLabel = distros.find(d => d.id === profile.distro)?.name || profile.distro;
            if (rawAppCount > 0 && profile.apps.length === 0) {
                showToast(`No valid apps for ${distroLabel} found in profile.`, 'err');
                return;
            }
            const count = applyProfile(profile);
            if (count === 0) setDrawerOpen(false);
            const skippedSuffix = droppedCount > 0 ? ` (${droppedCount} skipped)` : '';
            showToast(`Imported ${count} app${count !== 1 ? 's' : ''} for ${distroLabel}${skippedSuffix}`);
        } catch (err) {
            const message = err instanceof Error ? err.message : 'Failed to parse profile JSON.';
            showToast(message, 'err');
        }
    }, [applyProfile, showToast]);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (shouldIgnoreShortcut(e) || e.repeat) return;

            const isMobileViewport = typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 767px)').matches;

            if (e.key === '/') {
                if (isMobileViewport) return;
                e.preventDefault();
                const targetInput =
                    !sidebarCollapsed && sidebarSearchRef.current && sidebarSearchRef.current.offsetParent !== null
                        ? sidebarSearchRef.current
                        : headerSearchRef.current;
                targetInput?.focus();
                return;
            }

            switch (e.key) {
                case '[':
                    if (isMobileViewport) return;
                    e.preventDefault();
                    setSidebarCollapsed(prev => !prev);
                    break;
                case 't':
                    e.preventDefault();
                    pulseShortcut('t');
                    toggleTheme();
                    analytics.themeChanged(theme === 'dark' ? 'light' : 'dark');
                    break;
                case 'c':
                    if (selectedCount > 0) {
                        e.preventDefault();
                        pulseShortcut('c');
                        clearAll();
                    }
                    break;
                case 'y':
                    if (selectedCount > 0) {
                        e.preventDefault();
                        pulseShortcut('y');
                        void handleCopy();
                    }
                    break;
                case 'd':
                    if (selectedCount > 0) {
                        e.preventDefault();
                        pulseShortcut('d');
                        handleDownload();
                    }
                    break;
                case 's':
                    if (selectedCount > 0) {
                        e.preventDefault();
                        pulseShortcut('s');
                        handleOpenShareModal();
                    }
                    break;
                case '1':
                    if (!isMobileViewport && hasAurPackages) {
                        e.preventDefault();
                        setSelectedHelper('yay');
                    }
                    break;
                case '2':
                    if (!isMobileViewport && hasAurPackages) {
                        e.preventDefault();
                        setSelectedHelper('paru');
                    }
                    break;
                case 'p':
                    if (!isMobileViewport && selectedCount > 0) {
                        e.preventDefault();
                        setPreviewOpen(true);
                    }
                    break;
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [selectedCount, clearAll, handleCopy, handleDownload, handleOpenShareModal, hasAurPackages, setSelectedHelper, toggleTheme, theme, pulseShortcut, setPreviewOpen, sidebarCollapsed]);

    const unfilteredCategoriesWithApps = useMemo(
        () => categories.map(cat => ({ category: cat, apps: getAppsByCategory(cat) })),
        []
    );

    const isSearching = searchQuery.trim().length > 0;

    const distroSuggestion = useMemo(
        () => (isSearching ? findDistroAlias(searchQuery, selectedDistro) : null),
        [isSearching, searchQuery, selectedDistro]
    );
    const suggestedDistroMeta = useMemo(
        () => (distroSuggestion ? distros.find(d => d.id === distroSuggestion.target) : null),
        [distroSuggestion]
    );

    const allCategoriesWithApps = useMemo(() => {
        const query = searchQuery.toLowerCase().trim();
        return unfilteredCategoriesWithApps
            .map(({ category, apps: categoryApps }) => {
                const filteredApps = query
                    ? categoryApps.filter(app => {
                        const distroPkg = app.targets[selectedDistro]?.toLowerCase() ?? '';
                        const flatpakPkg = useFlatpakFallback ? (app.targets.flatpak?.toLowerCase() ?? '') : '';
                        const universalKind = getUniversalTarget(app, selectedDistro);
                        const universalPkg = universalKind ? (app.targets[universalKind]?.toLowerCase() ?? '') : '';
                        return (
                            app.name.toLowerCase().includes(query) ||
                            app.id.toLowerCase().includes(query) ||
                            app.description.toLowerCase().includes(query) ||
                            distroPkg.includes(query) ||
                            flatpakPkg.includes(query) ||
                            universalPkg.includes(query)
                        );
                    })
                    : categoryApps;
                return { category, apps: filteredApps };
            })
            .filter(c => c.apps.length > 0);
    }, [unfilteredCategoriesWithApps, searchQuery, selectedDistro, useFlatpakFallback]);

    const [expandedCategories, setExpandedCategories] = useState<Set<string>>(() => new Set(categories));

    const toggleCategoryExpanded = useCallback((cat: string) => {
        setExpandedCategories(prev => {
            const next = new Set(prev);
            if (next.has(cat)) next.delete(cat);
            else next.add(cat);
            return next;
        });
    }, []);

    // Bin-pack categories by full size so collapsing a category never shifts others across columns
    const columns = useMemo(() => {
        const cols: Array<typeof allCategoriesWithApps> = Array.from({ length: columnCount }, () => []);
        const heights = Array(columnCount).fill(0);

        allCategoriesWithApps.forEach(catData => {
            const minIdx = heights.indexOf(Math.min(...heights));
            cols[minIdx].push(catData);
            heights[minIdx] += catData.apps.length + 2;
        });

        return cols;
    }, [allCategoriesWithApps, columnCount]);

    const navItems = useMemo(() => {
        return columns.map(colCategories => {
            const colItems: NavItem[] = [];
            colCategories.forEach(({ category, apps: catApps }) => {
                colItems.push({ type: 'category', id: category, category });
                if (isSearching || expandedCategories.has(category)) {
                    catApps.forEach(app => colItems.push({ type: 'app', id: app.id, category }));
                }
            });
            return colItems;
        });
    }, [columns, expandedCategories, isSearching]);

    const { focusedItem, clearFocus, setFocusByItem, isKeyboardNavigating } = useKeyboardNavigation(
        navItems,
        toggleCategoryExpanded,
        toggleApp
    );

    useEffect(() => {
        clearFocus();
    }, [columnCount, searchQuery, clearFocus]);

    // The app list is one Tab stop: the highlighted item, else the first category header; arrows and hjkl move inside it.
    const tabStopItem = focusedItem ?? navItems[0]?.[0];
    const tabStop = tabStopItem && `${tabStopItem.type}:${tabStopItem.id}`;

    return (
        <div
            id="tuxmate-app"
            data-intro={introPhase}
            className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] flex flex-col"
            onClick={clearFocus}
        >
            <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={handleFileImportChange}
            />

            {toast && typeof document !== 'undefined' && createPortal(
                <div
                    key={toast.id}
                    role="status"
                    className={`fixed top-[106px] left-3.5 right-3.5 md:top-4 md:right-4 md:left-auto z-[10000] px-4 py-2.5 rounded-xl border text-xs font-medium shadow-xl text-center md:text-left ${
                        toast.closing ? 'animate-toast-exit' : 'animate-toast-enter'
                    } ${
                        toast.tone === 'err'
                            ? 'bg-[var(--danger-bg)] border-[var(--danger-border)] text-[var(--danger-text)]'
                            : 'bg-[var(--bg-secondary)] border-[var(--border-secondary)] text-[var(--text-primary)]'
                    }`}
                >
                    {toast.text}
                </div>,
                // Portal into the topmost active modal dialog so top-layer inertness never hides toasts, and fall back to body on close.
                activeDialog ?? document.body,
            )}

            <Tooltip
                tooltip={tooltip}
                onMouseEnter={tooltipMouseEnter}
                onMouseLeave={tooltipMouseLeave}
                onFocus={tooltipFocus}
                onBlur={tooltipBlur}
                onEnableFlatpakFallback={handleEnableFlatpakFromTooltip}
                onDismiss={dismissTooltip}
                setRef={setTooltipRef}
            />

            <Sidebar
                collapsed={sidebarCollapsed}
                onToggleCollapse={() => setSidebarCollapsed(true)}
                selectedDistro={selectedDistro}
                onDistroSelect={handleDistroSelect}
                selectedCount={selectedCount}
                availableCount={availableCount}
                clearAll={clearAll}
                command={generatedCommand}
                copied={copied}
                linkCopied={linkCopied}
                onCopy={handleCopy}
                onDownload={handleDownload}
                onShareLink={handleOpenShareModal}
                onExportProfile={handleExportProfile}
                onImportProfile={handleTriggerImport}
                onOpenDrawer={() => selectedCount > 0 && setPreviewOpen(true)}
                onHelpOpen={clearToast}
                activeShortcut={activeShortcut}
                searchQuery={searchQuery}
                onSearchChange={handleSearchChange}
                searchInputRef={sidebarSearchRef}
                hasAurPackages={hasAurPackages}
                aurAppNames={aurAppNames}
                selectedHelper={selectedHelper}
                setSelectedHelper={setSelectedHelper}
                hasYayInstalled={hasYayInstalled}
                setHasYayInstalled={setHasYayInstalled}
                hasRpmFusionPackages={hasRpmFusionPackages}
                rpmFusionAppNames={rpmFusionAppNames}
                hasRpmFusionInstalled={hasRpmFusionInstalled}
                setHasRpmFusionInstalled={setHasRpmFusionInstalled}
                hasUnfreePackages={hasUnfreePackages}
                unfreeAppNames={unfreeAppNames}
                nixMode={nixMode}
                setNixMode={setNixMode}
                useFlatpakFallback={useFlatpakFallback}
                setUseFlatpakFallback={setUseFlatpakFallback}
                flatpakFallbackUnlockCount={flatpakFallbackUnlockCount}
                hasFlatpakFallbackPackages={hasFlatpakFallbackPackages}
                flatpakFallbackAppNames={flatpakFallbackAppNames}
            />

            <MobileView
                groups={allCategoriesWithApps}
                allGroups={unfilteredCategoriesWithApps}
                distroSuggestion={distroSuggestion}
                selectedDistro={selectedDistro}
                onDistroSelect={handleDistroSelect}
                selectedApps={selectedApps}
                selectedCount={selectedCount}
                availableCount={availableCount}
                isAppAvailable={isAppAvailable}
                isFlatpakFallback={isFlatpakFallback}
                getPackageName={getPackageName}
                toggleApp={toggleApp}
                clearAll={clearAll}
                enableFlatpakFallbackAndSelect={enableFlatpakFallbackAndSelect}
                command={generatedCommand}
                copied={copied}
                linkCopied={linkCopied}
                onCopy={handleCopy}
                onDownload={handleDownload}
                onShareLink={handleOpenShareModal}
                onExportProfile={handleExportProfile}
                onImportProfile={handleTriggerImport}
                onSheetOpen={clearToast}
                onNotify={showToast}
                searchQuery={searchQuery}
                onSearchChange={handleSearchChange}
                useFlatpakFallback={useFlatpakFallback}
                setUseFlatpakFallback={setUseFlatpakFallback}
                flatpakFallbackUnlockCount={flatpakFallbackUnlockCount}
                hasFlatpakFallbackPackages={hasFlatpakFallbackPackages}
                flatpakFallbackAppNames={flatpakFallbackAppNames}
                hasAurPackages={hasAurPackages}
                aurAppNames={aurAppNames}
                selectedHelper={selectedHelper}
                setSelectedHelper={setSelectedHelper}
                hasYayInstalled={hasYayInstalled}
                setHasYayInstalled={setHasYayInstalled}
                hasRpmFusionPackages={hasRpmFusionPackages}
                rpmFusionAppNames={rpmFusionAppNames}
                hasRpmFusionInstalled={hasRpmFusionInstalled}
                setHasRpmFusionInstalled={setHasRpmFusionInstalled}
                hasUnfreePackages={hasUnfreePackages}
                unfreeAppNames={unfreeAppNames}
                nixMode={nixMode}
                setNixMode={setNixMode}
                isVerified={isVerified}
                getVerificationSource={getVerificationSource}
            />

            <div className={`hidden md:flex flex-1 flex-col min-w-0 sidebar-main ${sidebarCollapsed ? '' : 'lg:pl-[344px] xl:pl-[356px]'}`}>
                <header
                    className={`sticky top-0 z-20 border-b border-[var(--border-primary)] bg-[var(--bg-primary)]/95 backdrop-blur-md px-4 sm:px-6 py-3 ${
                        sidebarCollapsed ? 'block animate-item-reveal' : 'lg:hidden'
                    }`}
                >
                    <div className="max-w-[1680px] mx-auto flex flex-wrap lg:flex-nowrap items-center justify-between gap-x-3 gap-y-2.5">
                        <div className="flex items-center gap-3 shrink-0">
                            {sidebarCollapsed && (
                                <button
                                    type="button"
                                    onClick={() => setSidebarCollapsed(false)}
                                    className="hidden lg:inline-flex items-center justify-center h-8 w-8 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] pressable cursor-pointer"
                                    title="Expand sidebar ([)"
                                    aria-label="Expand sidebar"
                                >
                                    <PanelLeftOpen className="w-4 h-4" />
                                </button>
                            )}
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src="/tuxmate.png"
                                alt="TuxMate"
                                className="w-9 h-9 object-contain shrink-0"
                                style={{ imageRendering: 'pixelated' }}
                            />
                            <div>
                                <h1 className="text-[19px] font-extrabold tracking-tight text-[var(--text-primary)] block leading-none">
                                    TuxMate
                                </h1>
                                <span className="hidden xl:block text-[11.5px] text-[var(--text-muted)] mt-0.5 leading-none">
                                    Bulk Linux app installer
                                </span>
                            </div>
                        </div>

                        <div className="order-last lg:order-none w-full lg:w-auto lg:flex-1 lg:max-w-md min-w-0">
                            <div className="flex items-center gap-2 px-3 h-9 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)]/85 focus-within:border-[var(--border-secondary)] transition-colors">
                                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                                <input
                                    ref={headerSearchRef}
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => handleSearchChange(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Escape' || e.key === 'Enter') {
                                            e.preventDefault();
                                            e.currentTarget.blur();
                                        }
                                    }}
                                    placeholder="Search apps, packages, or distro..."
                                    aria-label="Search applications"
                                    className="flex-1 min-w-0 bg-transparent text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/60 outline-none"
                                />
                                {searchQuery && (
                                    <button
                                        type="button"
                                        onClick={() => setSearchQuery('')}
                                        className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                                        aria-label="Clear search"
                                    >
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="flex items-center gap-1.5 lg:gap-2 shrink-0">
                            {supportsFlatpakFallback(selectedDistro) && flatpakFallbackUnlockCount > 0 && (
                                <button
                                    type="button"
                                    role="switch"
                                    aria-checked={useFlatpakFallback}
                                    onClick={() => setUseFlatpakFallback(!useFlatpakFallback)}
                                    className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border text-xs font-medium transition-colors ${
                                        useFlatpakFallback
                                            ? 'bg-[#4A90D9]/15 border-[#4A90D9]/40 text-[var(--flatpak-text)]'
                                            : 'bg-transparent border-[var(--border-primary)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                                    }`}
                                    title="Allow Flathub fallback for apps missing in native repos"
                                >
                                    <DistroIcon url="/icons/distros/flatpak.svg" name="Flatpak" size={14} />
                                    <span>+Flatpak</span>
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={handleTriggerImport}
                                className="inline-flex items-center justify-center w-8 h-8 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                                title="Import JSON profile"
                                aria-label="Import JSON profile"
                            >
                                <Upload className="w-4 h-4" />
                            </button>
                            <GitHubLink iconOnly />
                            <ContributeLink iconOnly />
                            <HowItWorks onOpen={clearToast} />
                            <ThemeToggle />
                            <DistroSelector selectedDistro={selectedDistro} onSelect={handleDistroSelect} />
                        </div>
                    </div>
                </header>

                <main className="flex-1 px-5 sm:px-7 lg:px-10 pt-6 lg:pt-8 pb-32">
                    <div className="max-w-[1640px] mx-auto">
                        {distroSuggestion && suggestedDistroMeta && (
                            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl border border-[var(--border-secondary)] bg-[var(--bg-secondary)]/85 animate-item-reveal">
                                <div className="flex items-center gap-3 min-w-0">
                                    <DistroIcon url={suggestedDistroMeta.iconUrl} name={suggestedDistroMeta.name} size={20} />
                                    <div className="min-w-0">
                                        <p className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                                            Running {distroSuggestion.label}? Use {suggestedDistroMeta.name}.
                                        </p>
                                        <p className="text-xs text-[var(--text-muted)] mt-0.5">
                                            {distroSuggestion.reason}
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        handleDistroSelect(distroSuggestion.target);
                                        setSearchQuery('');
                                        analytics.distroSelected(suggestedDistroMeta.name);
                                    }}
                                    className="px-3.5 h-8 rounded-lg text-xs font-semibold shrink-0 hover:brightness-108 pressable cursor-pointer"
                                    style={{
                                        backgroundColor: suggestedDistroMeta.color,
                                        color: suggestedDistroMeta.onColor,
                                    }}
                                >
                                    Switch to {suggestedDistroMeta.name}
                                </button>
                            </div>
                        )}

                        {allCategoriesWithApps.length === 0 ? (
                            <div className="py-20 text-center space-y-4">
                                <p className="text-[15px] text-[var(--text-secondary)]">
                                    {distroSuggestion
                                        ? <>No apps named <code className="px-2 py-0.5 rounded bg-[var(--bg-secondary)] font-mono text-sm">{searchQuery}</code>. Switch distribution above or clear search.</>
                                        : <>No applications matched <code className="px-2 py-0.5 rounded bg-[var(--bg-secondary)] font-mono text-sm">{searchQuery}</code></>}
                                </p>
                                <div className="flex flex-wrap items-center justify-center gap-2.5">
                                    <button
                                        type="button"
                                        onClick={() => setSearchQuery('')}
                                        className="px-4 py-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-sm font-medium text-[var(--text-primary)] transition-colors"
                                    >
                                        Clear search
                                    </button>
                                    {searchQuery.trim() && !distroSuggestion && (
                                        <a
                                            href={buildAppRequestUrl(searchQuery)}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-tertiary)] hover:bg-[var(--bg-hover)] text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                                        >
                                            <span>Request on GitHub</span>
                                            <ExternalLink className="w-3.5 h-3.5" />
                                        </a>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <div
                                className="grid gap-x-7 lg:gap-x-10 items-start"
                                style={{ gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))` }}
                            >
                                {columns.map((columnCategories, colIdx) => (
                                    <div key={`col-${colIdx}`} className="min-w-0">
                                        {columnCategories.map(({ category, apps: categoryApps }, catIdx) => {
                                            const isAboveFold = catIdx <= 1;
                                            const priorityIconLimit = catIdx === 0 ? 20 : catIdx === 1 ? 8 : 0;
                                            const introDelayMs = Math.min(catIdx * 150 + colIdx * 42, 250);

                                            return (
                                                <CategorySection
                                                    key={category}
                                                    category={category}
                                                    categoryApps={categoryApps}
                                                    selectedApps={selectedApps}
                                                    isAppAvailable={isAppAvailable}
                                                    isFlatpakFallback={isFlatpakFallback}
                                                    useFlatpakFallback={useFlatpakFallback}
                                                    selectedDistro={selectedDistro}
                                                    toggleApp={toggleApp}
                                                    isExpanded={isSearching || expandedCategories.has(category)}
                                                    onToggleExpanded={() => toggleCategoryExpanded(category)}
                                                    focusedId={isKeyboardNavigating ? focusedItem?.id : undefined}
                                                    focusedType={isKeyboardNavigating ? focusedItem?.type : undefined}
                                                    tabStop={tabStop}
                                                    onTooltipEnter={showTooltip}
                                                    onTooltipLeave={hideTooltip}
                                                    introDelayMs={introDelayMs}
                                                    isAboveFold={isAboveFold}
                                                    priorityIconLimit={priorityIconLimit}
                                                    onCategoryFocus={(fromKeyboard) => setFocusByItem('category', category, fromKeyboard)}
                                                    onAppFocus={(appId, fromKeyboard) => setFocusByItem('app', appId, fromKeyboard)}
                                                    isVerified={isVerified}
                                                    getVerificationSource={getVerificationSource}
                                                />
                                            );
                                        })}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </main>
            </div>

            <div className="hidden md:block">
                <CommandFooter
                    command={generatedCommand}
                    selectedCount={selectedCount}
                    selectedDistro={selectedDistro}
                    nixMode={nixMode}
                    copied={copied}
                    onCopy={handleCopy}
                    onDownload={handleDownload}
                    onOpenDrawer={() => setPreviewOpen(true)}
                    clearAll={clearAll}
                    showOnDesktop={sidebarCollapsed}
                />
            </div>

            <CommandDrawer
                isOpen={drawerOpen && selectedCount > 0}
                onClose={() => setPreviewOpen(false)}
                command={generatedCommand}
                selectedApps={selectedApps}
                selectedCount={selectedCount}
                copied={copied}
                linkCopied={linkCopied}
                onCopyCommand={handleCopy}
                onDownload={handleDownload}
                onShareLink={handleOpenShareModal}
                onExportProfile={handleExportProfile}
                onImportProfile={handleTriggerImport}
                onToggleApp={toggleApp}
                getPackageName={getPackageName}
                distroColor={distroColor}
                distroId={selectedDistro}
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
                onNotify={showToast}
            />

            <ShareSetupModal
                isOpen={shareModalOpen}
                onClose={() => setShareModalOpen(false)}
                distroId={selectedDistro}
                selectedCount={selectedCount}
                buildShareUrl={buildShareUrl}
                onCopied={handleShareLinkCopied}
                onNotify={showToast}
            />

            <SharedSetupModal
                sharedSetup={sharedSetup}
                onDismiss={dismissSharedSetup}
                command={generatedCommand}
                selectedApps={selectedApps}
                copied={copied}
                onCopyCommand={handleCopy}
                onDownload={handleDownload}
                distroId={selectedDistro}
                useFlatpakFallback={useFlatpakFallback}
                isFlatpakFallback={isFlatpakFallback}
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
                hasFlatpakFallbackPackages={hasFlatpakFallbackPackages}
                flatpakFallbackAppNames={flatpakFallbackAppNames}
                onNotify={showToast}
            />
        </div>
    );
}
