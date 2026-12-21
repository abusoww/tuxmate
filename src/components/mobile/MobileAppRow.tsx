'use client';

import { memo } from 'react';
import { Check, Info } from 'lucide-react';
import { getIconUrl, getUniversalTarget, supportsFlatpakFallback, type AppData, type DistroId } from '@/lib/data';
import { isAurPackage } from '@/lib/aur';
import { isRpmFusionPackage } from '@/lib/rpmFusion';
import { isUnfreePackage } from '@/lib/nixUnfree';
import { AppIcon } from '@/components/app/AppIcon';

interface MobileAppRowProps {
    app: AppData;
    isSelected: boolean;
    isAvailable: boolean;
    isFlatpakFallback: boolean;
    useFlatpakFallback: boolean;
    selectedDistro: DistroId;
    categoryColor: string;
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
    useFlatpakFallback,
    selectedDistro,
    categoryColor,
    isVerified,
    verificationSource,
    onToggle,
    onInspectUnavailable,
}: MobileAppRowProps) {
    const nativeTarget = app.targets[selectedDistro];
    const isAur = selectedDistro === 'arch' && !!nativeTarget && isAurPackage(nativeTarget);
    const isRpmFusion = selectedDistro === 'fedora' && !!nativeTarget && isRpmFusionPackage(nativeTarget);
    const isNixUnfree = selectedDistro === 'nix' && !!nativeTarget && isUnfreePackage(nativeTarget);

    const universalTarget = !isFlatpakFallback ? getUniversalTarget(app, selectedDistro) : null;

    const canUnlockViaFlatpak =
        !isAvailable &&
        supportsFlatpakFallback(selectedDistro) &&
        !useFlatpakFallback &&
        Boolean(app.targets.flatpak);

    const accentColor = isAur
        ? '#1793d1'
        : isRpmFusion
            ? '#51a2da'
            : isFlatpakFallback
                ? '#4A90D9'
                : categoryColor;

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
            className={`relative w-full min-h-[60px] px-3.5 py-2.5 flex items-center gap-3 text-left select-none transition-[transform,background-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] ${
                !isAvailable ? 'opacity-65 active:bg-[var(--bg-hover)]/40' : 'active:bg-[var(--bg-hover)]/45'
            }`}
            style={{
                backgroundColor: isSelected
                    ? `color-mix(in srgb, ${accentColor}, transparent 90%)`
                    : undefined,
            }}
        >
            <span
                aria-hidden="true"
                className={`absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full transition-[opacity,transform] duration-250 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                    isSelected ? 'opacity-100 scale-y-100' : 'opacity-0 scale-y-40'
                }`}
                style={{ backgroundColor: accentColor }}
            />

            <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border transition-[background-color,border-color,transform] duration-200 ${
                    isSelected ? 'animate-mobile-icon-pop' : ''
                }`}
                style={{
                    backgroundColor: isSelected
                        ? `color-mix(in srgb, ${accentColor}, transparent 85%)`
                        : 'color-mix(in srgb, var(--bg-tertiary), transparent 20%)',
                    borderColor: isSelected
                        ? `color-mix(in srgb, ${accentColor}, transparent 65%)`
                        : 'color-mix(in srgb, var(--border-primary), transparent 35%)',
                }}
            >
                <AppIcon url={getIconUrl(app.icon, app.id)} name={app.name} />
            </div>

            <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                    <span
                        className={`text-[15px] font-semibold leading-tight truncate ${
                            !isAvailable
                                ? 'text-[var(--text-secondary)]'
                                : 'text-[var(--text-primary)]'
                        }`}
                    >
                        {app.name}
                    </span>

                    {isAur && (
                        <span className="px-1.5 py-px text-[9px] font-mono font-bold uppercase rounded bg-[#1793d1]/15 text-[var(--aur-text)] border border-[#1793d1]/35 shrink-0">
                            AUR
                        </span>
                    )}

                    {isRpmFusion && (
                        <span className="px-1.5 py-px text-[9px] font-mono font-bold uppercase rounded bg-[#51a2da]/15 text-[var(--rpmf-text)] border border-[#51a2da]/35 shrink-0">
                            RPMF
                        </span>
                    )}

                    {isFlatpakFallback && (
                        <span className="px-1.5 py-px text-[9px] font-mono font-bold uppercase rounded bg-[#4A90D9]/15 text-[var(--flatpak-text)] border border-[#4A90D9]/35 shrink-0">
                            FLATPAK
                        </span>
                    )}

                    {isNixUnfree && (
                        <span className="px-1.5 py-px text-[9px] font-mono font-bold uppercase rounded bg-amber-500/15 text-[var(--warn-text)] border border-amber-500/30 shrink-0">
                            UNFREE
                        </span>
                    )}

                    {isVerified && verificationSource && (
                        <svg
                            className="w-3.5 h-3.5 shrink-0 opacity-90"
                            viewBox="0 0 24 24"
                            fill={verificationSource === 'flathub' ? '#4A90D9' : '#82BEA0'}
                            aria-hidden="true"
                        >
                            <path d="M23 12l-2.44-2.79.34-3.69-3.61-.82-1.89-3.2L12 2.96 8.6 1.5 6.71 4.69 3.1 5.5l.34 3.7L1 12l2.44 2.79-.34 3.7 3.61.82 1.89 3.2 3.4-1.47 3.4 1.46 1.89-3.19 3.61-.82-.34-3.69L23 12m-12.91 4.72l-3.8-3.81 1.48-1.48 2.32 2.33 5.85-5.87 1.48 1.48-7.33 7.35z" />
                        </svg>
                    )}

                    {universalTarget && (
                        <span
                            className="px-1.5 py-px text-[9px] font-mono font-bold uppercase rounded border opacity-85 shrink-0"
                            style={{ color: categoryColor, borderColor: categoryColor }}
                        >
                            {universalTarget}
                        </span>
                    )}
                </div>

                <p className="text-[12.5px] leading-snug text-[var(--text-muted)] truncate mt-0.5">
                    {app.description}
                </p>
            </div>

            {isAvailable ? (
                <span
                    aria-hidden="true"
                    className={`w-[22px] h-[22px] rounded-[7px] border-2 flex items-center justify-center shrink-0 transition-all duration-150 ${
                        isSelected ? 'checkbox-pop' : ''
                    }`}
                    style={{
                        borderColor:
                            isSelected || isAur || isRpmFusion || isFlatpakFallback
                                ? accentColor
                                : 'var(--border-secondary)',
                        backgroundColor: isSelected ? accentColor : 'transparent',
                    }}
                >
                    {isSelected && <Check className="w-3.5 h-3.5 text-white check-draw" strokeWidth={3} />}
                </span>
            ) : (
                <span
                    aria-hidden="true"
                    className={`inline-flex items-center gap-1 shrink-0 rounded-full text-[10.5px] font-semibold ${
                        canUnlockViaFlatpak
                            ? 'px-2 py-1 bg-[#4A90D9]/18 text-[var(--flatpak-text)] border border-[#4A90D9]/45'
                            : 'w-7 h-7 justify-center bg-[var(--bg-tertiary)] text-[var(--text-muted)]'
                    }`}
                >
                    {canUnlockViaFlatpak ? (
                        <span>+Flatpak</span>
                    ) : (
                        <Info className="w-3.5 h-3.5" />
                    )}
                </span>
            )}
        </button>
    );
});
