'use client';

import { useState, useEffect, useRef } from 'react';
import {
    Check, Copy, Download, X, Search, ChevronDown,
    Eye, Terminal, Trash2, PanelLeftClose, Share2, Upload, FileDown
} from 'lucide-react';
import { distros, apps, isAppAvailable, supportsFlatpakFallback, type DistroId } from '@/lib/data';
import { analytics } from '@/lib/analytics';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { DistroIcon } from '@/components/distro/DistroIcon';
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
    useFlatpakFallback,
    setUseFlatpakFallback,
    flatpakFallbackUnlockCount,
    hasFlatpakFallbackPackages,
    flatpakFallbackAppNames,
}: SidebarProps) {
    const [distroOpen, setDistroOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    const currentDistro = distros.find(d => d.id === selectedDistro);
    const distroColor = currentDistro?.color || 'var(--accent)';
    const distroOnColor = currentDistro?.onColor || '#ffffff';

    useEffect(() => {
        if (!distroOpen) return;
        const handleClickOutside = (e: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
                setDistroOpen(false);
            }
        };
        const handleKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                setDistroOpen(false);
                return;
            }
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                const options = Array.from(dropdownRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? []);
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
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleKey);
        window.addEventListener('resize', handleResize);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKey);
            window.removeEventListener('resize', handleResize);
        };
    }, [distroOpen]);

    if (collapsed) return null;

    const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Escape' || e.key === 'Enter') {
            e.preventDefault();
            e.currentTarget.blur();
        }
    };

    return (
        <aside
            className="sidebar-enter hidden lg:flex w-[340px] xl:w-[364px] shrink-0 fixed left-0 top-0 bottom-0 z-20 flex-col bg-[var(--bg-primary)] border-r border-[var(--border-primary)]/60"
        >
            <div className="px-5 pt-6 pb-4 flex items-start justify-between gap-2">
                <div className="flex items-center gap-3.5 min-w-0 group">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src="/tuxmate.png"
                        alt="TuxMate Logo"
                        className="w-14 h-14 object-contain shrink-0 transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3"
                    />
                    <div className="min-w-0">
                        <h1 className="text-[26px] font-extrabold tracking-tight text-[var(--text-primary)] leading-none">
                            TuxMate
                        </h1>
                        <p className="text-[10.5px] text-[var(--text-muted)] tracking-[0.14em] uppercase mt-2 font-medium leading-none">
                            Linux Bulk App Installer
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={onToggleCollapse}
                    className="mt-1 p-1.5 rounded-lg text-[var(--text-muted)]/70 hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-all duration-150 active:scale-95"
                    title="Collapse sidebar ([)"
                    aria-label="Collapse sidebar"
                >
                    <PanelLeftClose className="w-4 h-4" />
                </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-5 pb-4 flex flex-col gap-4 sidebar-scroll">
                <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border border-[var(--border-primary)] bg-transparent focus-within:border-[var(--accent)] focus-within:bg-[var(--bg-secondary)]/70 transition-all duration-200">
                    <Search className="w-4 h-4 text-[var(--text-muted)] opacity-55 shrink-0" />
                    <input
                        ref={searchInputRef}
                        type="text"
                        value={searchQuery}
                        onChange={(e) => onSearchChange(e.target.value)}
                        onKeyDown={handleSearchKeyDown}
                        placeholder="Search apps..."
                        aria-label="Search applications"
                        className="flex-1 min-w-0 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/50 outline-none"
                    />
                    {searchQuery ? (
                        <button
                            type="button"
                            onClick={() => onSearchChange('')}
                            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                            aria-label="Clear search"
                        >
                            <X className="w-3.5 h-3.5" />
                        </button>
                    ) : (
                        <kbd className="text-[10px] text-[var(--text-muted)]/50 border border-[var(--border-primary)] rounded px-1.5 py-0.5 font-mono">
                            /
                        </kbd>
                    )}
                </div>

                <div ref={dropdownRef} className="relative">
                    <div className="flex items-center justify-between mb-2 px-1">
                        <p className="text-[10px] uppercase tracking-[0.15em] text-[var(--text-muted)] font-semibold">
                            Distribution
                        </p>
                        <span className="text-[11px] font-mono text-[var(--text-muted)]/75">
                            {availableCount} available
                        </span>
                    </div>

                    <button
                        type="button"
                        onClick={() => setDistroOpen(prev => !prev)}
                        aria-expanded={distroOpen}
                        className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-secondary)]/55 hover:bg-[var(--bg-secondary)] transition-all duration-150 cursor-pointer active:scale-[0.99]"
                    >
                        <div
                            className="w-7 h-7 flex items-center justify-center shrink-0 rounded-lg transition-colors duration-200"
                            style={{ backgroundColor: `color-mix(in srgb, ${distroColor}, transparent 80%)` }}
                        >
                            <DistroIcon url={currentDistro?.iconUrl || ''} name={currentDistro?.name || ''} size={19} />
                        </div>
                        <span className="flex-1 text-left text-sm font-semibold text-[var(--text-primary)]">
                            {currentDistro?.name}
                        </span>
                        <ChevronDown className={`w-4 h-4 text-[var(--text-muted)] chevron-spring ${distroOpen ? 'rotate-180' : ''}`} />
                    </button>

                    {distroOpen && (
                        <div
                            role="listbox"
                            aria-label="Distributions"
                            className="absolute left-0 right-0 mt-2 py-1 max-h-[60vh] overflow-y-auto scrollbar-thin rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-primary)] shadow-2xl z-50 dropdown-spring"
                        >
                            {distros.map((distro, i) => {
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
                                        className={`w-full flex items-center gap-3 py-2.5 px-4 text-left transition-colors duration-100 ${
                                            active ? '' : 'hover:bg-[var(--bg-hover)]'
                                        }`}
                                        style={{
                                            animation: `distroItemSlide 0.25s cubic-bezier(0.16, 1, 0.3, 1) ${i * 20}ms both`,
                                            backgroundColor: active
                                                ? `color-mix(in srgb, ${distro.color}, transparent 84%)`
                                                : undefined,
                                        }}
                                    >
                                        <div className="w-5 h-5 flex items-center justify-center shrink-0">
                                            <DistroIcon url={distro.iconUrl} name={distro.name} size={18} />
                                        </div>
                                        <span className={`flex-1 text-sm ${
                                            active ? 'text-[var(--text-primary)] font-semibold' : 'text-[var(--text-secondary)]'
                                        }`}>
                                            {distro.name}
                                        </span>
                                        <span className="text-[11px] font-mono text-[var(--text-muted)]">
                                            {DISTRO_COUNTS[distro.id]}
                                        </span>
                                        {active ? (
                                            <Check className="w-4 h-4 shrink-0" style={{ color: distro.color }} strokeWidth={2.5} />
                                        ) : (
                                            <span className="w-4 shrink-0" />
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    {supportsFlatpakFallback(selectedDistro) && flatpakFallbackUnlockCount > 0 && (
                        <button
                            type="button"
                            role="switch"
                            aria-checked={useFlatpakFallback}
                            onClick={() => setUseFlatpakFallback(!useFlatpakFallback)}
                            className={`mt-2.5 w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl border text-left transition-all duration-150 cursor-pointer active:scale-[0.99] ${
                                useFlatpakFallback
                                    ? 'bg-[#4A90D9]/12 border-[#4A90D9]/40 text-[var(--text-primary)]'
                                    : 'bg-[var(--bg-secondary)]/35 border-[var(--border-primary)] text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]/70 hover:text-[var(--text-primary)]'
                            }`}
                            title={
                                hasFlatpakFallbackPackages && flatpakFallbackAppNames.length > 0
                                    ? `Flatpak fallback (${flatpakFallbackAppNames.length}): ${flatpakFallbackAppNames.join(', ')}`
                                    : 'Allow installing apps missing from native repos via Flathub'
                            }
                        >
                            <div className="flex items-center gap-2 min-w-0">
                                <DistroIcon url="/icons/distros/flatpak.svg" name="Flatpak" size={15} />
                                <span className="text-xs font-medium truncate">Flatpak fallback</span>
                                <span
                                    className={`text-[10.5px] font-mono px-1.5 py-px rounded shrink-0 ${
                                        useFlatpakFallback
                                            ? 'bg-[#4A90D9]/20 text-[var(--flatpak-text)]'
                                            : 'bg-[var(--bg-tertiary)] text-[var(--text-muted)]'
                                    }`}
                                >
                                    {useFlatpakFallback && hasFlatpakFallbackPackages
                                        ? `${flatpakFallbackAppNames.length} active`
                                        : `+${flatpakFallbackUnlockCount}`}
                                </span>
                            </div>

                            <span
                                className={`relative inline-flex h-[18px] w-8 shrink-0 items-center rounded-full transition-colors duration-200 ${
                                    useFlatpakFallback ? 'bg-[#4A90D9]' : 'bg-[var(--border-secondary)]'
                                }`}
                            >
                                <span
                                    className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform duration-200 ${
                                        useFlatpakFallback ? 'translate-x-[15px]' : 'translate-x-[2px]'
                                    }`}
                                />
                            </span>
                        </button>
                    )}
                </div>

                <div className="border-t border-[var(--border-primary)]/60 pt-3.5">
                    <div className="flex items-center justify-between mb-2 px-1">
                        <div className="flex items-center gap-2">
                            <Terminal className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                            <p className="text-[10px] uppercase tracking-[0.15em] text-[var(--text-muted)] font-semibold">
                                Command
                            </p>
                            {selectedCount > 0 && (
                                <span
                                    className="text-[11px] font-bold px-2 py-0.5 rounded-full checkbox-pop"
                                    style={{
                                        backgroundColor: `color-mix(in srgb, ${distroColor}, transparent 82%)`,
                                        color: `color-mix(in srgb, ${distroColor} 65%, var(--text-primary))`,
                                    }}
                                >
                                    {selectedCount}
                                </span>
                            )}
                        </div>

                        <div className="flex items-center gap-1">
                            <button
                                type="button"
                                onClick={onImportProfile}
                                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-all active:scale-95"
                                title="Import JSON profile"
                                aria-label="Import JSON profile"
                            >
                                <Upload className="w-3.5 h-3.5" />
                            </button>
                            <button
                                type="button"
                                onClick={onExportProfile}
                                disabled={selectedCount === 0}
                                className={`p-1.5 rounded-lg transition-all ${
                                    selectedCount === 0
                                        ? 'text-[var(--text-muted)]/35 cursor-not-allowed'
                                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] active:scale-95'
                                }`}
                                title="Export JSON profile"
                                aria-label="Export JSON profile"
                            >
                                <FileDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                                type="button"
                                onClick={onShareLink}
                                disabled={selectedCount === 0}
                                className={`p-1.5 rounded-lg transition-all ${
                                    selectedCount === 0
                                        ? 'text-[var(--text-muted)]/35 cursor-not-allowed'
                                        : linkCopied
                                            ? 'text-[var(--success-text)] bg-emerald-500/15'
                                            : activeShortcut === 's'
                                                ? 'bg-[var(--bg-hover)] text-[var(--text-primary)] scale-95'
                                                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] active:scale-95'
                                }`}
                                title="Copy shareable setup URL (s)"
                                aria-label="Copy shareable setup URL"
                            >
                                {linkCopied ? <Check className="w-3.5 h-3.5 check-draw" /> : <Share2 className="w-3.5 h-3.5" />}
                            </button>
                        </div>
                    </div>

                    <div
                        onClick={() => selectedCount > 0 && onOpenDrawer()}
                        className={`rounded-xl bg-[var(--bg-secondary)]/60 border border-[var(--border-primary)] overflow-hidden transition-all duration-150 ${
                            selectedCount > 0 ? 'cursor-pointer hover:bg-[var(--bg-secondary)] hover:border-[var(--border-secondary)] group' : ''
                        }`}
                    >
                        <div className="px-4 py-3.5">
                            {selectedCount > 0 ? (
                                <div className="flex items-start gap-2">
                                    {selectedDistro !== 'nix' && (
                                        <span className="text-xs font-mono font-bold shrink-0 mt-0.5 select-none opacity-75" style={{ color: distroColor }}>
                                            $
                                        </span>
                                    )}
                                    <code
                                        className="text-[12.5px] font-mono leading-[1.6] text-[var(--text-primary)] break-words"
                                        style={{
                                            display: '-webkit-box',
                                            WebkitLineClamp: 3,
                                            WebkitBoxOrient: 'vertical',
                                            overflow: 'hidden',
                                            overflowWrap: 'anywhere',
                                        }}
                                    >
                                        {command}
                                    </code>
                                </div>
                            ) : (
                                <p className="text-[13px] font-mono text-[var(--text-muted)]/55">
                                    Select apps to generate command...
                                </p>
                            )}
                        </div>

                        {selectedCount > 0 && (
                            <div className="px-4 py-2 bg-[var(--bg-tertiary)]/50 border-t border-[var(--border-primary)] flex items-center justify-center gap-1.5 text-[10.5px] text-[var(--text-muted)] group-hover:text-[var(--text-secondary)] transition-colors">
                                <Eye className="w-3 h-3" />
                                <span>Click for full preview</span>
                                <kbd className="ml-1 text-[9.5px] border border-[var(--border-primary)] rounded px-1.5 py-px font-mono opacity-65">
                                    p
                                </kbd>
                            </div>
                        )}
                    </div>
                </div>

                <div className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-2.5">
                        <button
                            type="button"
                            onClick={onCopy}
                            disabled={selectedCount === 0}
                            className={`flex items-center justify-center gap-2 py-3 rounded-xl text-[13.5px] font-semibold border transition-all duration-150 ${
                                selectedCount === 0
                                    ? 'opacity-35 cursor-not-allowed bg-[var(--bg-tertiary)] border-[var(--border-primary)] text-[var(--text-muted)]'
                                    : copied
                                        ? 'border-transparent shadow-md scale-[0.99]'
                                        : activeShortcut === 'y'
                                            ? 'bg-[var(--bg-hover)] border-[var(--border-secondary)] text-[var(--text-primary)] scale-[0.97]'
                                            : 'bg-[var(--bg-tertiary)] border-[var(--border-primary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] active:scale-[0.97]'
                            }`}
                            style={copied && selectedCount > 0 ? { backgroundColor: distroColor, color: distroOnColor } : undefined}
                            title="Copy command (y)"
                        >
                            {copied ? <Check className="w-4 h-4 check-draw" /> : <Copy className="w-4 h-4 opacity-70" />}
                            <span>{copied ? 'Copied!' : 'Copy'}</span>
                        </button>

                        <button
                            type="button"
                            onClick={onDownload}
                            disabled={selectedCount === 0}
                            className={`flex items-center justify-center gap-2 py-3 rounded-xl text-[13.5px] font-semibold border transition-all duration-150 ${
                                selectedCount === 0
                                    ? 'opacity-35 cursor-not-allowed bg-[var(--bg-tertiary)] border-[var(--border-primary)] text-[var(--text-muted)]'
                                    : activeShortcut === 'd'
                                        ? 'bg-[var(--bg-hover)] border-[var(--border-secondary)] text-[var(--text-primary)] scale-[0.97]'
                                        : 'bg-[var(--bg-tertiary)] border-[var(--border-primary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] active:scale-[0.97]'
                            }`}
                            title="Download script (d)"
                        >
                            <Download className="w-4 h-4 opacity-70" />
                            <span>Download</span>
                        </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                        <button
                            type="button"
                            onClick={onOpenDrawer}
                            disabled={selectedCount === 0}
                            className={`flex items-center justify-center gap-2 py-3 rounded-xl text-[13.5px] font-semibold border transition-all duration-150 ${
                                selectedCount === 0
                                    ? 'opacity-35 cursor-not-allowed bg-[var(--bg-tertiary)] border-[var(--border-primary)] text-[var(--text-muted)]'
                                    : 'border-transparent shadow-md hover:brightness-110 active:scale-[0.97]'
                            }`}
                            style={selectedCount > 0 ? { backgroundColor: distroColor, color: distroOnColor } : undefined}
                            title="Inspect command & full script (p)"
                        >
                            <Eye className="w-4 h-4" />
                            <span>Preview</span>
                        </button>

                        <button
                            type="button"
                            onClick={clearAll}
                            disabled={selectedCount === 0}
                            className={`flex items-center justify-center gap-2 py-3 rounded-xl text-[13.5px] font-semibold border transition-all duration-150 ${
                                selectedCount === 0
                                    ? 'opacity-35 cursor-not-allowed bg-[var(--bg-tertiary)] border-[var(--border-primary)] text-[var(--text-muted)]'
                                    : activeShortcut === 'c'
                                        ? 'bg-red-500/20 border-red-500/30 text-red-400 scale-[0.97]'
                                        : 'bg-[var(--bg-tertiary)] border-[var(--border-primary)] text-[var(--text-secondary)] hover:text-red-400 hover:border-red-500/30 hover:bg-red-500/10 active:scale-[0.97]'
                            }`}
                            title="Clear all selections (c)"
                        >
                            <Trash2 className="w-4 h-4 opacity-70" />
                            <span>Clear All</span>
                        </button>
                    </div>
                </div>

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
                    hasFlatpakFallbackPackages={hasFlatpakFallbackPackages}
                    flatpakFallbackAppNames={flatpakFallbackAppNames}
                    compact
                />
            </div>

            <div className="px-5 py-3.5 border-t border-[var(--border-primary)]/60 flex items-center justify-between">
                <ThemeToggle />

                <div className="flex items-center gap-1">
                    <GitHubLink iconOnly />
                    <ContributeLink iconOnly />
                    <div className="ml-1">
                        <HowItWorks onOpen={onHelpOpen} />
                    </div>
                </div>
            </div>
        </aside>
    );
}
