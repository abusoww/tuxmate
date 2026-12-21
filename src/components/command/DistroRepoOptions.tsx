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
    const showFlatpakFallback = !compact && hasFlatpakFallbackPackages && flatpakFallbackAppNames.length > 0;

    if (!showAur && !showRpmFusion && !showUnfree && !showFlatpakFallback) return null;

    return (
        <div className={compact ? 'space-y-2.5' : 'space-y-3'}>
            {showAur && (
                <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)]/65 border border-[#1793d1]/30 space-y-2.5 dropdown-spring">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--aur-text)]">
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
                <button
                    type="button"
                    role="switch"
                    aria-checked={!hasRpmFusionInstalled}
                    onClick={() => setHasRpmFusionInstalled(!hasRpmFusionInstalled)}
                    title={`RPM Fusion (${rpmFusionAppNames.length}): ${rpmFusionAppNames.join(', ')}`}
                    className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl border text-left transition-all duration-150 cursor-pointer active:scale-[0.99] dropdown-spring ${
                        !hasRpmFusionInstalled
                            ? 'bg-[#51a2da]/12 border-[#51a2da]/40 text-[var(--text-primary)]'
                            : 'bg-[var(--bg-secondary)]/35 border-[var(--border-primary)] text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]/70 hover:text-[var(--text-primary)]'
                    }`}
                >
                    <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs font-medium truncate">RPM Fusion setup</span>
                        <span
                            className={`text-[10.5px] font-mono px-1.5 py-px rounded shrink-0 ${
                                !hasRpmFusionInstalled
                                    ? 'bg-[#51a2da]/20 text-[var(--rpmf-text)]'
                                    : 'bg-[var(--bg-tertiary)] text-[var(--text-muted)]'
                            }`}
                        >
                            {rpmFusionAppNames.length}
                        </span>
                        {!compact && (
                            <span className="text-[11px] text-[var(--text-muted)] truncate">
                                {rpmFusionAppNames.join(', ')}
                            </span>
                        )}
                    </div>
                    <span
                        className={`relative inline-flex h-[18px] w-8 shrink-0 items-center rounded-full transition-colors duration-200 ${
                            !hasRpmFusionInstalled ? 'bg-[#51a2da]' : 'bg-[var(--border-secondary)]'
                        }`}
                    >
                        <span
                            className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform duration-200 ${
                                !hasRpmFusionInstalled ? 'translate-x-[15px]' : 'translate-x-[2px]'
                            }`}
                        />
                    </span>
                </button>
            )}

            {showFlatpakFallback && (
                <div
                    className="px-3 py-2 rounded-xl bg-[var(--bg-secondary)]/45 border border-[#4A90D9]/30 flex items-center gap-2 min-w-0 dropdown-spring"
                    title={`Installs Flatpak + Flathub if missing: ${flatpakFallbackAppNames.join(', ')}`}
                >
                    <span className="text-xs font-medium text-[var(--flatpak-text)] shrink-0">Flatpak fallback</span>
                    <span className="text-[10.5px] font-mono px-1.5 py-px rounded bg-[#4A90D9]/20 text-[var(--flatpak-text)] shrink-0">
                        {flatpakFallbackAppNames.length}
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)] truncate">
                        {flatpakFallbackAppNames.join(', ')}
                    </span>
                </div>
            )}

            {showUnfree && (
                <div className="p-3.5 rounded-xl bg-amber-500/8 border border-amber-500/25 dropdown-spring">
                    <div className="flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-[var(--warn-text)] mt-0.5 shrink-0" />
                        <div className="text-xs leading-relaxed">
                            <p className="font-semibold text-[var(--warn-text)]">Unfree Packages ({unfreeAppNames.length})</p>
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
