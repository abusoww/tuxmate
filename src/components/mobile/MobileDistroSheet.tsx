'use client';

import { useState } from 'react';
import { ArrowLeft, Check, ChevronRight, X } from 'lucide-react';
import { distros, supportsFlatpakFallback, type DistroId } from '@/lib/data';
import { analytics } from '@/lib/analytics';
import { DistroIcon, DistroResolverPanel } from '@/components/distro';
import { MobileSheet, useMobileSheetClose } from './MobileSheet';
import { MOBILE_DISTRO_COUNTS } from './mobileMeta';

interface MobileDistroSheetProps {
    isOpen: boolean;
    onClose: () => void;
    selectedDistro: DistroId;
    availableCount: number;
    onSelectDistro: (id: DistroId) => void;
    useFlatpakFallback: boolean;
    setUseFlatpakFallback: (value: boolean) => void;
    flatpakFallbackUnlockCount: number;
    hasFlatpakFallbackPackages: boolean;
    flatpakFallbackAppNames: string[];
}

function MobileDistroSheetContent({
    selectedDistro,
    availableCount,
    onSelectDistro,
    useFlatpakFallback,
    setUseFlatpakFallback,
    flatpakFallbackUnlockCount,
    hasFlatpakFallbackPackages,
    flatpakFallbackAppNames,
}: Omit<MobileDistroSheetProps, 'isOpen' | 'onClose'>) {
    const requestClose = useMobileSheetClose();
    const currentDistro = distros.find(d => d.id === selectedDistro);
    const showFallback = supportsFlatpakFallback(selectedDistro) && flatpakFallbackUnlockCount > 0;
    const [resolverOpen, setResolverOpen] = useState(false);
    const [hasSwitchedView, setHasSwitchedView] = useState(false);

    return (
        <>
            <div
                data-sheet-handle
                className="px-5 pt-1 pb-3 flex items-center justify-between gap-3 border-b border-[var(--border-primary)] touch-none"
            >
                <div className="flex items-center gap-2 min-w-0">
                    {resolverOpen && (
                        <button
                            type="button"
                            onClick={() => {
                                setHasSwitchedView(true);
                                setResolverOpen(false);
                            }}
                            aria-label="Back to distributions"
                            className="inline-flex items-center justify-center w-8 h-8 -ml-1.5 rounded-lg text-[var(--text-secondary)] active:bg-[var(--bg-hover)] pressable shrink-0"
                        >
                            <ArrowLeft className="w-4 h-4" />
                        </button>
                    )}
                    <div className="min-w-0">
                        <h2 id="mobile-distro-title" className="text-[16px] font-bold tracking-tight text-[var(--text-primary)] leading-tight">
                            {resolverOpen ? 'Find your distro' : 'Distribution'}
                        </h2>
                        <p className="text-[12px] text-[var(--text-muted)] mt-0.5">
                            {resolverOpen
                                ? 'Match Mint, CachyOS, Bazzite, Pop!_OS...'
                                : `${availableCount} packages on ${currentDistro?.name}`}
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={requestClose}
                    aria-label="Close distribution picker"
                    className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-[var(--text-muted)] active:text-[var(--text-primary)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-secondary)] pressable"
                >
                    <X className="w-5 h-5" />
                </button>
            </div>

            <div className="flex-1 overflow-y-auto overflow-x-hidden px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] scrollbar-thin">
                {resolverOpen ? (
                    <DistroResolverPanel
                        selectedDistro={selectedDistro}
                        showHeader={false}
                        onBack={() => {
                            setHasSwitchedView(true);
                            setResolverOpen(false);
                        }}
                        onPick={(match) => {
                            onSelectDistro(match.target);
                            analytics.distroSelected(match.targetName);
                            requestClose();
                        }}
                        onPickFlatpakFallback={() => {
                            onSelectDistro('flatpak');
                            analytics.distroSelected('Flatpak');
                            requestClose();
                        }}
                    />
                ) : (
                    <div className={hasSwitchedView ? 'animate-mobile-slide-left' : ''}>
                        <div
                            role="listbox"
                            aria-label="Distributions"
                            className="divide-y divide-[var(--border-primary)]/60"
                        >
                            {distros.map((distro) => {
                                const active = selectedDistro === distro.id;
                                return (
                                    <button
                                        key={distro.id}
                                        type="button"
                                        role="option"
                                        aria-selected={active}
                                        onClick={() => {
                                            onSelectDistro(distro.id);
                                            analytics.distroSelected(distro.name);
                                            requestClose();
                                        }}
                                        className="w-full min-h-[48px] py-2.5 flex items-center gap-3 text-left pressable-row"
                                    >
                                        <DistroIcon url={distro.iconUrl} name={distro.name} size={20} />

                                        <span
                                            className={`flex-1 text-[15px] ${
                                                active
                                                    ? 'font-semibold text-[var(--text-primary)]'
                                                    : 'font-medium text-[var(--text-secondary)]'
                                            }`}
                                        >
                                            {distro.name}
                                        </span>

                                        <span className="font-mono text-xs text-[var(--text-subtle)] tabular-nums">
                                            {MOBILE_DISTRO_COUNTS[distro.id]}
                                        </span>

                                        <span className="w-5 flex items-center justify-end shrink-0">
                                            {active && (
                                                <Check className="w-4 h-4 check-draw" style={{ color: `var(--distro-${distro.id})` }} strokeWidth={2.75} />
                                            )}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>

                        {showFallback && (
                            <div className="mt-3 pt-3.5 border-t border-[var(--border-primary)]">
                                <button
                                    type="button"
                                    role="switch"
                                    aria-checked={useFlatpakFallback}
                                    onClick={() => setUseFlatpakFallback(!useFlatpakFallback)}
                                    className="w-full py-1.5 flex items-center justify-between gap-3 text-left pressable-row"
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                        <DistroIcon url="/icons/distros/flatpak.svg" name="Flatpak" size={20} />
                                        <div className="min-w-0">
                                            <div className="flex items-baseline gap-2">
                                                <span className="text-[14.5px] font-semibold text-[var(--text-primary)]">
                                                    Flatpak fallback
                                                </span>
                                                <span
                                                    className={`font-mono text-[11px] font-semibold ${
                                                        useFlatpakFallback
                                                            ? 'text-[var(--flatpak-text)]'
                                                            : 'text-[var(--text-subtle)]'
                                                    }`}
                                                >
                                                    {useFlatpakFallback && hasFlatpakFallbackPackages
                                                        ? `${flatpakFallbackAppNames.length} active`
                                                        : `+${flatpakFallbackUnlockCount}`}
                                                </span>
                                            </div>
                                            <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-snug">
                                                Use Flathub for apps missing from native repos
                                            </p>
                                        </div>
                                    </div>

                                    <span
                                        className={`relative inline-flex h-[22px] w-[38px] shrink-0 items-center rounded-full transition-colors duration-200 ${
                                            useFlatpakFallback ? 'bg-[#4A90D9]' : 'bg-[var(--border-secondary)]'
                                        }`}
                                    >
                                        <span
                                            className={`inline-block h-[16px] w-[16px] rounded-full bg-white shadow-xs switch-thumb ${
                                                useFlatpakFallback ? 'translate-x-[19px]' : 'translate-x-[3px]'
                                            }`}
                                        />
                                    </span>
                                </button>
                            </div>
                        )}

                        <div className="mt-3 pt-3 border-t border-[var(--border-primary)]">
                            <button
                                type="button"
                                onClick={() => {
                                    setHasSwitchedView(true);
                                    setResolverOpen(true);
                                }}
                                className="w-full py-2.5 flex items-center justify-between gap-2 text-left text-[14px] font-medium text-[var(--text-secondary)] active:text-[var(--text-primary)] pressable-row"
                            >
                                <span>Don&apos;t see your distro?</span>
                                <ChevronRight className="w-4 h-4 text-[var(--text-subtle)]" />
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </>
    );
}

export function MobileDistroSheet({
    isOpen,
    onClose,
    ...rest
}: MobileDistroSheetProps) {
    const currentDistro = distros.find(d => d.id === rest.selectedDistro);
    const distroColor = currentDistro?.color || 'var(--accent)';

    return (
        <MobileSheet
            isOpen={isOpen}
            onClose={onClose}
            ariaLabelledBy="mobile-distro-title"
            accentColor={distroColor}
            maxHeightClass="max-h-[86dvh]"
        >
            <MobileDistroSheetContent {...rest} />
        </MobileSheet>
    );
}
