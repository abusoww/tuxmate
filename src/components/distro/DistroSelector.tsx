'use client';

import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';
import { distros, apps, isAppAvailable, type DistroId } from '@/lib/data';
import { findDistroAlias } from '@/lib/distroAliases';
import { analytics } from '@/lib/analytics';
import { DistroIcon } from './DistroIcon';

const DISTRO_COUNTS: Record<DistroId, number> = Object.fromEntries(
    distros.map(d => [d.id, apps.filter(a => isAppAvailable(a, d.id)).length])
) as Record<DistroId, number>;

export function DistroSelector({
    selectedDistro,
    onSelect,
}: {
    selectedDistro: DistroId;
    onSelect: (id: DistroId) => void;
}) {
    const [isOpen, setIsOpen] = useState(false);
    const [mounted, setMounted] = useState(false);
    const [resolverOpen, setResolverOpen] = useState(false);
    const [resolverQuery, setResolverQuery] = useState('');
    const buttonRef = useRef<HTMLButtonElement>(null);
    const listboxRef = useRef<HTMLDivElement>(null);
    const resolverInputRef = useRef<HTMLInputElement>(null);
    const [dropdownPos, setDropdownPos] = useState({ top: 0, right: 0 });
    const currentDistro = distros.find(d => d.id === selectedDistro);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setMounted(true);
    }, []);

    useEffect(() => {
        if (isOpen && buttonRef.current) {
            const rect = buttonRef.current.getBoundingClientRect();
            setDropdownPos({
                top: rect.bottom + 8,
                right: Math.max(12, window.innerWidth - rect.right),
            });
            requestAnimationFrame(() => {
                const selectedBtn = listboxRef.current?.querySelector<HTMLButtonElement>('[aria-selected="true"]');
                selectedBtn?.focus();
            });
        } else {
            setResolverOpen(false);
            setResolverQuery('');
        }
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                setIsOpen(false);
                buttonRef.current?.focus();
                return;
            }
            if (document.activeElement === resolverInputRef.current) return;
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                const options = Array.from(listboxRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? []);
                if (options.length === 0) return;
                e.preventDefault();
                const currentIdx = options.indexOf(document.activeElement as HTMLButtonElement);
                const delta = e.key === 'ArrowDown' ? 1 : -1;
                const nextIdx = currentIdx === -1 ? 0 : (currentIdx + delta + options.length) % options.length;
                options[nextIdx].focus();
            }
        };
        const onResize = () => setIsOpen(false);
        const onScroll = (e: Event) => {
            if (listboxRef.current && e.target instanceof Node && listboxRef.current.contains(e.target)) {
                return;
            }
            setIsOpen(false);
        };
        window.addEventListener('keydown', onKey);
        window.addEventListener('resize', onResize);
        window.addEventListener('scroll', onScroll, true);
        return () => {
            window.removeEventListener('keydown', onKey);
            window.removeEventListener('resize', onResize);
            window.removeEventListener('scroll', onScroll, true);
        };
    }, [isOpen]);

    const aliasMatch = resolverQuery.trim() ? findDistroAlias(resolverQuery) : null;

    const dropdown = isOpen && mounted ? (
        <>
            <div
                onClick={() => setIsOpen(false)}
                className="fixed inset-0 z-[9998]"
            />
            <div
                ref={listboxRef}
                role="listbox"
                aria-label="Distributions"
                className="fixed z-[9999] min-w-[248px] max-h-[72vh] overflow-y-auto scrollbar-thin p-1.5 rounded-[10px] bg-[var(--bg-secondary)] border border-[var(--border-secondary)] shadow-[0_16px_40px_rgba(0,0,0,0.4)] dropdown-spring"
                style={{
                    top: dropdownPos.top,
                    right: dropdownPos.right,
                }}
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
                                onSelect(distro.id);
                                setIsOpen(false);
                                analytics.distroSelected(distro.name);
                            }}
                            className={`w-full flex items-center gap-2.5 py-2 px-2.5 rounded-[6px] text-left text-sm transition-colors duration-100 cursor-pointer ${
                                active ? 'font-semibold text-[var(--text-primary)]' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                            }`}
                            style={{
                                backgroundColor: active ? `color-mix(in srgb, ${distro.color}, transparent 84%)` : undefined,
                            }}
                        >
                            <DistroIcon url={distro.iconUrl} name={distro.name} size={18} />
                            <span className="flex-1">{distro.name}</span>
                            <span className="text-[11px] font-mono text-[var(--text-muted)]">
                                {DISTRO_COUNTS[distro.id]}
                            </span>
                            {active ? (
                                <Check className="w-4 h-4 shrink-0" style={{ color: distro.color }} strokeWidth={2.5} />
                            ) : (
                                <span className="w-4 shrink-0" />
                            )}
                        </button>
                    );
                })}

                <div className="mt-1 pt-1.5 border-t border-[var(--border-primary)]">
                    {!resolverOpen ? (
                        <button
                            type="button"
                            onClick={() => {
                                setResolverOpen(true);
                                requestAnimationFrame(() => resolverInputRef.current?.focus());
                            }}
                            className="w-full py-1.5 px-2.5 rounded-[6px] text-left text-xs text-[var(--text-muted)] hover:text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
                        >
                            Don&apos;t see your distro?
                        </button>
                    ) : (
                        <div className="p-1 space-y-1.5">
                            <input
                                ref={resolverInputRef}
                                type="text"
                                value={resolverQuery}
                                onChange={(e) => setResolverQuery(e.target.value)}
                                placeholder="Mint, CachyOS, Bazzite..."
                                aria-label="Find compatible distribution"
                                className="w-full h-8 px-2.5 rounded-[6px] bg-[var(--bg-well)] border border-[var(--border-secondary)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/60 outline-none"
                            />
                            {aliasMatch && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        onSelect(aliasMatch.target);
                                        setIsOpen(false);
                                        analytics.distroSelected(aliasMatch.targetName);
                                    }}
                                    className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-[6px] bg-[var(--bg-tertiary)] text-xs text-left hover:brightness-110 transition-all cursor-pointer"
                                >
                                    <span className="text-[var(--text-secondary)] truncate">
                                        <strong className="text-[var(--text-primary)]">{aliasMatch.label}</strong> &rarr; {aliasMatch.targetName}
                                    </span>
                                    <span className="font-semibold text-[var(--text-primary)] shrink-0">Use</span>
                                </button>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </>
    ) : null;

    return (
        <>
            <button
                ref={buttonRef}
                type="button"
                onClick={() => setIsOpen(prev => !prev)}
                aria-haspopup="listbox"
                aria-expanded={isOpen}
                aria-label={`Select distribution, current: ${currentDistro?.name}`}
                className="inline-flex items-center gap-2 h-9 px-3 border border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] rounded-[7px] text-sm font-semibold text-[var(--text-primary)] transition-colors duration-150 cursor-pointer"
            >
                <DistroIcon url={currentDistro?.iconUrl || ''} name={currentDistro?.name || ''} size={18} />
                <span>{currentDistro?.name}</span>
                <ChevronDown className={`w-4 h-4 text-[var(--text-muted)] chevron-spring ${isOpen ? 'rotate-180' : ''}`} />
            </button>
            {mounted && typeof document !== 'undefined' && createPortal(dropdown, document.body)}
        </>
    );
}
