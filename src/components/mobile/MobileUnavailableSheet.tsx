'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import { distros, getIconUrl, supportsFlatpakFallback, type AppData, type DistroId } from '@/lib/data';
import { buildUnavailableTooltip } from '@/lib/tooltips';
import { AppIcon } from '@/components/app/AppIcon';
import { DistroIcon } from '@/components/distro/DistroIcon';
import { InlineMarkdown } from '@/components/common/InlineMarkdown';
import { MobileSheet, useMobileSheetClose } from './MobileSheet';

interface MobileUnavailableSheetProps {
    app: AppData | null;
    onClose: () => void;
    selectedDistro: DistroId;
    useFlatpakFallback: boolean;
    onEnableFlatpakAndSelect: (app: AppData) => void;
}

function MobileUnavailableSheetContent({
    app,
    selectedDistro,
    useFlatpakFallback,
    isUnlocking,
    onUnlockStart,
    onEnableFlatpakAndSelect,
}: {
    app: AppData;
    selectedDistro: DistroId;
    useFlatpakFallback: boolean;
    isUnlocking: boolean;
    onUnlockStart: () => void;
    onEnableFlatpakAndSelect: (app: AppData) => void;
}) {
    const requestClose = useMobileSheetClose();
    const currentDistro = distros.find(d => d.id === selectedDistro);
    const distroName = currentDistro?.name ?? selectedDistro;
    const unavailableSubtitle = `Unavailable on ${distroName}`;
    const canUnlockViaFlatpak = Boolean(
        supportsFlatpakFallback(selectedDistro) &&
        !useFlatpakFallback &&
        app.targets.flatpak
    );
    const showFlatpakCta = canUnlockViaFlatpak || isUnlocking;

    const detailLines = buildUnavailableTooltip(app, selectedDistro, { useFlatpakFallback, isAvailable: false })
        .split('\n')
        .filter(Boolean)
        .slice(1)
        .filter(line => !(showFlatpakCta && line.startsWith('Tip: Enable **Flatpak fallback**')));

    return (
        <>
            <div
                data-sheet-handle
                className="px-5 pt-1 pb-3 flex items-center justify-between gap-3 border-b border-[var(--border-primary)] touch-none"
            >
                <div className="flex items-center gap-3 min-w-0">
                    <AppIcon url={getIconUrl(app.icon, app.id)} name={app.name} />
                    <div className="min-w-0">
                        <h2
                            id="mobile-unavailable-title"
                            className="text-[16px] font-bold tracking-tight text-[var(--text-primary)] leading-tight truncate"
                        >
                            {app.name}
                        </h2>
                        <span className="block text-[12px] text-[var(--text-muted)] mt-0.5">
                            {unavailableSubtitle}
                        </span>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={requestClose}
                    aria-label="Close app details"
                    className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-[var(--text-muted)] active:text-[var(--text-primary)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-secondary)] pressable shrink-0"
                >
                    <X className="w-5 h-5" />
                </button>
            </div>

            <div className="overflow-y-auto px-5 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] space-y-4 scrollbar-thin">
                <p className="text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
                    {app.description}
                </p>

                <div className="pt-3.5 border-t border-[var(--border-primary)] space-y-2.5">
                    {detailLines.map((line, idx) => (
                        <p
                            key={idx}
                            className={`leading-relaxed break-words ${
                                idx === 0
                                    ? 'text-[13px] text-[var(--text-primary)]'
                                    : 'text-[12px] text-[var(--text-muted)]'
                            }`}
                        >
                            <InlineMarkdown
                                text={line}
                                codeClassName="font-mono text-[var(--text-primary)] text-[12px]"
                                linkClassName="text-[var(--link-text)] underline underline-offset-2 active:text-[var(--text-primary)]"
                            />
                        </p>
                    ))}
                </div>

                {showFlatpakCta && (
                    <div className="pt-1 space-y-2">
                        <button
                            type="button"
                            disabled={isUnlocking}
                            onClick={() => {
                                if (isUnlocking) return;
                                onUnlockStart();
                                requestClose();
                                onEnableFlatpakAndSelect(app);
                            }}
                            className="w-full min-h-[46px] px-4 py-2.5 rounded-[10px] bg-[#3678BF] text-white text-[13.5px] font-semibold flex items-center justify-center gap-2 pressable disabled:opacity-80"
                        >
                            <span className="brightness-0 invert inline-flex shrink-0">
                                <DistroIcon url="/icons/distros/flatpak.svg" name="Flatpak" size={16} />
                            </span>
                            <span>Enable Flatpak Fallback & Select</span>
                        </button>
                        <p className="text-center font-mono text-[11.5px] text-[var(--text-muted)] truncate">
                            {app.targets.flatpak}
                        </p>
                    </div>
                )}
            </div>
        </>
    );
}

export function MobileUnavailableSheet({
    app,
    onClose,
    selectedDistro,
    useFlatpakFallback,
    onEnableFlatpakAndSelect,
}: MobileUnavailableSheetProps) {
    const [unlockingAppId, setUnlockingAppId] = useState<string | null>(null);
    const currentDistro = distros.find(d => d.id === selectedDistro);
    const isUnlocking = app !== null && unlockingAppId === app.id;
    const canUnlockViaFlatpak = Boolean(
        app &&
        supportsFlatpakFallback(selectedDistro) &&
        !useFlatpakFallback &&
        app.targets.flatpak
    );

    const handleClose = () => {
        setUnlockingAppId(null);
        onClose();
    };

    return (
        <MobileSheet
            isOpen={app !== null}
            onClose={handleClose}
            ariaLabelledBy="mobile-unavailable-title"
            accentColor={canUnlockViaFlatpak || isUnlocking ? '#4A90D9' : currentDistro?.color}
            maxHeightClass="max-h-[75dvh]"
        >
            {app && (
                <MobileUnavailableSheetContent
                    app={app}
                    selectedDistro={selectedDistro}
                    useFlatpakFallback={useFlatpakFallback}
                    isUnlocking={isUnlocking}
                    onUnlockStart={() => setUnlockingAppId(app.id)}
                    onEnableFlatpakAndSelect={onEnableFlatpakAndSelect}
                />
            )}
        </MobileSheet>
    );
}
