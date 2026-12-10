'use client';

import { Check, Copy, Download, Eye, Trash2 } from 'lucide-react';
import { distros, type DistroId } from '@/lib/data';

interface CommandFooterProps {
    command: string;
    selectedCount: number;
    selectedDistro: DistroId;
    copied: boolean;
    onCopy: () => void;
    onDownload: () => void;
    onOpenDrawer: () => void;
    clearAll: () => void;
    showOnDesktop?: boolean;
}

export function CommandFooter({
    command,
    selectedCount,
    selectedDistro,
    copied,
    onCopy,
    onDownload,
    onOpenDrawer,
    clearAll,
    showOnDesktop = false,
}: CommandFooterProps) {
    if (selectedCount === 0) return null;

    const currentDistro = distros.find(d => d.id === selectedDistro);
    const distroColor = currentDistro?.color || 'var(--accent)';
    const distroOnColor = currentDistro?.onColor || '#ffffff';

    return (
        <div
            className={`fixed bottom-0 left-0 right-0 z-30 p-3 pointer-events-none animate-dock-enter ${
                showOnDesktop ? '' : 'lg:hidden'
            }`}
        >
            <div
                className="max-w-4xl mx-auto pointer-events-auto rounded-xl bg-[var(--bg-secondary)]/95 backdrop-blur-md border border-[var(--border-primary)] border-l-4 shadow-2xl overflow-hidden"
                style={{ borderLeftColor: distroColor }}
            >
                <div className="flex items-center gap-2 px-3 py-2.5">
                    <button
                        type="button"
                        onClick={onOpenDrawer}
                        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[var(--bg-tertiary)] hover:bg-[var(--bg-hover)] text-xs font-semibold text-[var(--text-primary)] shrink-0 transition-all active:scale-[0.97]"
                        title="Preview command & full script (p)"
                    >
                        <Eye className="w-3.5 h-3.5" style={{ color: distroColor }} />
                        <span className="hidden sm:inline">Preview</span>
                        <span className="font-mono text-[11px] opacity-80">[{selectedCount}]</span>
                    </button>

                    <button
                        type="button"
                        onClick={onOpenDrawer}
                        className="flex-1 min-w-0 text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-hover)]/60 transition-colors overflow-hidden"
                        title="Click to inspect full script"
                    >
                        <code className="block truncate font-mono text-xs sm:text-[13px] text-[var(--text-primary)]">
                            {command.replace(/\n/g, ' ')}
                        </code>
                    </button>

                    <button
                        type="button"
                        onClick={clearAll}
                        className="inline-flex items-center justify-center h-9 w-9 rounded-lg hover:bg-red-500/15 text-[var(--text-muted)] hover:text-red-400 shrink-0 transition-all active:scale-[0.97]"
                        title="Clear selection (c)"
                        aria-label="Clear selection"
                    >
                        <Trash2 className="w-4 h-4" />
                    </button>

                    <button
                        type="button"
                        onClick={onDownload}
                        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-tertiary)] hover:bg-[var(--bg-hover)] text-xs font-semibold text-[var(--text-primary)] shrink-0 transition-all active:scale-[0.97]"
                        title="Download script (d)"
                    >
                        <Download className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Download</span>
                    </button>

                    <button
                        type="button"
                        onClick={onCopy}
                        className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-xs font-semibold shrink-0 transition-all hover:brightness-110 active:scale-[0.97]"
                        style={{ backgroundColor: distroColor, color: distroOnColor }}
                        title="Copy command (y)"
                    >
                        {copied ? <Check className="w-3.5 h-3.5 check-draw" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copied ? 'Copied!' : 'Copy'}</span>
                    </button>
                </div>
            </div>
        </div>
    );
}
