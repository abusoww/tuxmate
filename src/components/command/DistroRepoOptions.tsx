'use client';

import { AlertTriangle } from 'lucide-react';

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
    hasFlatpakFallbackPackages?: boolean;
    flatpakFallbackAppNames?: string[];
    compact?: boolean;
}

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
    hasFlatpakFallbackPackages = false,
    flatpakFallbackAppNames = [],
    compact = false,
}: DistroRepoOptionsProps) {
    const showAur = distroId === 'arch' && hasAurPackages;
    const showRpmFusion = distroId === 'fedora' && hasRpmFusionPackages;
    const showUnfree = distroId === 'nix' && hasUnfreePackages;
    const showFlatpakFallback = hasFlatpakFallbackPackages && flatpakFallbackAppNames.length > 0;

    if (!showAur && !showRpmFusion && !showUnfree && !showFlatpakFallback) return null;

    return (
        <div className={compact ? 'space-y-2.5' : 'space-y-3'}>
            {showAur && (
                <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)]/65 border border-[#1793d1]/30 space-y-2.5 dropdown-spring">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#38a8e0]">
                            AUR Helper · {aurAppNames.length} pkg{aurAppNames.length !== 1 ? 's' : ''}
                        </span>
                        <span className="text-[11px] text-[var(--text-muted)] truncate max-w-[140px]" title={aurAppNames.join(', ')}>
                            {aurAppNames.join(', ')}
                        </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                        {(['yay', 'paru'] as const).map((helper, idx) => {
                            const active = selectedHelper === helper;
                            return (
                                <button
                                    key={helper}
                                    type="button"
                                    onClick={() => setSelectedHelper(helper)}
                                    className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all duration-150 flex items-center justify-between border active:scale-[0.97] ${
                                        active
                                            ? 'bg-[#1793d1] text-white border-[#1793d1] shadow-xs'
                                            : 'bg-[var(--bg-tertiary)] text-[var(--text-secondary)] border-[var(--border-primary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                                    }`}
                                >
                                    <span className="font-mono">{helper}</span>
                                    <span className="text-[10px] font-mono opacity-65">{idx + 1}</span>
                                </button>
                            );
                        })}
                    </div>

                    <label className="flex items-center justify-between gap-2 pt-0.5 cursor-pointer select-none">
                        <span className="text-xs text-[var(--text-secondary)]">
                            Install {selectedHelper} if missing
                        </span>
                        <input
                            type="checkbox"
                            checked={!hasYayInstalled}
                            onChange={(e) => setHasYayInstalled(!e.target.checked)}
                            className="h-4 w-4 accent-[#1793d1] rounded cursor-pointer"
                        />
                    </label>
                </div>
            )}

            {showRpmFusion && (
                <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)]/65 border border-[#51a2da]/30 space-y-2.5 dropdown-spring">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#6cb4e8]">
                            RPM Fusion · {rpmFusionAppNames.length} pkg{rpmFusionAppNames.length !== 1 ? 's' : ''}
                        </span>
                        <span className="text-[11px] text-[var(--text-muted)] truncate max-w-[140px]" title={rpmFusionAppNames.join(', ')}>
                            {rpmFusionAppNames.join(', ')}
                        </span>
                    </div>

                    <label className="flex items-center justify-between gap-2 cursor-pointer select-none">
                        <span className="text-xs text-[var(--text-secondary)]">
                            Prepend RPM Fusion setup
                        </span>
                        <input
                            type="checkbox"
                            checked={!hasRpmFusionInstalled}
                            onChange={(e) => setHasRpmFusionInstalled(!e.target.checked)}
                            className="h-4 w-4 accent-[#51a2da] rounded cursor-pointer"
                        />
                    </label>
                </div>
            )}

            {showFlatpakFallback && (
                <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)]/65 border border-[#4A90D9]/30 space-y-1.5 dropdown-spring">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#64a8eb]">
                            Flatpak Fallback · {flatpakFallbackAppNames.length} app{flatpakFallbackAppNames.length !== 1 ? 's' : ''}
                        </span>
                        <span
                            className="text-[11px] text-[var(--text-muted)] truncate max-w-[140px]"
                            title={flatpakFallbackAppNames.join(', ')}
                        >
                            {flatpakFallbackAppNames.join(', ')}
                        </span>
                    </div>
                    <p className="text-[11.5px] text-[var(--text-muted)] leading-snug">
                        Installs Flatpak if missing, configures Flathub, then installs fallback apps.
                    </p>
                </div>
            )}

            {showUnfree && (
                <div className="p-3.5 rounded-xl bg-amber-500/8 border border-amber-500/25 dropdown-spring">
                    <div className="flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
                        <div className="text-xs leading-relaxed">
                            <p className="font-semibold text-amber-400">Unfree Packages ({unfreeAppNames.length})</p>
                            <p className="text-[var(--text-muted)] mt-0.5">
                                {unfreeAppNames.join(', ')} require{' '}
                                <code className="px-1.5 py-0.5 rounded bg-[var(--bg-tertiary)] font-mono text-[10.5px] text-[var(--text-primary)]">
                                    allowUnfree = true
                                </code>
                            </p>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
