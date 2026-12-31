'use client';

import { Check, ChevronUp, Copy } from 'lucide-react';
import { distros, type DistroId } from '@/lib/data';
import type { NixOutputMode } from '@/lib/scripts';

interface MobileBottomDockProps {
    selectedCount: number;
    selectedDistro: DistroId;
    nixMode?: NixOutputMode;
    command: string;
    copied: boolean;
    hasRepoOptions: boolean;
    onCopy: () => void;
    onOpenCommandSheet: () => void;
}

export function MobileBottomDock({
    selectedCount,
    selectedDistro,
    nixMode = 'nixos',
    command,
    copied,
    hasRepoOptions,
    onCopy,
    onOpenCommandSheet,
}: MobileBottomDockProps) {
    if (selectedCount === 0) return null;

    const currentDistro = distros.find(d => d.id === selectedDistro);
    const distroColor = currentDistro?.color || 'var(--accent)';
    const distroOnColor = currentDistro?.onColor || '#ffffff';
    const isNixConfig = selectedDistro === 'nix' && nixMode !== 'shell';
    const previewText = isNixConfig
        ? (command
            .split('\n')
            .filter(line => !line.trimStart().startsWith('#'))
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim() || command.replace(/\s+/g, ' '))
        : `$ ${command.replace(/\s+/g, ' ')}`;

    return (
        <div className="fixed bottom-0 left-0 right-0 z-30 px-3 pt-2 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pointer-events-none animate-mobile-dock">
            <div className="pointer-events-auto rounded-[14px] bg-[var(--bg-secondary)]/96 backdrop-blur-xl border border-[var(--border-secondary)] shadow-[0_12px_34px_rgba(0,0,0,0.46)] flex items-center gap-2.5 pl-3.5 pr-2 py-2">
                <button
                    type="button"
                    onClick={onOpenCommandSheet}
                    className="flex-1 min-w-0 py-0.5 text-left pressable-row"
                    aria-label={`Review ${selectedCount} selected apps and script`}
                >
                    <div className="flex items-center gap-1.5">
                        <span className="text-[13.5px] font-bold text-[var(--text-primary)] leading-tight truncate">
                            <span key={selectedCount} className="inline-block tabular-nums badge-pop">
                                {selectedCount}
                            </span>{' '}
                            {selectedCount === 1 ? 'app selected' : 'apps selected'}
                        </span>
                        {hasRepoOptions && (
                            <span
                                className="w-1.5 h-1.5 rounded-full shrink-0"
                                style={{ backgroundColor: distroColor }}
                                aria-hidden="true"
                            />
                        )}
                        <ChevronUp className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                    </div>
                    <p className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)] truncate">
                        {previewText}
                    </p>
                </button>

                <button
                    type="button"
                    onClick={onCopy}
                    className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-[9px] text-[13.5px] font-bold shrink-0 pressable"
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
