'use client';

import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';
import { distros, apps, isAppAvailable, type DistroId } from '@/lib/data';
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
    const buttonRef = useRef<HTMLButtonElement>(null);
    const listboxRef = useRef<HTMLDivElement>(null);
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

    const dropdown = isOpen && mounted ? (
        <>
            <div
                onClick={() => setIsOpen(false)}
                className="fixed inset-0 z-[9998] bg-black/15 backdrop-blur-[1px]"
            />
            <div
                ref={listboxRef}
                role="listbox"
                aria-label="Distributions"
                className="fixed z-[9999] min-w-[235px] max-h-[70vh] overflow-y-auto scrollbar-thin py-1.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-primary)] border-l-4 shadow-2xl dropdown-spring"
                style={{
                    top: dropdownPos.top,
                    right: dropdownPos.right,
                    borderLeftColor: currentDistro?.color || 'var(--accent)',
                }}
            >
                {distros.map((distro, i) => {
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
                            className={`w-full flex items-center gap-3 py-2.5 px-4 text-left text-sm transition-colors duration-150 ${
                                active ? 'font-semibold text-[var(--text-primary)]' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                            }`}
                            style={{
                                animation: `distroItemSlide 0.28s cubic-bezier(0.16, 1, 0.3, 1) ${i * 22}ms both`,
                                backgroundColor: active ? `color-mix(in srgb, ${distro.color}, transparent 85%)` : undefined,
                            }}
                        >
                            <DistroIcon url={distro.iconUrl} name={distro.name} size={19} />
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
                className="inline-flex items-center gap-2.5 h-9 pl-3 pr-3 border border-[var(--border-primary)] border-l-4 bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] rounded-lg text-sm font-medium text-[var(--text-primary)] transition-all duration-150 active:scale-[0.98]"
                style={{ borderLeftColor: currentDistro?.color || 'var(--accent)' }}
            >
                <DistroIcon url={currentDistro?.iconUrl || ''} name={currentDistro?.name || ''} size={18} />
                <span>{currentDistro?.name}</span>
                <ChevronDown className={`w-4 h-4 text-[var(--text-muted)] chevron-spring ${isOpen ? 'rotate-180' : ''}`} />
            </button>
            {mounted && typeof document !== 'undefined' && createPortal(dropdown, document.body)}
        </>
    );
}
