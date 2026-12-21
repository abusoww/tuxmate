'use client';

import { memo } from 'react';
import { Check } from 'lucide-react';
import { getIconUrl, getUniversalTarget, type DistroId, type AppData } from '@/lib/data';
import { isAurPackage } from '@/lib/aur';
import { isRpmFusionPackage } from '@/lib/rpmFusion';
import { isUnfreePackage } from '@/lib/nixUnfree';
import { buildAppDescriptionTooltip, buildUnavailableTooltip } from '@/lib/tooltips';
import { AppIcon } from './AppIcon';
import { CATEGORY_COLOR_MAP } from './CategoryHeader';

interface AppItemProps {
    app: AppData;
    isSelected: boolean;
    isAvailable: boolean;
    isFlatpakFallback?: boolean;
    useFlatpakFallback?: boolean;
    isFocused: boolean;
    isTabStop: boolean;
    selectedDistro: DistroId;
    onToggle: () => void;
    onTooltipEnter: (t: string, e: React.SyntheticEvent<HTMLElement>) => void;
    onTooltipLeave: () => void;
    onFocus?: (fromKeyboard?: boolean) => void;
    color?: string;
    isVerified?: boolean;
    verificationSource?: 'flathub' | 'snap' | null;
}

export const AppItem = memo(function AppItem({
    app,
    isSelected,
    isAvailable,
    isFlatpakFallback = false,
    useFlatpakFallback = false,
    isFocused,
    isTabStop,
    selectedDistro,
    onToggle,
    onTooltipEnter,
    onTooltipLeave,
    onFocus,
    color = 'gray',
    isVerified = false,
    verificationSource = null,
}: AppItemProps) {
    const nativeTarget = app.targets[selectedDistro];
    const isAur = selectedDistro === 'arch' && !!nativeTarget && isAurPackage(nativeTarget);
    const isRpmFusion = selectedDistro === 'fedora' && !!nativeTarget && isRpmFusionPackage(nativeTarget);
    const isNixUnfree = selectedDistro === 'nix' && !!nativeTarget && isUnfreePackage(nativeTarget);

    const universalTarget = !isFlatpakFallback ? getUniversalTarget(app, selectedDistro) : null;

    const showUniversalTooltip = (e: React.SyntheticEvent<HTMLElement>) => {
        e.stopPropagation();
        if (!universalTarget) return;
        const cmd = universalTarget === 'npm' ? `npm install -g ${app.targets.npm}` : app.targets.script;
        onTooltipEnter(
            cmd
                ? `Installed via **${universalTarget}** fallback: \`${cmd}\``
                : `Installed via **${universalTarget}** fallback.`,
            e
        );
    };

    const showInfoTooltip = (e: React.SyntheticEvent<HTMLElement>) => {
        e.stopPropagation();
        const text = buildUnavailableTooltip(app, selectedDistro, {
            useFlatpakFallback,
            isAvailable,
        });
        if (text) onTooltipEnter(text, e);
    };

    const hexColor = CATEGORY_COLOR_MAP[color] || CATEGORY_COLOR_MAP.gray;
    const checkboxColor = isAur
        ? '#1793d1'
        : isRpmFusion
            ? '#51a2da'
            : isFlatpakFallback
                ? '#4A90D9'
                : hexColor;

    return (
        <div
            className={`group w-full flex items-center gap-2 py-[7px] px-3 rounded-md transition-all duration-150 select-none ${
                !isAvailable
                    ? 'opacity-40 grayscale-[25%] cursor-default'
                    : 'hover:bg-[color-mix(in_srgb,var(--item-color),transparent_90%)]'
            }`}
            style={{
                backgroundColor: isFocused
                    ? `color-mix(in srgb, ${checkboxColor}, transparent 85%)`
                    : undefined,
                '--item-color': checkboxColor,
            } as React.CSSProperties}
        >
            <div
                data-nav-id={`app:${app.id}`}
                role="checkbox"
                aria-checked={isSelected}
                aria-label={`${app.name}${!isAvailable ? ' (unavailable)' : isFlatpakFallback ? ' (Flatpak fallback)' : ''}`}
                aria-disabled={!isAvailable}
                tabIndex={isTabStop ? 0 : -1}
                onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) onFocus?.(true); }}
                className={`flex-1 flex items-center gap-3 min-w-0 rounded-sm outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--item-color)] ${
                    !isAvailable ? 'cursor-default' : 'cursor-pointer active:scale-[0.99]'
                }`}
                onClick={(e) => {
                    e.stopPropagation();
                    onFocus?.();
                    if (isAvailable) onToggle();
                }}
            >
                <div
                    className={`w-[19px] h-[19px] rounded-[5px] border-2 flex items-center justify-center shrink-0 transition-all duration-150 ${
                        !isAvailable ? 'border-dashed' : 'group-hover:border-[var(--text-muted)]'
                    } ${isSelected ? 'checkbox-pop' : ''}`}
                    style={{
                        borderColor: isSelected || isAur || isRpmFusion || isFlatpakFallback ? checkboxColor : 'var(--border-secondary)',
                        backgroundColor: isSelected ? checkboxColor : 'transparent',
                    }}
                >
                    {isSelected && <Check className="w-3.5 h-3.5 text-white check-draw" strokeWidth={3} />}
                </div>

                <AppIcon url={getIconUrl(app.icon, app.id)} name={app.name} />

                <div className="flex-1 flex items-center gap-1.5 min-w-0 overflow-hidden">
                    <span
                        className={`truncate text-[16.5px] font-medium leading-snug transition-all duration-150 ${
                            !isAvailable
                                ? 'text-[var(--text-muted)]'
                                : isSelected
                                    ? 'text-[var(--text-primary)]'
                                    : 'text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] group-hover:translate-x-[1.5px]'
                        }`}
                        title={buildAppDescriptionTooltip(app)}
                    >
                        {app.name}
                    </span>

                    {isAur && (
                        <span
                            className="ml-1 px-1.5 py-px text-[9.5px] font-mono font-bold uppercase rounded bg-[#1793d1]/15 text-[var(--aur-text)] border border-[#1793d1]/35 shrink-0"
                            title="Arch User Repository (AUR)"
                        >
                            AUR
                        </span>
                    )}

                    {isRpmFusion && (
                        <span
                            className="ml-1 px-1.5 py-px text-[9.5px] font-mono font-bold uppercase rounded bg-[#51a2da]/15 text-[var(--rpmf-text)] border border-[#51a2da]/35 shrink-0"
                            title="Fedora RPM Fusion package"
                        >
                            RPMF
                        </span>
                    )}

                    {isFlatpakFallback && (
                        <span
                            className="ml-1 px-1.5 py-px text-[9.5px] font-mono font-bold uppercase rounded bg-[#4A90D9]/15 text-[var(--flatpak-text)] border border-[#4A90D9]/35 shrink-0"
                            title={`Installed via Flathub (${app.targets.flatpak})`}
                        >
                            FLATPAK
                        </span>
                    )}

                    {isNixUnfree && (
                        <span
                            className="ml-1 px-1.5 py-px text-[9.5px] font-mono font-bold uppercase rounded bg-amber-500/15 text-[var(--warn-text)] border border-amber-500/30 shrink-0"
                            title="Unfree package (requires allowUnfree = true)"
                        >
                            UNFREE
                        </span>
                    )}

                    {isVerified && verificationSource && (
                        <svg
                            className="ml-0.5 w-3.5 h-3.5 shrink-0 opacity-90"
                            viewBox="0 0 24 24"
                            fill={verificationSource === 'flathub' ? '#4A90D9' : '#82BEA0'}
                            aria-label={verificationSource === 'flathub' ? 'Verified on Flathub' : 'Verified publisher on Snap Store'}
                        >
                            <title>{verificationSource === 'flathub' ? 'Verified on Flathub' : 'Verified publisher on Snap Store'}</title>
                            <path d="M23 12l-2.44-2.79.34-3.69-3.61-.82-1.89-3.2L12 2.96 8.6 1.5 6.71 4.69 3.1 5.5l.34 3.7L1 12l2.44 2.79-.34 3.7 3.61.82 1.89 3.2 3.4-1.47 3.4 1.46 1.89-3.19 3.61-.82-.34-3.69L23 12m-12.91 4.72l-3.8-3.81 1.48-1.48 2.32 2.33 5.85-5.87 1.48 1.48-7.33 7.35z" />
                        </svg>
                    )}
                </div>
            </div>

            {universalTarget && (
                <button
                    type="button"
                    tabIndex={-1}
                    className="px-1.5 py-px text-[10px] font-bold uppercase rounded-sm border opacity-85 shrink-0 cursor-help focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
                    style={{ color: hexColor, borderColor: hexColor }}
                    aria-label={`${app.name} ${universalTarget} install details`}
                    onClick={showUniversalTooltip}
                    onFocus={showUniversalTooltip}
                    onBlur={onTooltipLeave}
                    onMouseEnter={showUniversalTooltip}
                    onMouseLeave={(e) => {
                        e.stopPropagation();
                        onTooltipLeave();
                    }}
                >
                    {universalTarget}
                </button>
            )}

            {(!isAvailable || universalTarget) && (
                <button
                    type="button"
                    tabIndex={-1}
                    aria-label={`${app.name} availability details`}
                    className="relative shrink-0 cursor-help rounded-full focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
                    onClick={showInfoTooltip}
                    onFocus={showInfoTooltip}
                    onBlur={onTooltipLeave}
                    onMouseEnter={showInfoTooltip}
                    onMouseLeave={(e) => {
                        e.stopPropagation();
                        onTooltipLeave();
                    }}
                >
                    <svg
                        className={`w-[17px] h-[17px] transition-all duration-300 hover:rotate-[360deg] hover:scale-110 ${
                            universalTarget ? 'text-[var(--warn-text)]/75 hover:text-[var(--warn-text)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                        style={{ color: isFocused ? checkboxColor : undefined }}
                        viewBox="0 0 24 24"
                        fill="currentColor"
                    >
                        <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm0 22c-5.518 0-10-4.482-10-10s4.482-10 10-10 10 4.482 10 10-4.482 10-10 10zm-1-16h2v6h-2zm0 8h2v2h-2z" />
                    </svg>
                </button>
            )}
        </div>
    );
});
