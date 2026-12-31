'use client';

import { AlertTriangle } from 'lucide-react';
import type { NixOutputMode } from '@/lib/scripts';

interface DistroRepoOptionsProps {
    distroId: string;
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
    nixMode?: NixOutputMode;
    setNixMode?: (mode: NixOutputMode) => void;
    hasFlatpakFallbackPackages?: boolean;
    flatpakFallbackAppNames?: string[];
    compact?: boolean;
}

const NIX_MODES: ReadonlyArray<{ id: NixOutputMode; label: string; hint: string }> = [
    { id: 'nixos', label: 'NixOS', hint: 'Uses environment.systemPackages and NixOS service modules.' },
    { id: 'home-manager', label: 'Home Mgr', hint: 'Uses home.packages; system daemons stay noted for configuration.nix.' },
    { id: 'shell', label: 'nix shell', hint: 'Try selected packages temporarily without editing your config.' },
];

const AUR_HELPERS = ['yay', 'paru'] as const;

export function DistroRepoOptions({
    distroId,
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
    nixMode = 'nixos',
    setNixMode,
    hasFlatpakFallbackPackages = false,
    flatpakFallbackAppNames = [],
    compact = false,
}: DistroRepoOptionsProps) {
    const showAur = distroId === 'arch' && hasAurPackages;
    const showRpmFusion = distroId === 'fedora' && hasRpmFusionPackages;
    const showNixModes = distroId === 'nix' && Boolean(setNixMode);
    const showUnfree = distroId === 'nix' && hasUnfreePackages;
    const showFlatpakFallback = !compact && hasFlatpakFallbackPackages && flatpakFallbackAppNames.length > 0;

    if (!showAur && !showRpmFusion && !showNixModes && !showUnfree && !showFlatpakFallback) return null;

    const currentNixIndex = Math.max(0, NIX_MODES.findIndex(m => m.id === nixMode));
    const currentNixHint = NIX_MODES[currentNixIndex]?.hint;
    const currentAurIndex = selectedHelper === 'paru' ? 1 : 0;

    return (
        <div className={compact ? 'pt-3.5 border-t border-[var(--border-primary)] space-y-3 animate-item-reveal' : 'space-y-3 animate-item-reveal'}>
            {showAur && (
                <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                            <span className="text-[12.5px] font-semibold text-[var(--text-muted)]">AUR helper</span>
                            {!compact && (
                                <p className="text-[11.5px] text-[var(--text-subtle)] truncate mt-0.5" title={aurAppNames.join(', ')}>
                                    {aurAppNames.join(', ')}
                                </p>
                            )}
                        </div>
                        <div role="group" aria-label="AUR helper" className="relative grid grid-cols-2 p-[3px] rounded-[8px] bg-[var(--bg-well)] border border-[var(--border-primary)] w-[138px] shrink-0">
                            <span
                                aria-hidden="true"
                                className="pointer-events-none absolute top-[3px] bottom-[3px] left-[3px] w-[calc(50%-3px)] rounded-[5px] bg-[var(--bg-tertiary)] border border-[var(--border-secondary)]/50 shadow-xs drawer-tab-indicator"
                                style={{
                                    transform: `translateX(${currentAurIndex * 100}%)`,
                                    transition: 'transform 220ms var(--ease-out)',
                                }}
                            />
                            {AUR_HELPERS.map((helper) => {
                                const active = selectedHelper === helper;
                                return (
                                    <button
                                        key={helper}
                                        type="button"
                                        aria-pressed={active}
                                        onClick={() => setSelectedHelper(helper)}
                                        className={`relative z-10 py-1 px-2 rounded-[5px] font-mono text-[12px] pressable cursor-pointer ${
                                            active
                                                ? 'text-[var(--text-primary)] font-semibold'
                                                : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                                        }`}
                                    >
                                        {helper}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <label className="flex items-center justify-between gap-2 cursor-pointer select-none">
                        <span className="text-[12.5px] text-[var(--text-secondary)]">
                            Install {selectedHelper} if missing
                        </span>
                        <input
                            type="checkbox"
                            checked={!hasYayInstalled}
                            onChange={(e) => setHasYayInstalled(!e.target.checked)}
                            className="h-4 w-4 accent-[var(--aur-text)] rounded cursor-pointer"
                        />
                    </label>
                </div>
            )}

            {showNixModes && setNixMode && (
                <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-[12.5px] font-semibold text-[var(--text-muted)]">Nix output</span>
                        {showUnfree && (
                            <span className="font-mono text-[11px] text-[var(--warn-text)]" title={unfreeAppNames.join(', ')}>
                                {unfreeAppNames.length} unfree
                            </span>
                        )}
                    </div>
                    <div role="group" aria-label="Nix output mode" className="relative grid grid-cols-3 p-[3px] rounded-[8px] bg-[var(--bg-well)] border border-[var(--border-primary)]">
                        <span
                            aria-hidden="true"
                            className="pointer-events-none absolute top-[3px] bottom-[3px] left-[3px] w-[calc((100%-6px)/3)] rounded-[5px] bg-[var(--bg-tertiary)] border border-[var(--border-secondary)]/50 shadow-xs drawer-tab-indicator"
                            style={{
                                transform: `translateX(${currentNixIndex * 100}%)`,
                                transition: 'transform 240ms var(--ease-out)',
                            }}
                        />
                        {NIX_MODES.map((m) => {
                            const active = nixMode === m.id;
                            return (
                                <button
                                    key={m.id}
                                    type="button"
                                    aria-pressed={active}
                                    onClick={() => setNixMode(m.id)}
                                    className={`relative z-10 py-1.5 px-1.5 rounded-[5px] font-mono text-[11.5px] pressable cursor-pointer truncate ${
                                        active
                                            ? 'text-[var(--text-primary)] font-semibold'
                                            : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                                    }`}
                                >
                                    {m.label}
                                </button>
                            );
                        })}
                    </div>
                    {currentNixHint && (
                        <p key={nixMode} className="text-[11.5px] text-[var(--text-muted)] leading-snug animate-mobile-tab">
                            {currentNixHint}
                        </p>
                    )}
                </div>
            )}

            {showRpmFusion && (
                <button
                    type="button"
                    role="switch"
                    aria-checked={!hasRpmFusionInstalled}
                    onClick={() => setHasRpmFusionInstalled(!hasRpmFusionInstalled)}
                    title={`RPM Fusion (${rpmFusionAppNames.length}): ${rpmFusionAppNames.join(', ')}`}
                    className="w-full flex items-center justify-between gap-3 py-1 text-left cursor-pointer group pressable-row"
                >
                    <div className="min-w-0">
                        <div className="flex items-baseline gap-2">
                            <span className="text-[13px] font-medium text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] transition-colors">
                                Setup RPM Fusion
                            </span>
                            <span className="font-mono text-[11.5px] text-[var(--rpmf-text)]">
                                {rpmFusionAppNames.length}
                            </span>
                        </div>
                        {!compact && (
                            <p className="text-[11.5px] text-[var(--text-muted)] truncate mt-0.5">
                                {rpmFusionAppNames.join(', ')}
                            </p>
                        )}
                    </div>
                    <span
                        className={`relative inline-flex h-[19px] w-[34px] shrink-0 items-center rounded-full transition-colors duration-200 ${
                            !hasRpmFusionInstalled ? 'bg-[var(--rpmf-text)]' : 'bg-[var(--bg-tertiary)] border border-[var(--border-secondary)]'
                        }`}
                    >
                        <span
                            className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs switch-thumb ${
                                !hasRpmFusionInstalled ? 'translate-x-[17px]' : 'translate-x-[2px]'
                            }`}
                        />
                    </span>
                </button>
            )}

            {showFlatpakFallback && (
                <div
                    className="flex items-baseline gap-2 text-[12px] min-w-0"
                    title={`Installs Flatpak + Flathub if missing: ${flatpakFallbackAppNames.join(', ')}`}
                >
                    <span className="font-medium text-[var(--flatpak-text)] shrink-0">
                        Flatpak fallback ({flatpakFallbackAppNames.length})
                    </span>
                    <span className="text-[var(--text-muted)] truncate">
                        {flatpakFallbackAppNames.join(', ')}
                    </span>
                </div>
            )}

            {showUnfree && (!showNixModes || !compact) && (
                <div className="flex items-start gap-2 text-[12px] leading-relaxed">
                    <AlertTriangle className="w-3.5 h-3.5 text-[var(--warn-text)] mt-0.5 shrink-0" />
                    <p className="text-[var(--text-muted)]">
                        <span className="font-medium text-[var(--warn-text)]">Unfree:</span>{' '}
                        {unfreeAppNames.join(', ')} require{' '}
                        <code className="font-mono text-[11px] text-[var(--text-primary)]">
                            allowUnfree = true
                        </code>
                    </p>
                </div>
            )}
        </div>
    );
}
