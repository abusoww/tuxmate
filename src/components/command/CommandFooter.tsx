'use client';

import { Check, Copy, Download, Eye, Trash2 } from 'lucide-react';
import { distros, type DistroId } from '@/lib/data';
import type { NixOutputMode } from '@/lib/scripts';

interface CommandFooterProps {
    command: string;
    selectedCount: number;
    selectedDistro: DistroId;
    nixMode?: NixOutputMode;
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
    nixMode = 'nixos',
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
    const isNixConfig = selectedDistro === 'nix' && nixMode !== 'shell';

    const previewLine = isNixConfig
        ? (command
            .split('\n')
            .filter(line => !line.trimStart().startsWith('#'))
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim() || command.replace(/\s+/g, ' '))
        : command.replace(/\s+/g, ' ');

    return (
        <div
            className={`fixed bottom-0 left-0 right-0 z-30 p-3 pointer-events-none animate-dock-enter ${
                showOnDesktop ? '' : 'lg:hidden'
            }`}
        >
            <div className="max-w-4xl mx-auto pointer-events-auto rounded-[10px] bg-[var(--bg-secondary)]/95 backdrop-blur-md border border-[var(--border-secondary)] shadow-[0_14px_38px_rgba(0,0,0,0.42)] overflow-hidden">
                <div className="flex items-center gap-2 px-3 py-2.5">
                    <button
                        type="button"
                        onClick={onOpenDrawer}
                        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[7px] bg-[var(--bg-well)] border border-[var(--border-primary)] hover:border-[var(--border-secondary)] text-xs font-semibold text-[var(--text-primary)] shrink-0 pressable cursor-pointer"
                        title="Preview command & full script (p)"
                    >
                        <Eye className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                        <span className="hidden sm:inline">Preview</span>
                        <span key={selectedCount} className="font-mono text-[11.5px] badge-pop inline-block" style={{ color: `var(--distro-${selectedDistro})` }}>{selectedCount}</span>
                    </button>

                    <button
                        type="button"
                        onClick={onOpenDrawer}
                        className="flex-1 min-w-0 text-left px-2.5 py-1.5 rounded-[6px] hover:bg-[var(--bg-hover)] transition-colors overflow-hidden cursor-pointer"
                        title="Click to inspect full script"
                    >
                        <code className="block truncate font-mono text-xs sm:text-[13px] text-[var(--text-secondary)]">
                            {previewLine}
                        </code>
                    </button>

                    <button
                        type="button"
                        onClick={clearAll}
                        className="inline-flex items-center justify-center h-9 w-9 rounded-[7px] hover:bg-red-500/12 text-[var(--text-muted)] hover:text-red-400 shrink-0 pressable cursor-pointer"
                        title="Clear selection (c)"
                        aria-label="Clear selection"
                    >
                        <Trash2 className="w-4 h-4" />
                    </button>

                    <button
                        type="button"
                        onClick={onDownload}
                        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[7px] border border-[var(--border-primary)] bg-[var(--bg-primary)] hover:bg-[var(--bg-tertiary)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] shrink-0 pressable cursor-pointer"
                        title={isNixConfig ? 'Save .nix config (d)' : 'Download script (d)'}
                    >
                        <Download className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">{isNixConfig ? 'Save .nix' : 'Download'}</span>
                    </button>

                    <button
                        type="button"
                        onClick={onCopy}
                        className="inline-flex items-center gap-1.5 h-9 px-4 rounded-[7px] text-xs font-bold shrink-0 hover:brightness-108 pressable cursor-pointer"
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
