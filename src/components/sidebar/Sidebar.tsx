'use client';

import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
    Check, Copy, Download, X, Search, ChevronDown, ChevronRight,
    Eye, PanelLeftClose, Share2, Upload, FileDown
} from 'lucide-react';
import { distros, apps, isAppAvailable, supportsFlatpakFallback, type DistroId } from '@/lib/data';
import type { NixOutputMode } from '@/lib/scripts';
import { analytics } from '@/lib/analytics';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { DistroIcon, DistroResolverPanel } from '@/components/distro';
import { HowItWorks, GitHubLink, ContributeLink } from '@/components/header';
import { DistroRepoOptions } from '@/components/command/DistroRepoOptions';

const DISTRO_COUNTS: Record<DistroId, number> = Object.fromEntries(
    distros.map(d => [d.id, apps.filter(a => isAppAvailable(a, d.id)).length])
) as Record<DistroId, number>;

interface SidebarProps {
    collapsed: boolean;
    onToggleCollapse: () => void;
    selectedDistro: DistroId;
    onDistroSelect: (id: DistroId) => void;
    selectedCount: number;
    availableCount: number;
    clearAll: () => void;
    command: string;
    copied: boolean;
    linkCopied: boolean;
    onCopy: () => void;
    onDownload: () => void;
    onShareLink: () => void;
    onExportProfile: () => void;
    onImportProfile: () => void;
    onOpenDrawer: () => void;
    onHelpOpen: () => void;
    activeShortcut: string | null;
    searchQuery: string;
    onSearchChange: (query: string) => void;
    searchInputRef: React.RefObject<HTMLInputElement | null>;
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
    useFlatpakFallback: boolean;
    setUseFlatpakFallback: (value: boolean) => void;
    flatpakFallbackUnlockCount: number;
    hasFlatpakFallbackPackages: boolean;
    flatpakFallbackAppNames: string[];
}

export function Sidebar({
    collapsed,
    onToggleCollapse,
    selectedDistro,
    onDistroSelect,
    selectedCount,
    availableCount,
    clearAll,
    command,
    copied,
    linkCopied,
    onCopy,
    onDownload,
    onShareLink,
    onExportProfile,
    onImportProfile,
    onOpenDrawer,
    onHelpOpen,
    activeShortcut,
    searchQuery,
    onSearchChange,
    searchInputRef,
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
    useFlatpakFallback,
    setUseFlatpakFallback,
    flatpakFallbackUnlockCount,
    hasFlatpakFallbackPackages,
    flatpakFallbackAppNames,
}: SidebarProps) {
    const [distroOpen, setDistroOpen] = useState(false);
    const [resolverOpen, setResolverOpen] = useState(false);
    const [hasSwitchedView, setHasSwitchedView] = useState(false);
    const [mounted, setMounted] = useState(false);
    const [dropdownRect, setDropdownRect] = useState({ top: 0, left: 0, width: 304, maxHeight: 420 });
    const dropdownRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const panelRef = useRef<HTMLDivElement>(null);

    const currentDistro = distros.find(d => d.id === selectedDistro);
    const distroColor = currentDistro?.color || 'var(--accent)';
    const distroOnColor = currentDistro?.onColor || '#ffffff';
    const isNixConfig = selectedDistro === 'nix' && nixMode !== 'shell';

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setMounted(true);
    }, []);

    useEffect(() => {
        if (!distroOpen || collapsed) {
            if (collapsed && distroOpen) {
                // eslint-disable-next-line react-hooks/set-state-in-effect
                setDistroOpen(false);
            }
            setResolverOpen(false);
            setHasSwitchedView(false);
            return;
        }
        const updateRect = () => {
            if (!triggerRef.current) return;
            const rect = triggerRef.current.getBoundingClientRect();
            const availableBelow = window.innerHeight - rect.bottom - 22;
            const maxHeight = Math.max(200, Math.min(Math.max(availableBelow, 260), 520, window.innerHeight - 32));
            const top = availableBelow < 240
                ? Math.max(16, window.innerHeight - maxHeight - 16)
                : rect.bottom + 6;
            setDropdownRect({
                top,
                left: rect.left,
                width: rect.width,
                maxHeight,
            });
        };
        updateRect();

        let focusRafId: number | null = null;
        if (!resolverOpen) {
            focusRafId = requestAnimationFrame(() => {
                const selectedBtn = panelRef.current?.querySelector<HTMLButtonElement>('[aria-selected="true"]');
                selectedBtn?.focus();
            });
        }

        const handleClickOutside = (e: MouseEvent) => {
            const target = e.target as Node;
            if (dropdownRef.current?.contains(target) || panelRef.current?.contains(target)) {
                return;
            }
            setDistroOpen(false);
        };
        const handleFocusIn = (e: FocusEvent) => {
            const target = e.target as Node | null;
            if (!target) return;
            if (dropdownRef.current?.contains(target) || panelRef.current?.contains(target)) {
                return;
            }
            setDistroOpen(false);
        };
        const handleKey = (e: KeyboardEvent) => {
            if (resolverOpen) {
                if (e.key === 'Escape' && !e.defaultPrevented) {
                    e.preventDefault();
                    setHasSwitchedView(true);
                    setResolverOpen(false);
                }
                return;
            }
            if (e.key === 'Escape') {
                e.preventDefault();
                setDistroOpen(false);
                triggerRef.current?.focus();
                return;
            }
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                const options = Array.from(panelRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? []);
                if (options.length === 0) return;
                e.preventDefault();
                const currentIdx = options.indexOf(document.activeElement as HTMLButtonElement);
                const delta = e.key === 'ArrowDown' ? 1 : -1;
                const nextIdx = currentIdx === -1 ? 0 : (currentIdx + delta + options.length) % options.length;
                options[nextIdx].focus();
            }
        };
        const handleResize = () => {
            if (window.innerWidth < 1024) {
                setDistroOpen(false);
                return;
            }
            updateRect();
        };
        const handleScroll = (e: Event) => {
            if (panelRef.current && e.target instanceof Node && panelRef.current.contains(e.target)) {
                return;
            }
            updateRect();
        };
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('focusin', handleFocusIn);
        document.addEventListener('keydown', handleKey);
        window.addEventListener('resize', handleResize);
        window.addEventListener('scroll', handleScroll, true);
        return () => {
            if (focusRafId !== null) cancelAnimationFrame(focusRafId);
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('focusin', handleFocusIn);
            document.removeEventListener('keydown', handleKey);
            window.removeEventListener('resize', handleResize);
            window.removeEventListener('scroll', handleScroll, true);
        };
    }, [distroOpen, resolverOpen, collapsed]);

    const showFlatpakFallbackRow = supportsFlatpakFallback(selectedDistro) && flatpakFallbackUnlockCount > 0;
    const showRepoOptions =
        (selectedDistro === 'arch' && hasAurPackages) ||
        (selectedDistro === 'fedora' && hasRpmFusionPackages) ||
        selectedDistro === 'nix';

    const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Escape' || e.key === 'Enter') {
            e.preventDefault();
            e.currentTarget.blur();
        }
    };

    const previewCommand = isNixConfig
        ? command
            .split('\n')
            .filter(line => !line.trimStart().startsWith('#'))
            .join('\n')
            .replace(/^\n+/, '') || command
        : command;

    return (
        <aside
            aria-hidden={collapsed}
            inert={collapsed}
            className={`hidden lg:flex w-[344px] xl:w-[356px] shrink-0 fixed left-0 top-0 bottom-0 z-20 flex-col bg-[var(--bg-primary)] border-r border-[var(--border-primary)] sidebar-panel ${
                collapsed
                    ? '-translate-x-full opacity-0 pointer-events-none invisible'
                    : 'translate-x-0 opacity-100 visible'
            }`}
        >
            <div
                className="px-5 pt-5 pb-4 flex items-start justify-between gap-2 intro-sidebar-item"
                style={{ '--intro-delay': '0ms' } as React.CSSProperties}
            >
                <div className="flex items-center gap-3 min-w-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src="/tuxmate.png"
                        alt="TuxMate Logo"
                        className="w-[50px] h-[50px] object-contain shrink-0"
                        style={{ imageRendering: 'pixelated' }}
                    />
                    <div className="min-w-0">
                        <h1 className="text-[24px] font-extrabold tracking-[-0.03em] text-[var(--text-primary)] leading-none">
                            TuxMate
                        </h1>
                        <p className="text-[12px] text-[var(--text-muted)] mt-1.5 font-medium leading-none">
                            Bulk Linux app installer
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={onToggleCollapse}
                    className="mt-0.5 p-1.5 rounded-[6px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] pressable cursor-pointer"
                    title="Collapse sidebar ([)"
                    aria-label="Collapse sidebar"
                >
                    <PanelLeftClose className="w-4 h-4" />
                </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-5 pb-5 flex flex-col gap-4 sidebar-scroll">
                <div
                    className="flex items-center gap-2.5 px-3 h-10 rounded-[7px] border border-[var(--border-primary)] bg-[var(--bg-well)] focus-within:border-[var(--border-secondary)] focus-within:bg-[var(--bg-secondary)] transition-colors intro-sidebar-item"
                    style={{ '--intro-delay': '45ms' } as React.CSSProperties}
                >
                    <Search className="w-[15px] h-[15px] text-[var(--text-muted)] shrink-0" />
                    <input
                        ref={searchInputRef}
                        type="text"
                        value={searchQuery}
                        onChange={(e) => onSearchChange(e.target.value)}
                        onKeyDown={handleSearchKeyDown}
                        placeholder="Search apps, packages, or distro..."
                        aria-label="Search applications"
                        className="flex-1 min-w-0 bg-transparent text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/60 outline-none"
                    />
                    {searchQuery ? (
                        <button
                            type="button"
                            onClick={() => onSearchChange('')}
                            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                            aria-label="Clear search"
                        >
                            <X className="w-3.5 h-3.5" />
                        </button>
                    ) : (
                        <span className="font-mono text-[12px] text-[var(--text-subtle)] select-none" aria-hidden="true">
                            /
                        </span>
                    )}
                </div>

                <div
                    ref={dropdownRef}
                    className="relative intro-sidebar-item"
                    style={{ '--intro-delay': '85ms' } as React.CSSProperties}
                >
                    <div className="flex items-center justify-between mb-2 px-0.5">
                        <span className="text-[12.5px] font-semibold text-[var(--text-muted)]">
                            Distribution
                        </span>
                        <span className="text-[11.5px] font-mono text-[var(--text-muted)] tabular-nums">
                            {availableCount} available
                        </span>
                    </div>

                    <button
                        ref={triggerRef}
                        type="button"
                        onClick={() => setDistroOpen(prev => !prev)}
                        aria-haspopup="listbox"
                        aria-expanded={distroOpen}
                        className="w-full h-[42px] flex items-center gap-2.5 px-3 rounded-[7px] border border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] hover:border-[var(--border-secondary)] pressable cursor-pointer"
                    >
                        <DistroIcon url={currentDistro?.iconUrl || ''} name={currentDistro?.name || ''} size={20} />
                        <span className="flex-1 text-left text-[14.5px] font-semibold text-[var(--text-primary)]">
                            {currentDistro?.name}
                        </span>
                        <ChevronDown className={`w-4 h-4 text-[var(--text-muted)] chevron-spring ${distroOpen ? 'rotate-180' : ''}`} />
                    </button>

                    {distroOpen && mounted && typeof document !== 'undefined' && createPortal(
                        <div
                            ref={panelRef}
                            role={resolverOpen ? 'dialog' : 'listbox'}
                            aria-label={resolverOpen ? 'Find compatible distribution' : 'Distributions'}
                            className="fixed p-2 overflow-y-auto overflow-x-hidden scrollbar-thin rounded-[10px] bg-[var(--bg-secondary)] border border-[var(--border-secondary)] shadow-[0_18px_44px_rgba(0,0,0,0.44)] z-[9999] dropdown-spring"
                            style={{
                                top: dropdownRect.top,
                                left: dropdownRect.left,
                                width: dropdownRect.width,
                                maxHeight: dropdownRect.maxHeight,
                            }}
                        >
                            {resolverOpen ? (
                                <DistroResolverPanel
                                    selectedDistro={selectedDistro}
                                    compact
                                    onBack={() => {
                                        setHasSwitchedView(true);
                                        setResolverOpen(false);
                                    }}
                                    onPick={(match) => {
                                        onDistroSelect(match.target);
                                        setDistroOpen(false);
                                        analytics.distroSelected(match.targetName);
                                    }}
                                    onPickFlatpakFallback={() => {
                                        onDistroSelect('flatpak');
                                        setDistroOpen(false);
                                        analytics.distroSelected('Flatpak');
                                    }}
                                />
                            ) : (
                                <div className={hasSwitchedView ? 'animate-mobile-slide-left' : ''}>
                                    {distros.map((distro, idx) => {
                                        const active = selectedDistro === distro.id;
                                        return (
                                            <button
                                                key={distro.id}
                                                type="button"
                                                role="option"
                                                aria-selected={active}
                                                onClick={() => {
                                                    onDistroSelect(distro.id);
                                                    setDistroOpen(false);
                                                    analytics.distroSelected(distro.name);
                                                }}
                                                className={`w-full flex items-center gap-2.5 py-2 px-2.5 rounded-[6px] text-left text-[14px] pressable-row cursor-pointer ${
                                                    hasSwitchedView ? '' : 'distro-option-enter'
                                                } ${
                                                    active ? 'text-[var(--text-primary)] font-semibold' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                                                }`}
                                                style={{
                                                    backgroundColor: active
                                                        ? `color-mix(in srgb, ${distro.color}, transparent 84%)`
                                                        : undefined,
                                                    animationDelay: hasSwitchedView ? undefined : `${Math.min(idx * 14, 140)}ms`,
                                                }}
                                            >
                                                <DistroIcon url={distro.iconUrl} name={distro.name} size={18} />
                                                <span className="flex-1">{distro.name}</span>
                                                <span className="text-[11.5px] font-mono text-[var(--text-muted)] tabular-nums">
                                                    {DISTRO_COUNTS[distro.id]}
                                                </span>
                                                {active ? (
                                                    <Check className="w-4 h-4 shrink-0 check-draw" style={{ color: `var(--distro-${distro.id})` }} strokeWidth={2.5} />
                                                ) : (
                                                    <span className="w-4 shrink-0" />
                                                )}
                                            </button>
                                        );
                                    })}

                                    <div className="mt-1.5 pt-1.5 border-t border-[var(--border-primary)]">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setHasSwitchedView(true);
                                                setResolverOpen(true);
                                            }}
                                            className="w-full flex items-center justify-between gap-2 py-2 px-2.5 rounded-[6px] text-left text-[12.5px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] pressable-row cursor-pointer"
                                        >
                                            <span>Don&apos;t see your distro?</span>
                                            <ChevronRight className="w-3.5 h-3.5 opacity-70" />
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>,
                        document.body
                    )}

                    <div
                        className={`grid transition-[grid-template-rows,opacity] duration-[240ms] ease-[var(--ease-drawer)] ${
                            showFlatpakFallbackRow ? 'grid-rows-[1fr] opacity-100 visible' : 'grid-rows-[0fr] opacity-0 invisible'
                        }`}
                    >
                        <div className="overflow-hidden" inert={!showFlatpakFallbackRow}>
                            <button
                                type="button"
                                role="switch"
                                aria-checked={useFlatpakFallback}
                                onClick={() => setUseFlatpakFallback(!useFlatpakFallback)}
                                className="mt-2 w-full flex items-center justify-between gap-2.5 px-1 py-2 text-left cursor-pointer group pressable-row"
                                title={
                                    hasFlatpakFallbackPackages && flatpakFallbackAppNames.length > 0
                                        ? `Flatpak fallback (${flatpakFallbackAppNames.length}): ${flatpakFallbackAppNames.join(', ')}`
                                        : 'Allow installing apps missing from native repos via Flathub'
                                }
                            >
                                <div className="flex items-center gap-2 min-w-0">
                                    <DistroIcon url="/icons/distros/flatpak.svg" name="Flatpak" size={16} />
                                    <span className="text-[13.5px] font-medium text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] transition-colors truncate">
                                        Flatpak fallback
                                    </span>
                                    <span
                                        className={`text-[12px] font-mono shrink-0 transition-colors ${
                                            useFlatpakFallback
                                                ? 'text-[var(--flatpak-text)] font-semibold'
                                                : 'text-[var(--text-muted)]'
                                        }`}
                                    >
                                        {useFlatpakFallback && hasFlatpakFallbackPackages
                                            ? `${flatpakFallbackAppNames.length} active`
                                            : `+${flatpakFallbackUnlockCount}`}
                                    </span>
                                </div>

                                <span
                                    className={`relative inline-flex h-[19px] w-[34px] shrink-0 items-center rounded-full transition-colors duration-200 ${
                                        useFlatpakFallback
                                            ? 'bg-[#4A90D9]'
                                            : 'bg-[var(--bg-tertiary)] border border-[var(--border-secondary)]'
                                    }`}
                                >
                                    <span
                                        className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs switch-thumb ${
                                            useFlatpakFallback ? 'translate-x-[17px]' : 'translate-x-[2px]'
                                        }`}
                                    />
                                </span>
                            </button>
                        </div>
                    </div>

                    <div
                        className={`grid transition-[grid-template-rows,opacity] duration-[240ms] ease-[var(--ease-drawer)] ${
                            showRepoOptions ? 'grid-rows-[1fr] opacity-100 visible' : 'grid-rows-[0fr] opacity-0 invisible'
                        }`}
                    >
                        <div className="overflow-hidden" inert={!showRepoOptions}>
                            <div className="pt-4">
                                <DistroRepoOptions
                                    distroId={selectedDistro}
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
                                    hasFlatpakFallbackPackages={hasFlatpakFallbackPackages}
                                    flatpakFallbackAppNames={flatpakFallbackAppNames}
                                    compact
                                />
                            </div>
                        </div>
                    </div>
                </div>

                <div
                    className="border-t border-[var(--border-primary)] pt-3.5 intro-sidebar-item"
                    style={{ '--intro-delay': '125ms' } as React.CSSProperties}
                >
                    <div className="flex items-center justify-between mb-2 px-0.5">
                        <div className="flex items-baseline gap-1.5">
                            <span className="text-[12.5px] font-semibold text-[var(--text-muted)]">
                                Command
                            </span>
                            {selectedCount > 0 && (
                                <span key={selectedCount} className="font-mono text-[12px] font-bold text-[var(--text-primary)] badge-pop inline-block">
                                    {selectedCount}
                                </span>
                            )}
                        </div>

                        <div className="flex items-center gap-0.5">
                            <button
                                type="button"
                                onClick={onImportProfile}
                                className="p-1.5 rounded-[6px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
                                title="Import JSON profile"
                                aria-label="Import JSON profile"
                            >
                                <Upload className="w-[15px] h-[15px]" />
                            </button>
                            <button
                                type="button"
                                onClick={onExportProfile}
                                disabled={selectedCount === 0}
                                className={`p-1.5 rounded-[6px] transition-colors ${
                                    selectedCount === 0
                                        ? 'text-[var(--text-subtle)]/40 cursor-not-allowed'
                                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer'
                                }`}
                                title="Export JSON profile"
                                aria-label="Export JSON profile"
                            >
                                <FileDown className="w-[15px] h-[15px]" />
                            </button>
                            <button
                                type="button"
                                onClick={onShareLink}
                                disabled={selectedCount === 0}
                                className={`p-1.5 rounded-[6px] transition-colors ${
                                    selectedCount === 0
                                        ? 'text-[var(--text-subtle)]/40 cursor-not-allowed'
                                        : linkCopied
                                            ? 'text-[var(--success-text)]'
                                            : activeShortcut === 's'
                                                ? 'bg-[var(--bg-hover)] text-[var(--text-primary)]'
                                                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer'
                                }`}
                                title="Copy shareable setup URL (s)"
                                aria-label="Copy shareable setup URL"
                            >
                                {linkCopied ? <Check className="w-[15px] h-[15px] check-draw" /> : <Share2 className="w-[15px] h-[15px]" />}
                            </button>
                            {selectedCount > 0 && (
                                <button
                                    type="button"
                                    onClick={clearAll}
                                    className={`ml-0.5 px-1.5 py-1 rounded-[5px] text-[12.5px] font-medium transition-colors cursor-pointer ${
                                        activeShortcut === 'c'
                                            ? 'text-red-400 bg-red-500/12'
                                            : 'text-[var(--text-muted)] hover:text-red-400 hover:bg-red-500/10'
                                    }`}
                                    title="Clear all selections (c)"
                                >
                                    Clear
                                </button>
                            )}
                        </div>
                    </div>

                    <div
                        onClick={() => selectedCount > 0 && onOpenDrawer()}
                        className={`rounded-[9px] bg-[var(--bg-well)] border border-[var(--border-primary)] overflow-hidden transition-colors ${
                            selectedCount > 0 ? 'cursor-pointer hover:border-[var(--border-secondary)]' : ''
                        }`}
                        title={selectedCount > 0 ? 'Click for full script preview (p)' : undefined}
                    >
                        <div className="px-3.5 py-3">
                            {selectedCount > 0 ? (
                                <div className="flex items-start gap-2">
                                    {!isNixConfig && (
                                        <span className="text-[12.5px] font-mono font-bold shrink-0 select-none" style={{ color: `var(--distro-${selectedDistro})` }}>
                                            $
                                        </span>
                                    )}
                                    <code
                                        className={`text-[12.5px] font-mono leading-[1.6] text-[var(--text-secondary)] break-words ${
                                            isNixConfig ? 'whitespace-pre-wrap' : ''
                                        }`}
                                        style={{
                                            display: '-webkit-box',
                                            WebkitLineClamp: 4,
                                            WebkitBoxOrient: 'vertical',
                                            overflow: 'hidden',
                                            overflowWrap: 'anywhere',
                                        }}
                                    >
                                        {previewCommand}
                                    </code>
                                </div>
                            ) : (
                                <p className="text-[12.5px] font-mono text-[var(--text-subtle)]">
                                    Select apps to generate command...
                                </p>
                            )}
                        </div>
                    </div>

                    <div className="mt-2.5 space-y-2">
                        <button
                            type="button"
                            onClick={onCopy}
                            disabled={selectedCount === 0}
                            className={`w-full h-[43px] flex items-center justify-center gap-2 rounded-[7px] text-[14.5px] font-bold pressable ${
                                selectedCount === 0
                                    ? 'opacity-35 cursor-not-allowed bg-[var(--bg-secondary)] text-[var(--text-muted)]'
                                    : activeShortcut === 'y'
                                        ? 'brightness-110 scale-[0.97] cursor-pointer'
                                        : 'hover:brightness-108 cursor-pointer'
                            }`}
                            style={selectedCount > 0 ? { backgroundColor: distroColor, color: distroOnColor } : undefined}
                            title="Copy command (y)"
                        >
                            {copied ? <Check className="w-4 h-4 check-draw" strokeWidth={2.75} /> : <Copy className="w-4 h-4" />}
                            <span>
                                {copied
                                    ? 'Copied!'
                                    : isNixConfig
                                        ? 'Copy Nix config'
                                        : 'Copy command'}
                            </span>
                        </button>

                        <div className="grid grid-cols-2 gap-2">
                            <button
                                type="button"
                                onClick={onOpenDrawer}
                                disabled={selectedCount === 0}
                                className={`h-[39px] flex items-center justify-center gap-1.5 rounded-[7px] text-[13.5px] font-semibold border pressable ${
                                    selectedCount === 0
                                        ? 'opacity-35 cursor-not-allowed bg-[var(--bg-secondary)] border-[var(--border-primary)] text-[var(--text-muted)]'
                                        : 'bg-[var(--bg-secondary)] border-[var(--border-primary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] hover:border-[var(--border-secondary)] cursor-pointer'
                                }`}
                                title="Inspect command & full script (p)"
                            >
                                <Eye className="w-3.5 h-3.5 opacity-80" />
                                <span>Preview</span>
                            </button>

                            <button
                                type="button"
                                onClick={onDownload}
                                disabled={selectedCount === 0}
                                className={`h-[39px] flex items-center justify-center gap-1.5 rounded-[7px] text-[13.5px] font-semibold border pressable ${
                                    selectedCount === 0
                                        ? 'opacity-35 cursor-not-allowed bg-[var(--bg-secondary)] border-[var(--border-primary)] text-[var(--text-muted)]'
                                        : activeShortcut === 'd'
                                            ? 'bg-[var(--bg-tertiary)] border-[var(--border-secondary)] text-[var(--text-primary)] scale-[0.97] cursor-pointer'
                                            : 'bg-[var(--bg-secondary)] border-[var(--border-primary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] hover:border-[var(--border-secondary)] cursor-pointer'
                                }`}
                                title="Download script (d)"
                            >
                                <Download className="w-3.5 h-3.5 opacity-80" />
                                <span>{isNixConfig ? 'Save .nix' : 'Download'}</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <div
                className="px-5 py-3 border-t border-[var(--border-primary)] flex items-center justify-between intro-sidebar-item"
                style={{ '--intro-delay': '165ms' } as React.CSSProperties}
            >
                <ThemeToggle />

                <div className="flex items-center gap-0.5">
                    <GitHubLink iconOnly />
                    <ContributeLink iconOnly />
                    <HowItWorks onOpen={onHelpOpen} />
                </div>
            </div>
        </aside>
    );
}
