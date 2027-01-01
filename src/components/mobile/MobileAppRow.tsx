'use client';

import { memo } from 'react';
import { Check, Info } from 'lucide-react';
import { getIconUrl, getUniversalTarget, type AppData, type DistroId } from '@/lib/data';
import { isAurPackage } from '@/lib/aur';
import { isRpmFusionPackage } from '@/lib/rpmFusion';
import { isUnfreePackage } from '@/lib/nixUnfree';
import { isChimeraUserPackage } from '@/lib/chimeraUser';
import { AppIcon } from '@/components/app/AppIcon';

interface MobileAppRowProps {
    app: AppData;
    isSelected: boolean;
    isAvailable: boolean;
    isFlatpakFallback: boolean;
    useFlatpakFallback: boolean;
    selectedDistro: DistroId;
    categoryColor: string;
    priority?: boolean;
    isVerified: boolean;
    verificationSource: 'flathub' | 'snap' | null;
    onToggle: () => void;
    onInspectUnavailable: (app: AppData) => void;
}

export const MobileAppRow = memo(function MobileAppRow({
    app,
    isSelected,
    isAvailable,
    isFlatpakFallback,
    selectedDistro,
    categoryColor,
    priority = false,
    isVerified,
    verificationSource,
    onToggle,
    onInspectUnavailable,
}: MobileAppRowProps) {
    const nativeTarget = app.targets[selectedDistro];
    const isAur = selectedDistro === 'arch' && !!nativeTarget && isAurPackage(nativeTarget);
    const isRpmFusion = selectedDistro === 'fedora' && !!nativeTarget && isRpmFusionPackage(nativeTarget);
    const isNixUnfree = selectedDistro === 'nix' && !!nativeTarget && isUnfreePackage(nativeTarget);
    const isChimeraUser = selectedDistro === 'chimera' && !!nativeTarget && isChimeraUserPackage(nativeTarget);

    const universalTarget = !isFlatpakFallback ? getUniversalTarget(app, selectedDistro) : null;

    const accentColor = isAur
        ? 'var(--aur-text)'
        : isRpmFusion
            ? 'var(--rpmf-text)'
            : isFlatpakFallback
                ? 'var(--flatpak-text)'
                : categoryColor;

    let sourceTag: { label: string; className: string } | null = null;
    if (isAur) sourceTag = { label: 'aur', className: 'text-[var(--aur-text)]' };
    else if (isRpmFusion) sourceTag = { label: 'rpmf', className: 'text-[var(--rpmf-text)]' };
    else if (isFlatpakFallback) sourceTag = { label: 'flatpak', className: 'text-[var(--flatpak-text)]' };
    else if (isNixUnfree) sourceTag = { label: 'unfree', className: 'text-[var(--warn-text)]' };
    else if (isChimeraUser) sourceTag = { label: 'user', className: 'text-[var(--chimera-text)]' };
    else if (universalTarget === 'npm') sourceTag = { label: 'npm', className: 'text-[var(--npm-text)]' };
    else if (universalTarget === 'script') sourceTag = { label: 'script', className: 'text-[var(--warn-text)]' };

    return (
        <button
            type="button"
            role={isAvailable ? 'checkbox' : undefined}
            aria-checked={isAvailable ? isSelected : undefined}
            aria-label={
                isAvailable
                    ? `${app.name}${isFlatpakFallback ? ' (Flatpak fallback)' : ''}`
                    : `${app.name} unavailable, tap for details`
            }
            onClick={() => {
                if (isAvailable) onToggle();
                else onInspectUnavailable(app);
            }}
            className="w-full min-h-[58px] py-2.5 px-0.5 flex items-center gap-3 text-left select-none pressable-row"
        >
            <div className={`w-[26px] h-[26px] flex items-center justify-center shrink-0 transition-[opacity,filter] duration-200 ease-[var(--ease-out)] ${!isAvailable ? 'grayscale opacity-35' : ''}`}>
                <AppIcon url={getIconUrl(app.icon, app.id)} name={app.name} priority={priority} />
            </div>

            <div className="flex-1 min-w-0">
                <div className="flex items-baseline gap-1.5 min-w-0">
                    <span
                        className={`text-[15px] leading-snug truncate ${
                            !isAvailable
                                ? 'text-[var(--text-subtle)] font-medium'
                                : isSelected
                                    ? 'text-[var(--text-primary)] font-semibold'
                                    : 'text-[var(--text-primary)] font-medium'
                        }`}
                    >
                        {app.name}
                    </span>

                    {sourceTag && (
                        <span className={`font-mono text-[10.5px] font-semibold shrink-0 animate-tag-in ${sourceTag.className}`}>
                            {sourceTag.label}
                        </span>
                    )}

                    {isVerified && verificationSource && (
                        <svg
                            className="w-3.5 h-3.5 shrink-0 self-center opacity-85"
                            viewBox="0 0 24 24"
                            fill={verificationSource === 'flathub' ? '#4A90D9' : '#82BEA0'}
                            aria-hidden="true"
                        >
                            <path d="M23 12l-2.44-2.79.34-3.69-3.61-.82-1.89-3.2L12 2.96 8.6 1.5 6.71 4.69 3.1 5.5l.34 3.7L1 12l2.44 2.79-.34 3.7 3.61.82 1.89 3.2 3.4-1.47 3.4 1.46 1.89-3.19 3.61-.82-.34-3.69L23 12m-12.91 4.72l-3.8-3.81 1.48-1.48 2.32 2.33 5.85-5.87 1.48 1.48-7.33 7.35z" />
                        </svg>
                    )}
                </div>

                <p className={`block text-[12.2px] leading-snug truncate mt-0.5 ${
                    !isAvailable ? 'text-[var(--text-subtle)]' : 'text-[var(--text-muted)]'
                }`}>
                    {app.description}
                </p>
            </div>

            {isAvailable ? (
                <span
                    aria-hidden="true"
                    className={`w-[22px] h-[22px] rounded-[6px] border-[1.8px] flex items-center justify-center shrink-0 transition-[transform,background-color,border-color] duration-150 ease-[var(--ease-out)] ${
                        isSelected ? 'checkbox-pop' : 'border-[var(--border-secondary)]'
                    }`}
                    style={
                        isSelected
                            ? { borderColor: accentColor, backgroundColor: accentColor }
                            : undefined
                    }
                >
                    {isSelected && <Check className="w-3.5 h-3.5 text-[var(--check-fg)] check-draw" strokeWidth={3.2} />}
                </span>
            ) : (
                <span
                    aria-hidden="true"
                    className="w-[22px] h-[22px] flex items-center justify-center shrink-0 text-[var(--text-subtle)]"
                >
                    <Info className="w-4 h-4" />
                </span>
            )}
        </button>
    );
});
