'use client';

import { useState, useRef, useEffect } from 'react';
import { ArrowLeft, ArrowRight, Search, X } from 'lucide-react';
import type { DistroId } from '@/lib/data';
import { searchDistroAliases, type DistroAliasMatch } from '@/lib/distroAliases';
import { DistroIcon } from './DistroIcon';

interface DistroResolverPanelProps {
    onBack: () => void;
    onPick: (match: DistroAliasMatch) => void;
    onPickFlatpakFallback?: () => void;
    selectedDistro: DistroId;
    compact?: boolean;
    showHeader?: boolean;
}

export function DistroResolverPanel({
    onBack,
    onPick,
    onPickFlatpakFallback,
    selectedDistro,
    compact = false,
    showHeader = true,
}: DistroResolverPanelProps) {
    const [query, setQuery] = useState('');
    const [highlightedIdx, setHighlightedIdx] = useState(0);
    const inputRef = useRef<HTMLInputElement>(null);

    const matches = searchDistroAliases(query, compact ? 4 : 5);
    const safeHighlight = matches.length > 0 ? Math.min(highlightedIdx, matches.length - 1) : 0;

    useEffect(() => {
        const frame = requestAnimationFrame(() => inputRef.current?.focus());
        return () => cancelAnimationFrame(frame);
    }, []);

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'ArrowDown' && matches.length > 0) {
            e.preventDefault();
            setHighlightedIdx(prev => (prev + 1) % matches.length);
        } else if (e.key === 'ArrowUp' && matches.length > 0) {
            e.preventDefault();
            setHighlightedIdx(prev => (prev - 1 + matches.length) % matches.length);
        } else if (e.key === 'Enter' && matches[safeHighlight]) {
            e.preventDefault();
            onPick(matches[safeHighlight]);
        } else if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            if (query) setQuery('');
            else onBack();
        }
    };

    return (
        <div className="animate-mobile-slide-right">
            {showHeader && (
                <div className={`flex items-center gap-1.5 ${compact ? 'pb-2 mb-2' : 'pb-3 mb-3'} border-b border-[var(--border-primary)]`}>
                    <button
                        type="button"
                        onClick={onBack}
                        aria-label="Back to distributions"
                        className="inline-flex items-center justify-center w-7 h-7 -ml-1 rounded-[6px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] pressable cursor-pointer shrink-0"
                    >
                        <ArrowLeft className="w-4 h-4" />
                    </button>
                    <div className="min-w-0">
                        <p className={`font-semibold text-[var(--text-primary)] leading-tight ${compact ? 'text-[13px]' : 'text-[14.5px]'}`}>
                            Find your distro
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)] leading-tight mt-0.5">
                            Matches Mint, CachyOS, Bazzite, Pop!_OS...
                        </p>
                    </div>
                </div>
            )}

            <div className="flex items-center gap-2 px-2.5 h-9 rounded-[7px] bg-[var(--bg-well)] border border-[var(--border-secondary)] focus-within:border-[var(--text-muted)] transition-colors">
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                <input
                    ref={inputRef}
                    type="text"
                    value={query}
                    onChange={(e) => {
                        setQuery(e.target.value);
                        setHighlightedIdx(0);
                    }}
                    onKeyDown={handleKeyDown}
                    placeholder="Start typing your OS..."
                    aria-label="Find compatible distribution"
                    className={`flex-1 min-w-0 bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/60 outline-none ${compact ? 'text-[13px]' : 'text-[15px]'}`}
                />
                {query && (
                    <button
                        type="button"
                        onClick={() => {
                            setQuery('');
                            setHighlightedIdx(0);
                            inputRef.current?.focus();
                        }}
                        aria-label="Clear distro query"
                        className="text-[var(--text-muted)] hover:text-[var(--text-primary)] pressable cursor-pointer"
                    >
                        <X className="w-3.5 h-3.5" />
                    </button>
                )}
            </div>

            <div className="mt-2.5">
                <p className="px-1 mb-1 text-[11px] font-medium text-[var(--text-subtle)]">
                    {query.trim()
                        ? matches.length > 0
                            ? `${matches.length} compatible ${matches.length === 1 ? 'match' : 'matches'}`
                            : 'No direct match'
                        : 'Popular derivatives'}
                </p>

                {matches.length > 0 ? (
                    <div className="space-y-0.5">
                        {matches.map((match, idx) => {
                            const isCurrent = match.target === selectedDistro;
                            const isHighlighted = idx === safeHighlight;

                            return (
                                <button
                                    key={`${match.label}-${match.target}`}
                                    type="button"
                                    onMouseEnter={() => setHighlightedIdx(idx)}
                                    onClick={() => onPick(match)}
                                    className={`w-full flex items-center gap-2.5 px-2.5 rounded-[7px] text-left pressable-row cursor-pointer animate-item-reveal ${
                                        compact ? 'py-2' : 'py-2.5'
                                    } ${isHighlighted ? 'bg-[var(--bg-hover)]' : ''}`}
                                    style={{ animationDelay: `${idx * 24}ms` }}
                                >
                                    <DistroIcon url={match.targetIconUrl} name={match.targetName} size={compact ? 18 : 20} />
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-1.5 min-w-0">
                                            <span className={`font-semibold text-[var(--text-primary)] truncate ${compact ? 'text-[13px]' : 'text-[14px]'}`}>
                                                {match.label}
                                            </span>
                                            <ArrowRight className="w-3 h-3 text-[var(--text-subtle)] shrink-0" />
                                            <span
                                                className={`font-semibold shrink-0 ${compact ? 'text-[12px]' : 'text-[13px]'}`}
                                                style={{ color: `var(--distro-${match.target})` }}
                                            >
                                                {match.targetName}
                                            </span>
                                        </div>
                                        <p className="text-[11.5px] text-[var(--text-muted)] truncate mt-0.5">
                                            {isCurrent ? `Already selected (${match.reason})` : match.reason}
                                        </p>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                ) : (
                    <div className="px-2 py-3 space-y-2 text-[12px] text-[var(--text-muted)]">
                        <p className="leading-relaxed">
                            Pick the base distro your OS uses (Ubuntu, Debian, Arch, Fedora) or use Flatpak for universal Linux apps.
                        </p>
                        {onPickFlatpakFallback && (
                            <button
                                type="button"
                                onClick={onPickFlatpakFallback}
                                className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-[6px] border border-[#4A90D9]/40 bg-[#4A90D9]/12 text-[var(--flatpak-text)] text-xs font-semibold pressable cursor-pointer"
                            >
                                <DistroIcon url="/icons/distros/flatpak.svg" name="Flatpak" size={14} />
                                <span>Switch to Flatpak</span>
                            </button>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
