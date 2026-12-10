'use client';

import { Check, ChevronUp, Copy } from 'lucide-react';
import { distros, type DistroId } from '@/lib/data';

interface MobileBottomDockProps {
    selectedCount: number;
    selectedDistro: DistroId;
    copied: boolean;
    hasRepoOptions: boolean;
    onCopy: () => void;
    onOpenCommandSheet: () => void;
}

export function MobileBottomDock({
    selectedCount,
    selectedDistro,
    copied,
    hasRepoOptions,
    onCopy,
    onOpenCommandSheet,
}: MobileBottomDockProps) {
    if (selectedCount === 0) return null;

    const currentDistro = distros.find(d => d.id === selectedDistro);
    const distroColor = currentDistro?.color || 'var(--accent)';
    const distroOnColor = currentDistro?.onColor || '#ffffff';

    return (
        <div className="fixed bottom-0 left-0 right-0 z-30 px-3 pt-2 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pointer-events-none animate-mobile-dock">
            <div
                className="pointer-events-auto rounded-2xl bg-[var(--bg-secondary)]/95 backdrop-blur-xl border border-[var(--border-secondary)]/85 border-l-4 shadow-[0_12px_36px_-6px_rgba(0,0,0,0.5)] flex items-center gap-2 p-2"
                style={{ borderLeftColor: distroColor }}
            >
                <button
                    type="button"
                    onClick={onOpenCommandSheet}
                    className="flex-1 min-w-0 flex items-center gap-2.5 px-2 py-1.5 rounded-xl text-left active:bg-[var(--bg-hover)]/65 active:scale-[0.97] transition-[transform,background-color] duration-150"
                    aria-label={`Review ${selectedCount} selected apps and script`}
                >
                    <span
                        key={selectedCount}
                        className="min-w-[34px] h-8 px-2 rounded-xl font-mono text-[13.5px] font-bold flex items-center justify-center shrink-0 animate-mobile-count"
                        style={{
                            backgroundColor: `color-mix(in srgb, ${distroColor}, transparent 82%)`,
                            color: `color-mix(in srgb, ${distroColor} 65%, var(--text-primary))`,
                        }}
                    >
                        {selectedCount}
                    </span>

                    <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                            <span className="text-[13.5px] font-semibold text-[var(--text-primary)] leading-tight truncate">
                                {selectedCount === 1 ? '1 app selected' : `${selectedCount} apps selected`}
                            </span>
                            {hasRepoOptions && (
                                <span
                                    className="w-1.5 h-1.5 rounded-full shrink-0"
                                    style={{ backgroundColor: distroColor }}
                                    aria-hidden="true"
                                />
                            )}
                        </div>
                        <span className="mt-0.5 text-[11.5px] text-[var(--text-muted)] flex items-center gap-1 leading-tight">
                            <span>Review & script</span>
                            <ChevronUp className="w-3 h-3 opacity-80" />
                        </span>
                    </div>
                </button>

                <button
                    type="button"
                    onClick={onCopy}
                    className={`inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-xl text-[13.5px] font-semibold shrink-0 shadow-sm active:scale-[0.93] transition-transform duration-150 ${
                        copied ? 'animate-mobile-count' : ''
                    }`}
                    style={{ backgroundColor: distroColor, color: distroOnColor }}
                    aria-label="Copy install command"
                >
                    {copied ? <Check className="w-4 h-4 check-draw" strokeWidth={2.75} /> : <Copy className="w-4 h-4" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
            </div>
        </div>
    );
}
