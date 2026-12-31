'use client';

import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, ChevronRight } from 'lucide-react';
import { distros, apps, isAppAvailable, type DistroId } from '@/lib/data';
import { analytics } from '@/lib/analytics';
import { DistroIcon } from './DistroIcon';
import { DistroResolverPanel } from './DistroResolverPanel';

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
    const [hasSwitchedView, setHasSwitchedView] = useState(false);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const listboxRef = useRef<HTMLDivElement>(null);
    const [dropdownPos, setDropdownPos] = useState({ top: 0, right: 0 });
    const currentDistro = distros.find(d => d.id === selectedDistro);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setMounted(true);
    }, []);

    useEffect(() => {
        if (!isOpen) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setResolverOpen(false);
            setHasSwitchedView(false);
            return;
        }
        if (buttonRef.current) {
            const rect = buttonRef.current.getBoundingClientRect();
            setDropdownPos({
                top: rect.bottom + 8,
                right: Math.max(12, window.innerWidth - rect.right),
            });
        }
        let rafId: number | null = null;
        if (!resolverOpen) {
            rafId = requestAnimationFrame(() => {
                const selectedBtn = listboxRef.current?.querySelector<HTMLButtonElement>('[aria-selected="true"]');
                selectedBtn?.focus();
            });
        }
        return () => {
            if (rafId !== null) cancelAnimationFrame(rafId);
        };
    }, [isOpen, resolverOpen]);

    useEffect(() => {
        if (!isOpen) return;
        const onFocusIn = (e: FocusEvent) => {
            const target = e.target as Node | null;
            if (!target) return;
            if (buttonRef.current?.contains(target) || listboxRef.current?.contains(target)) {
                return;
            }
            setIsOpen(false);
        };
        const onKey = (e: KeyboardEvent) => {
            if (resolverOpen) {
                if (e.key === 'Escape' && !e.defaultPrevented) {
                    e.preventDefault();
                    setHasSwitchedView(true);
                    setResolverOpen(false);
                }
                return;
            }
            if (e.key === 'Escape') {
                e.preventDefault();
                setIsOpen(false);
                buttonRef.current?.focus();
                return;
            }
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
        document.addEventListener('focusin', onFocusIn);
        window.addEventListener('keydown', onKey);
        window.addEventListener('resize', onResize);
        window.addEventListener('scroll', onScroll, true);
        return () => {
            document.removeEventListener('focusin', onFocusIn);
            window.removeEventListener('keydown', onKey);
            window.removeEventListener('resize', onResize);
            window.removeEventListener('scroll', onScroll, true);
        };
    }, [isOpen, resolverOpen]);

    const dropdown = isOpen && mounted ? (
        <>
            <div
                onClick={() => setIsOpen(false)}
                className="fixed inset-0 z-[9998]"
            />
            <div
                ref={listboxRef}
                role={resolverOpen ? 'dialog' : 'listbox'}
                aria-label={resolverOpen ? 'Find compatible distribution' : 'Distributions'}
                className="fixed z-[9999] w-[280px] max-h-[72vh] overflow-y-auto overflow-x-hidden scrollbar-thin p-2 rounded-[10px] bg-[var(--bg-secondary)] border border-[var(--border-secondary)] shadow-[0_18px_44px_rgba(0,0,0,0.44)] dropdown-spring-right"
                style={{
                    top: dropdownPos.top,
                    right: dropdownPos.right,
                }}
            >
                {resolverOpen ? (
                    <DistroResolverPanel
                        selectedDistro={selectedDistro}
                        compact
                        onBack={() => {
                            setHasSwitchedView(true);
                            setResolverOpen(false);
                        }}
                        onPick={(match) => {
                            onSelect(match.target);
                            setIsOpen(false);
                            analytics.distroSelected(match.targetName);
                        }}
                        onPickFlatpakFallback={() => {
                            onSelect('flatpak');
                            setIsOpen(false);
                            analytics.distroSelected('Flatpak');
                        }}
                    />
                ) : (
                    <div className={hasSwitchedView ? 'animate-mobile-slide-left' : ''}>
                        {distros.map((distro, idx) => {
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
                                    className={`w-full flex items-center gap-2.5 py-2 px-2.5 rounded-[6px] text-left text-sm pressable-row cursor-pointer ${
                                        hasSwitchedView ? '' : 'distro-option-enter'
                                    } ${
                                        active ? 'font-semibold text-[var(--text-primary)]' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                                    }`}
                                    style={{
                                        backgroundColor: active ? `color-mix(in srgb, ${distro.color}, transparent 84%)` : undefined,
                                        animationDelay: hasSwitchedView ? undefined : `${Math.min(idx * 14, 140)}ms`,
                                    }}
                                >
                                    <DistroIcon url={distro.iconUrl} name={distro.name} size={18} />
                                    <span className="flex-1">{distro.name}</span>
                                    <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                                        {DISTRO_COUNTS[distro.id]}
                                    </span>
                                    {active ? (
                                        <Check className="w-4 h-4 shrink-0 check-draw" style={{ color: `var(--distro-${distro.id})` }} strokeWidth={2.5} />
                                    ) : (
                                        <span className="w-4 shrink-0" />
                                    )}
                                </button>
                            );
                        })}

                        <div className="mt-1.5 pt-1.5 border-t border-[var(--border-primary)]">
                            <button
                                type="button"
                                onClick={() => {
                                    setHasSwitchedView(true);
                                    setResolverOpen(true);
                                }}
                                className="w-full flex items-center justify-between gap-2 py-2 px-2.5 rounded-[6px] text-left text-[12.5px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] pressable-row cursor-pointer"
                            >
                                <span>Don&apos;t see your distro?</span>
                                <ChevronRight className="w-3.5 h-3.5 opacity-70" />
                            </button>
                        </div>
                    </div>
                )}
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
                className="inline-flex items-center gap-2 h-9 px-3 border border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] hover:border-[var(--border-secondary)] rounded-[7px] text-sm font-semibold text-[var(--text-primary)] pressable cursor-pointer"
            >
                <DistroIcon url={currentDistro?.iconUrl || ''} name={currentDistro?.name || ''} size={18} />
                <span>{currentDistro?.name}</span>
                <ChevronDown className={`w-4 h-4 text-[var(--text-muted)] chevron-spring ${isOpen ? 'rotate-180' : ''}`} />
            </button>
            {mounted && typeof document !== 'undefined' && createPortal(dropdown, document.body)}
        </>
    );
}
