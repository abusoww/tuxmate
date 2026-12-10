'use client';

import { Check, X } from 'lucide-react';
import { distros, supportsFlatpakFallback, type DistroId } from '@/lib/data';
import { analytics } from '@/lib/analytics';
import { DistroIcon } from '@/components/distro/DistroIcon';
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

    return (
        <>
            <div
                data-sheet-handle
                className="px-5 pt-1.5 pb-3.5 flex items-center justify-between gap-3 border-b border-[var(--border-primary)]/70 touch-none"
            >
                <div>
                    <h2 id="mobile-distro-title" className="font-heading text-base font-bold text-[var(--text-primary)] leading-tight">
                        Distribution
                    </h2>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                        {availableCount} packages available on {currentDistro?.name}
                    </p>
                </div>

                <button
                    type="button"
                    onClick={requestClose}
                    aria-label="Close distribution picker"
                    className="inline-flex items-center justify-center w-9 h-9 rounded-xl text-[var(--text-muted)] active:bg-[var(--bg-hover)] active:text-[var(--text-primary)] active:scale-90 transition-transform"
                >
                    <X className="w-5 h-5" />
                </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 pt-3.5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] space-y-3.5 scrollbar-thin">
                <div
                    role="listbox"
                    aria-label="Distributions"
                    className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-secondary)]/55 divide-y divide-[var(--border-primary)]/45 overflow-hidden"
                >
                    {distros.map((distro, idx) => {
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
                                className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center gap-3 text-left transition-transform duration-150 active:scale-[0.985] animate-mobile-row"
                                style={{
                                    animationDelay: `${idx * 18}ms`,
                                    backgroundColor: active
                                        ? `color-mix(in srgb, ${distro.color}, transparent 85%)`
                                        : undefined,
                                }}
                            >
                                <div
                                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                                    style={{
                                        backgroundColor: `color-mix(in srgb, ${distro.color}, transparent 82%)`,
                                    }}
                                >
                                    <DistroIcon url={distro.iconUrl} name={distro.name} size={20} />
                                </div>

                                <span
                                    className={`flex-1 text-[15px] ${
                                        active
                                            ? 'font-semibold text-[var(--text-primary)]'
                                            : 'font-medium text-[var(--text-secondary)]'
                                    }`}
                                >
                                    {distro.name}
                                </span>

                                <span className="font-mono text-xs text-[var(--text-muted)]">
                                    {MOBILE_DISTRO_COUNTS[distro.id]}
                                </span>

                                {active ? (
                                    <span
                                        className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 check-draw"
                                        style={{
                                            backgroundColor: `color-mix(in srgb, ${distro.color}, transparent 80%)`,
                                            color: distro.color,
                                        }}
                                    >
                                        <Check className="w-3.5 h-3.5" strokeWidth={2.75} />
                                    </span>
                                ) : (
                                    <span className="w-6 shrink-0" />
                                )}
                            </button>
                        );
                    })}
                </div>

                {showFallback && (
                    <button
                        type="button"
                        role="switch"
                        aria-checked={useFlatpakFallback}
                        onClick={() => setUseFlatpakFallback(!useFlatpakFallback)}
                        className={`w-full p-3.5 rounded-2xl border flex items-center justify-between gap-3 text-left transition-all active:scale-[0.985] ${
                            useFlatpakFallback
                                ? 'bg-[#4A90D9]/12 border-[#4A90D9]/45'
                                : 'bg-[var(--bg-secondary)]/55 border-[var(--border-primary)]'
                        }`}
                    >
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-[#4A90D9]/15 flex items-center justify-center shrink-0">
                                <DistroIcon url="/icons/distros/flatpak.svg" name="Flatpak" size={20} />
                            </div>
                            <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                    <span className="text-[14px] font-semibold text-[var(--text-primary)]">
                                        Flatpak fallback
                                    </span>
                                    <span
                                        className={`font-mono text-[10.5px] font-semibold px-1.5 py-px rounded ${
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
                                <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-snug">
                                    Use Flathub for apps missing from native repos
                                </p>
                            </div>
                        </div>

                        <span
                            className={`relative inline-flex h-[24px] w-[42px] shrink-0 items-center rounded-full transition-colors duration-200 ${
                                useFlatpakFallback ? 'bg-[#4A90D9]' : 'bg-[var(--border-secondary)]'
                            }`}
                        >
                            <span
                                className={`inline-block h-[18px] w-[18px] rounded-full bg-white shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                                    useFlatpakFallback ? 'translate-x-[21px]' : 'translate-x-[3px]'
                                }`}
                            />
                        </span>
                    </button>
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
