'use client';

import { useEffect, useLayoutEffect, useRef, useState, useCallback } from 'react';
import { ArrowLeft, ChevronDown, Layers, Menu, Search, CheckCircle2, X } from 'lucide-react';
import { categories, distros, type Category, type DistroId } from '@/lib/data';
import { DistroIcon } from '@/components/distro/DistroIcon';
import { MOBILE_CATEGORY_META } from './mobileMeta';

export type MobileCategoryFilter = 'all' | 'selected' | Category;

interface MobileHeaderProps {
    selectedDistro: DistroId;
    useFlatpakFallback: boolean;
    selectedCount: number;
    selectedCountByCategory: Record<Category, number>;
    searchQuery: string;
    onSearchChange: (query: string) => void;
    searchOpen: boolean;
    onSearchOpenChange: (open: boolean) => void;
    searchMatchCount: number;
    searchCategoryCount: number;
    activeFilter: MobileCategoryFilter;
    onSelectFilter: (filter: MobileCategoryFilter) => void;
    onOpenDistroSheet: () => void;
    onOpenMenuSheet: () => void;
}

export function MobileHeader({
    selectedDistro,
    useFlatpakFallback,
    selectedCount,
    selectedCountByCategory,
    searchQuery,
    onSearchChange,
    searchOpen,
    onSearchOpenChange,
    searchMatchCount,
    searchCategoryCount,
    activeFilter,
    onSelectFilter,
    onOpenDistroSheet,
    onOpenMenuSheet,
}: MobileHeaderProps) {
    const inputRef = useRef<HTMLInputElement>(null);
    const navRef = useRef<HTMLElement>(null);
    const tabRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
    const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
        left: 0,
        width: 0,
        ready: false,
    });
    const [scrollFades, setScrollFades] = useState<{ left: boolean; right: boolean }>({
        left: false,
        right: true,
    });

    const currentDistro = distros.find(d => d.id === selectedDistro);
    const distroTextColor = `var(--distro-${selectedDistro})`;
    const isSearchVisible = searchOpen || searchQuery.length > 0;

    const activeAccentColor =
        activeFilter === 'all' || activeFilter === 'selected'
            ? distroTextColor
            : MOBILE_CATEGORY_META[activeFilter]?.color || distroTextColor;

    const syncIndicator = useCallback(() => {
        const el = tabRefs.current.get(activeFilter);
        if (!el) return;
        const inset = 10;
        const width = Math.max(16, el.offsetWidth - inset * 2);
        const left = el.offsetLeft + inset;
        setIndicator(prev =>
            prev.left === left && prev.width === width && prev.ready
                ? prev
                : { left, width, ready: true }
        );
    }, [activeFilter]);

    const syncScrollFades = useCallback(() => {
        const nav = navRef.current;
        if (!nav) return;
        const canLeft = nav.scrollLeft > 8;
        const canRight = nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 8;
        setScrollFades(prev =>
            prev.left === canLeft && prev.right === canRight
                ? prev
                : { left: canLeft, right: canRight }
        );
    }, []);

    useEffect(() => {
        if (searchOpen) {
            requestAnimationFrame(() => inputRef.current?.focus());
        }
    }, [searchOpen]);

    useLayoutEffect(() => {
        if (searchQuery.trim()) return;
        syncIndicator();
        syncScrollFades();
    }, [activeFilter, selectedCount, searchQuery, syncIndicator, syncScrollFades]);

    useEffect(() => {
        if (searchQuery.trim()) return;
        const nav = navRef.current;
        const el = tabRefs.current.get(activeFilter);
        if (nav && el && typeof nav.scrollTo === 'function') {
            const targetLeft = el.offsetLeft - (nav.clientWidth - el.offsetWidth) / 2;
            nav.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
        }
    }, [activeFilter, searchQuery]);

    useEffect(() => {
        const onResize = () => {
            syncIndicator();
            syncScrollFades();
        };
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, [syncIndicator, syncScrollFades]);

    const handleCloseSearch = () => {
        onSearchChange('');
        onSearchOpenChange(false);
    };

    const setTabRef = (key: string) => (el: HTMLButtonElement | null) => {
        if (el) tabRefs.current.set(key, el);
        else tabRefs.current.delete(key);
    };

    return (
        <header className="sticky top-0 z-30 bg-[var(--bg-primary)]/95 backdrop-blur-md border-b border-[var(--border-secondary)]/80">
            <div className="px-3 min-[360px]:px-4 h-[54px] flex items-center justify-between gap-1.5 min-[360px]:gap-2">
                {isSearchVisible ? (
                    <div className="flex-1 flex items-center gap-1.5 animate-mobile-tab">
                        <button
                            type="button"
                            onClick={handleCloseSearch}
                            className="inline-flex items-center justify-center w-9 h-9 -ml-1.5 rounded-[7px] text-[var(--text-secondary)] active:bg-[var(--bg-hover)] pressable shrink-0"
                            aria-label="Close search"
                        >
                            <ArrowLeft className="w-[18px] h-[18px]" />
                        </button>

                        <div className="flex-1 flex items-center gap-2 h-9 px-3 rounded-[8px] bg-[var(--bg-well)] border border-[var(--border-secondary)] focus-within:bg-[var(--bg-secondary)] transition-colors">
                            <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                            <input
                                ref={inputRef}
                                type="search"
                                value={searchQuery}
                                onChange={(e) => onSearchChange(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Escape') {
                                        e.preventDefault();
                                        handleCloseSearch();
                                    } else if (e.key === 'Enter') {
                                        e.currentTarget.blur();
                                    }
                                }}
                                placeholder="Search apps, packages, or distro..."
                                aria-label="Search applications"
                                // 16px prevents iOS Safari from auto-zooming the viewport on focus.
                                className="flex-1 min-w-0 bg-transparent text-[16px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/60 outline-none [&::-webkit-search-cancel-button]:hidden"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        onSearchChange('');
                                        inputRef.current?.focus();
                                    }}
                                    className="inline-flex items-center justify-center w-6 h-6 rounded-full text-[var(--text-muted)] active:text-[var(--text-primary)] pressable shrink-0"
                                    aria-label="Clear search"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            )}
                        </div>
                    </div>
                ) : (
                    <>
                        <div className="flex items-center gap-2 min-[360px]:gap-2.5 shrink-0">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src="/tuxmate.png"
                                alt="TuxMate"
                                className="w-[28px] h-[28px] min-[360px]:w-[30px] min-[360px]:h-[30px] object-contain shrink-0"
                                style={{ imageRendering: 'pixelated' }}
                            />
                            <h1 className="text-[17.5px] min-[360px]:text-[19px] font-extrabold tracking-[-0.03em] text-[var(--text-primary)] leading-none whitespace-nowrap">
                                TuxMate
                            </h1>
                        </div>

                        <div className="flex items-center gap-0.5 min-[360px]:gap-1 min-w-0">
                            <button
                                type="button"
                                onClick={onOpenDistroSheet}
                                aria-label={`Select distribution, current: ${currentDistro?.name}`}
                                className="inline-flex items-center gap-1.5 h-[34px] px-2 min-[360px]:px-2.5 rounded-[8px] border border-[var(--border-secondary)]/85 bg-[var(--bg-secondary)] active:bg-[var(--bg-tertiary)] pressable min-w-0"
                            >
                                <DistroIcon url={currentDistro?.iconUrl || ''} name={currentDistro?.name || ''} size={16} />
                                <span className="text-[12.5px] min-[360px]:text-[13px] font-semibold text-[var(--text-primary)] max-w-[66px] min-[360px]:max-w-[92px] truncate">
                                    {currentDistro?.name}
                                </span>
                                {useFlatpakFallback && (
                                    <span
                                        className="w-1.5 h-1.5 rounded-full bg-[#4A90D9] shrink-0"
                                        title="Flatpak fallback enabled"
                                    />
                                )}
                                <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                            </button>

                            <button
                                type="button"
                                onClick={() => onSearchOpenChange(true)}
                                aria-label="Search applications"
                                className="inline-flex items-center justify-center w-9 h-9 rounded-[8px] text-[var(--text-secondary)] active:bg-[var(--bg-hover)] pressable"
                            >
                                <Search className="w-[18px] h-[18px]" />
                            </button>

                            <button
                                type="button"
                                onClick={onOpenMenuSheet}
                                aria-label="Open menu and settings"
                                className="inline-flex items-center justify-center w-9 h-9 -mr-1 rounded-[8px] text-[var(--text-secondary)] active:bg-[var(--bg-hover)] pressable"
                            >
                                <Menu className="w-[18px] h-[18px]" />
                            </button>
                        </div>
                    </>
                )}
            </div>

            {searchQuery.trim() ? (
                <div className="px-4 h-10 flex items-center justify-between text-xs text-[var(--text-muted)] bg-[var(--bg-well)]/75 border-t border-[var(--border-primary)] animate-mobile-tab">
                    <span>
                        <strong className="font-semibold text-[var(--text-primary)]">{searchMatchCount}</strong>{' '}
                        {searchMatchCount === 1 ? 'app' : 'apps'} in {searchCategoryCount}{' '}
                        {searchCategoryCount === 1 ? 'category' : 'categories'}
                    </span>
                    <button
                        type="button"
                        onClick={handleCloseSearch}
                        className="font-semibold text-[var(--text-secondary)] active:text-[var(--text-primary)] pressable"
                    >
                        Reset
                    </button>
                </div>
            ) : (
                <div className="relative bg-[var(--bg-well)]/80 border-t border-[var(--border-primary)]">
                    <div
                        aria-hidden="true"
                        className={`pointer-events-none absolute left-0 top-0 bottom-0 w-7 z-10 bg-gradient-to-r from-[var(--bg-well)] to-transparent transition-opacity duration-200 ${
                            scrollFades.left ? 'opacity-100' : 'opacity-0'
                        }`}
                    />
                    <div
                        aria-hidden="true"
                        className={`pointer-events-none absolute right-0 top-0 bottom-0 w-9 z-10 bg-gradient-to-l from-[var(--bg-well)] to-transparent transition-opacity duration-200 ${
                            scrollFades.right ? 'opacity-100' : 'opacity-0'
                        }`}
                    />

                    <nav
                        ref={navRef}
                        onScroll={syncScrollFades}
                        aria-label="Application categories"
                        className="relative flex items-center gap-1 px-3 overflow-x-auto no-scrollbar"
                    >
                        {indicator.ready && (
                            <span
                                aria-hidden="true"
                                className="pointer-events-none absolute bottom-0 left-0 h-[2.5px] rounded-t-full z-10 drawer-tab-indicator"
                                style={{
                                    width: `${indicator.width}px`,
                                    transform: `translateX(${indicator.left}px)`,
                                    backgroundColor: activeAccentColor,
                                    transition: 'transform 260ms var(--ease-out), width 260ms var(--ease-out), background-color 220ms ease',
                                }}
                            />
                        )}

                        <button
                            ref={setTabRef('all')}
                            type="button"
                            onClick={() => onSelectFilter('all')}
                            aria-pressed={activeFilter === 'all'}
                            className={`relative inline-flex items-center gap-1.5 h-[44px] px-2.5 text-[13.5px] shrink-0 pressable ${
                                activeFilter === 'all'
                                    ? 'font-bold text-[var(--text-primary)]'
                                    : 'font-medium text-[var(--text-secondary)]/80 active:text-[var(--text-primary)]'
                            }`}
                        >
                            <Layers
                                className="w-[14px] h-[14px] shrink-0 transition-colors duration-200"
                                style={{ color: activeFilter === 'all' ? distroTextColor : 'var(--text-muted)' }}
                                strokeWidth={2.1}
                            />
                            <span>All</span>
                        </button>

                        {selectedCount > 0 && (
                            <button
                                ref={setTabRef('selected')}
                                type="button"
                                onClick={() => onSelectFilter('selected')}
                                aria-pressed={activeFilter === 'selected'}
                                className={`relative inline-flex items-center gap-1.5 h-[44px] px-2.5 text-[13.5px] shrink-0 pressable ${
                                    activeFilter === 'selected'
                                        ? 'font-bold text-[var(--text-primary)]'
                                        : 'font-medium text-[var(--text-secondary)]/80 active:text-[var(--text-primary)]'
                                }`}
                            >
                                <CheckCircle2
                                    className="w-[14px] h-[14px] shrink-0 transition-colors duration-200"
                                    style={{ color: distroTextColor }}
                                    strokeWidth={2.1}
                                />
                                <span>Selected</span>
                                <span
                                    key={selectedCount}
                                    className="font-mono text-[12px] font-bold badge-pop inline-block"
                                    style={{ color: distroTextColor }}
                                >
                                    {selectedCount}
                                </span>
                            </button>
                        )}

                        {categories.map((cat) => {
                            const meta = MOBILE_CATEGORY_META[cat];
                            const Icon = meta.icon;
                            const active = activeFilter === cat;
                            const count = selectedCountByCategory[cat] || 0;

                            return (
                                <button
                                    key={cat}
                                    ref={setTabRef(cat)}
                                    type="button"
                                    onClick={() => onSelectFilter(cat)}
                                    aria-pressed={active}
                                    className={`relative inline-flex items-center gap-1.5 h-[44px] px-2.5 text-[13.5px] shrink-0 pressable ${
                                        active
                                            ? 'font-bold text-[var(--text-primary)]'
                                            : 'font-medium text-[var(--text-secondary)]/80 active:text-[var(--text-primary)]'
                                    }`}
                                >
                                    <Icon
                                        className="w-[14px] h-[14px] shrink-0 transition-[transform,opacity] duration-200 ease-[var(--ease-out)]"
                                        style={{
                                            color: meta.color,
                                            opacity: active ? 1 : 0.72,
                                            transform: active ? 'scale(1.06)' : 'scale(1)',
                                        }}
                                        strokeWidth={active ? 2.25 : 2}
                                    />
                                    <span>{meta.shortLabel}</span>
                                    {count > 0 && (
                                        <span
                                            key={count}
                                            className="font-mono text-[12px] font-bold badge-pop inline-block"
                                            style={{ color: meta.color }}
                                        >
                                            {count}
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </nav>
                </div>
            )}
        </header>
    );
}
