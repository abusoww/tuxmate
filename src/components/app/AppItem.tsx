'use client';

import { memo } from 'react';
import { Check, Info } from 'lucide-react';
import { getIconUrl, getUniversalTarget, type DistroId, type AppData } from '@/lib/data';
import { isAurPackage } from '@/lib/aur';
import { isRpmFusionPackage } from '@/lib/rpmFusion';
import { isUnfreePackage } from '@/lib/nixUnfree';
import { isChimeraUserPackage } from '@/lib/chimeraUser';
import { buildAppHoverCardData } from '@/lib/tooltips';
import type { TooltipPayload } from '@/hooks/useTooltip';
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
    onTooltipEnter: (payload: TooltipPayload, e: React.SyntheticEvent<HTMLElement>, delayMs?: number) => void;
    onTooltipLeave: () => void;
    onFocus?: (fromKeyboard?: boolean) => void;
    color?: string;
    priority?: boolean;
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
    priority = false,
    isVerified = false,
    verificationSource = null,
}: AppItemProps) {
    const nativeTarget = app.targets[selectedDistro];
    const isAur = selectedDistro === 'arch' && !!nativeTarget && isAurPackage(nativeTarget);
    const isRpmFusion = selectedDistro === 'fedora' && !!nativeTarget && isRpmFusionPackage(nativeTarget);
    const isNixUnfree = selectedDistro === 'nix' && !!nativeTarget && isUnfreePackage(nativeTarget);
    const isChimeraUser = selectedDistro === 'chimera' && !!nativeTarget && isChimeraUserPackage(nativeTarget);

    const universalTarget = !isFlatpakFallback ? getUniversalTarget(app, selectedDistro) : null;

    const hexColor = CATEGORY_COLOR_MAP[color] || CATEGORY_COLOR_MAP.gray;
    const checkboxColor = isAur
        ? 'var(--aur-text)'
        : isRpmFusion
            ? 'var(--rpmf-text)'
            : isFlatpakFallback
                ? 'var(--flatpak-text)'
                : hexColor;

    const openHoverCard = (e: React.SyntheticEvent<HTMLElement>, delayMs?: number) => {
        const card = buildAppHoverCardData(app, selectedDistro, {
            isAvailable,
            isFlatpakFallback,
            useFlatpakFallback,
        });
        onTooltipEnter(card, e, delayMs);
    };

    let sourceTag: { label: string; className: string } | null = null;
    if (isAur) sourceTag = { label: 'aur', className: 'text-[var(--aur-text)]' };
    else if (isRpmFusion) sourceTag = { label: 'rpmf', className: 'text-[var(--rpmf-text)]' };
    else if (isFlatpakFallback) sourceTag = { label: 'flatpak', className: 'text-[var(--flatpak-text)]' };
    else if (isNixUnfree) sourceTag = { label: 'unfree', className: 'text-[var(--warn-text)]' };
    else if (isChimeraUser) sourceTag = { label: 'user', className: 'text-[var(--chimera-text)]' };
    else if (universalTarget === 'npm') sourceTag = { label: 'npm', className: 'text-[var(--npm-text)]' };
    else if (universalTarget === 'script') sourceTag = { label: 'script', className: 'text-[var(--warn-text)]' };

    return (
        <div
            className={`group w-full flex items-center gap-2 py-[6px] px-1.5 rounded-[6px] select-none hover:bg-[var(--bg-hover)] ${
                isAvailable ? 'pressable-row' : 'transition-colors duration-120'
            }`}
            style={{
                backgroundColor: isFocused
                    ? `color-mix(in srgb, ${checkboxColor}, transparent 86%)`
                    : undefined,
                '--item-color': checkboxColor,
            } as React.CSSProperties}
            onMouseEnter={(e) => openHoverCard(e, isAvailable ? 650 : 420)}
            onMouseLeave={onTooltipLeave}
        >
            <div
                data-nav-id={`app:${app.id}`}
                role="checkbox"
                aria-checked={isSelected}
                aria-label={`${app.name}${!isAvailable ? ' (unavailable)' : isFlatpakFallback ? ' (Flatpak fallback)' : ''}`}
                aria-disabled={!isAvailable}
                tabIndex={isTabStop ? 0 : -1}
                onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) onFocus?.(true); }}
                onBlur={(e) => {
                    if (e.relatedTarget instanceof HTMLElement && e.relatedTarget.closest('[data-tux-tooltip]')) {
                        return;
                    }
                    onTooltipLeave();
                }}
                className={`flex-1 flex items-center gap-2.5 min-w-0 rounded-sm outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--item-color)] ${
                    !isAvailable ? 'cursor-default' : 'cursor-pointer'
                }`}
                onClick={(e) => {
                    e.stopPropagation();
                    onFocus?.();
                    if (isAvailable) onToggle();
                    else openHoverCard(e, 0);
                }}
                onKeyDown={(e) => {
                    if (!isAvailable && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        openHoverCard(e, 0);
                    }
                }}
            >
                <div
                    className={`w-[18px] h-[18px] rounded-[4.5px] border-[1.7px] flex items-center justify-center shrink-0 transition-[transform,background-color,border-color] duration-150 ease-[var(--ease-out)] ${
                        !isAvailable
                            ? 'border-dashed border-[var(--text-subtle)]/55'
                            : isSelected
                                ? 'checkbox-pop'
                                : 'border-[var(--border-secondary)] group-hover:border-[var(--text-muted)]'
                    }`}
                    style={
                        isSelected
                            ? { borderColor: checkboxColor, backgroundColor: checkboxColor }
                            : undefined
                    }
                >
                    {isSelected && <Check className="w-3 h-3 text-[var(--check-fg)] check-draw" strokeWidth={3.2} />}
                </div>

                <div className={`transition-[opacity,filter] duration-200 ease-[var(--ease-out)] ${!isAvailable ? 'grayscale opacity-35' : ''}`}>
                    <AppIcon url={getIconUrl(app.icon, app.id)} name={app.name} priority={priority} />
                </div>

                <div className="flex-1 flex items-baseline gap-1.5 min-w-0 overflow-hidden">
                    <span
                        className={`truncate text-[15px] leading-snug transition-colors duration-120 ${
                            !isAvailable
                                ? 'text-[var(--text-subtle)] group-hover:text-[var(--text-muted)] font-normal'
                                : isSelected
                                    ? 'text-[var(--text-primary)] font-semibold'
                                    : 'text-[var(--text-secondary)] font-medium group-hover:text-[var(--text-primary)]'
                        }`}
                    >
                        {app.name}
                    </span>

                    {sourceTag && (
                        <span className={`font-mono text-[11px] font-medium shrink-0 opacity-90 animate-tag-in ${sourceTag.className}`}>
                            {sourceTag.label}
                        </span>
                    )}

                    {isVerified && verificationSource && (
                        <svg
                            className="w-3.5 h-3.5 shrink-0 self-center opacity-85"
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

            {!isAvailable && (
                <button
                    type="button"
                    tabIndex={-1}
                    aria-label={`${app.name} availability details`}
                    className="inline-flex items-center justify-center w-5 h-5 rounded-full text-[var(--text-subtle)] group-hover:text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-help shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
                    onClick={(e) => {
                        e.stopPropagation();
                        openHoverCard(e, 0);
                    }}
                    onMouseEnter={(e) => {
                        e.stopPropagation();
                        openHoverCard(e, 140);
                    }}
                >
                    <Info className="w-[15px] h-[15px]" />
                </button>
            )}
        </div>
    );
});
