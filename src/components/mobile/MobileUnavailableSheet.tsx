'use client';

import { X, Sparkles } from 'lucide-react';
import { distros, getIconUrl, supportsFlatpakFallback, type AppData, type DistroId } from '@/lib/data';
import { buildUnavailableTooltip } from '@/lib/tooltips';
import { AppIcon } from '@/components/app/AppIcon';
import { DistroIcon } from '@/components/distro/DistroIcon';
import { MobileSheet, useMobileSheetClose } from './MobileSheet';

interface MobileUnavailableSheetProps {
    app: AppData | null;
    onClose: () => void;
    selectedDistro: DistroId;
    useFlatpakFallback: boolean;
    onEnableFlatpakAndSelect: (app: AppData) => void;
}

function renderInlineMarkdown(text: string) {
    return text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\((?:[^()\s]|\([^()\s]*\))+\))/g).map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**')) {
            return (
                <strong key={i} className="font-semibold text-[var(--text-primary)]">
                    {part.slice(2, -2)}
                </strong>
            );
        }
        if (part.startsWith('`') && part.endsWith('`')) {
            return (
                <code
                    key={i}
                    className="px-1.5 py-0.5 rounded bg-[var(--bg-tertiary)] font-mono text-[var(--text-primary)] text-[11.5px]"
                >
                    {part.slice(1, -1)}
                </code>
            );
        }
        if (part.startsWith('[') && part.includes('](') && part.endsWith(')')) {
            const match = part.match(/^\[([^\]]+)\]\((.+)\)$/);
            if (match && /^https?:\/\//i.test(match[2].trim())) {
                return (
                    <a
                        key={i}
                        href={match[2].trim()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[var(--link-text)] underline underline-offset-2 active:text-[var(--text-primary)]"
                    >
                        {match[1]}
                    </a>
                );
            }
        }
        return <span key={i}>{part}</span>;
    });
}

function MobileUnavailableSheetContent({
    app,
    selectedDistro,
    useFlatpakFallback,
    onEnableFlatpakAndSelect,
}: {
    app: AppData;
    selectedDistro: DistroId;
    useFlatpakFallback: boolean;
    onEnableFlatpakAndSelect: (app: AppData) => void;
}) {
    const requestClose = useMobileSheetClose();
    const currentDistro = distros.find(d => d.id === selectedDistro);
    const distroName = currentDistro?.name ?? selectedDistro;
    const canUnlockViaFlatpak = Boolean(
        supportsFlatpakFallback(selectedDistro) &&
        !useFlatpakFallback &&
        app.targets.flatpak
    );

    const detailLines = buildUnavailableTooltip(app, selectedDistro, { useFlatpakFallback, isAvailable: false })
        .split('\n')
        .filter(Boolean)
        // Skip the redundant headline line and desktop-sidebar Flatpak tip when we show our dedicated CTA.
        .slice(1)
        .filter(line => !(canUnlockViaFlatpak && line.startsWith('Tip: Enable **Flatpak fallback**')));

    return (
        <>
            <div
                data-sheet-handle
                className="px-5 pt-1.5 pb-3.5 flex items-start justify-between gap-3 border-b border-[var(--border-primary)]/70 touch-none"
            >
                <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-primary)] flex items-center justify-center shrink-0">
                        <AppIcon url={getIconUrl(app.icon, app.id)} name={app.name} />
                    </div>
                    <div className="min-w-0">
                        <h2
                            id="mobile-unavailable-title"
                            className="font-heading text-base font-bold text-[var(--text-primary)] leading-tight truncate"
                        >
                            {app.name}
                        </h2>
                        <span className="inline-block mt-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-[var(--bg-secondary)] border border-[var(--border-primary)] text-[var(--text-muted)]">
                            Not in {distroName} repos
                        </span>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={requestClose}
                    aria-label="Close app details"
                    className="inline-flex items-center justify-center w-9 h-9 rounded-xl text-[var(--text-muted)] active:bg-[var(--bg-hover)] active:text-[var(--text-primary)] transition-colors shrink-0"
                >
                    <X className="w-5 h-5" />
                </button>
            </div>

            <div className="overflow-y-auto px-5 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] space-y-4 scrollbar-thin">
                <p className="text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
                    {app.description}
                </p>

                <div className="p-3.5 rounded-2xl bg-[var(--bg-secondary)]/70 border border-[var(--border-primary)] space-y-2">
                    {detailLines.map((line, idx) => (
                        <p
                            key={idx}
                            className={`text-[13px] leading-relaxed break-words ${
                                idx === 0
                                    ? 'text-[var(--text-primary)]'
                                    : 'text-[var(--text-muted)] pt-2 border-t border-[var(--border-primary)]/60 text-xs'
                            }`}
                        >
                            {renderInlineMarkdown(line)}
                        </p>
                    ))}
                </div>

                {canUnlockViaFlatpak && (
                    <div className="space-y-2">
                        <button
                            type="button"
                            onClick={() => {
                                requestClose();
                                onEnableFlatpakAndSelect(app);
                            }}
                            className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#3678BF] text-white text-sm font-semibold flex items-center justify-center gap-2.5 shadow-sm active:scale-[0.98] transition-transform"
                        >
                            <span className="w-6 h-6 rounded-md bg-white/95 flex items-center justify-center shrink-0 shadow-xs">
                                <DistroIcon url="/icons/distros/flatpak.svg" name="Flatpak" size={16} />
                            </span>
                            <span>Enable Flatpak Fallback & Select</span>
                        </button>
                        <p className="text-center text-[11.5px] text-[var(--text-muted)] flex items-center justify-center gap-1.5">
                            <Sparkles className="w-3 h-3 text-[var(--flatpak-text)] shrink-0" />
                            <span className="truncate">
                                Installs <code className="font-mono text-[var(--text-secondary)]">{app.targets.flatpak}</code> via Flathub
                            </span>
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
    const currentDistro = distros.find(d => d.id === selectedDistro);
    const canUnlockViaFlatpak = Boolean(
        app &&
        supportsFlatpakFallback(selectedDistro) &&
        !useFlatpakFallback &&
        app.targets.flatpak
    );

    return (
        <MobileSheet
            isOpen={app !== null}
            onClose={onClose}
            ariaLabelledBy="mobile-unavailable-title"
            accentColor={canUnlockViaFlatpak ? '#4A90D9' : currentDistro?.color}
            maxHeightClass="max-h-[75dvh]"
        >
            {app && (
                <MobileUnavailableSheetContent
                    app={app}
                    selectedDistro={selectedDistro}
                    useFlatpakFallback={useFlatpakFallback}
                    onEnableFlatpakAndSelect={onEnableFlatpakAndSelect}
                />
            )}
        </MobileSheet>
    );
}
