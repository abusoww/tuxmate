'use client';

import { useEffect, useRef } from 'react';
import { ArrowLeft, ChevronDown, Menu, Search, X } from 'lucide-react';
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

    const currentDistro = distros.find(d => d.id === selectedDistro);
    const distroColor = currentDistro?.color || 'var(--accent)';
    const isSearchVisible = searchOpen || searchQuery.length > 0;

    useEffect(() => {
        if (searchOpen) {
            requestAnimationFrame(() => inputRef.current?.focus());
        }
    }, [searchOpen]);

    useEffect(() => {
        const nav = navRef.current;
        const el = tabRefs.current.get(activeFilter);
        if (nav && el && typeof nav.scrollTo === 'function') {
            const targetLeft = el.offsetLeft - (nav.clientWidth - el.offsetWidth) / 2;
            nav.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
        }
    }, [activeFilter]);

    const handleCloseSearch = () => {
        onSearchChange('');
        onSearchOpenChange(false);
    };

    const setTabRef = (key: string) => (el: HTMLButtonElement | null) => {
        if (el) tabRefs.current.set(key, el);
        else tabRefs.current.delete(key);
    };

    return (
        <header className="sticky top-0 z-30 bg-[var(--bg-primary)]/94 backdrop-blur-md border-b border-[var(--border-primary)]">
            <div className="px-4 h-[54px] flex items-center justify-between gap-2">
                {isSearchVisible ? (
                    <div className="flex-1 flex items-center gap-1.5">
                        <button
                            type="button"
                            onClick={handleCloseSearch}
                            className="inline-flex items-center justify-center w-9 h-9 -ml-1.5 rounded-[7px] text-[var(--text-secondary)] active:bg-[var(--bg-hover)] shrink-0"
                            aria-label="Close search"
                        >
                            <ArrowLeft className="w-[18px] h-[18px]" />
                        </button>

                        <div className="flex-1 flex items-center gap-2 h-9 px-3 rounded-[7px] bg-[var(--bg-well)] border border-[var(--border-secondary)] focus-within:bg-[var(--bg-secondary)] transition-colors">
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
                                    className="inline-flex items-center justify-center w-6 h-6 rounded-full text-[var(--text-muted)] active:text-[var(--text-primary)] shrink-0"
                                    aria-label="Clear search"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            )}
                        </div>
                    </div>
                ) : (
                    <>
                        <div className="flex items-center gap-2.5 min-w-0">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src="/tuxmate.png"
                                alt="TuxMate"
                                className="w-[30px] h-[30px] object-contain shrink-0"
                                style={{ imageRendering: 'pixelated' }}
                            />
                            <h1 className="text-[19px] font-extrabold tracking-[-0.03em] text-[var(--text-primary)] leading-none truncate">
                                TuxMate
                            </h1>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                            <button
                                type="button"
                                onClick={onOpenDistroSheet}
                                aria-label={`Select distribution, current: ${currentDistro?.name}`}
                                className="inline-flex items-center gap-1.5 h-[34px] px-2.5 rounded-[7px] border border-[var(--border-primary)] bg-[var(--bg-secondary)] active:bg-[var(--bg-tertiary)] transition-colors"
                            >
                                <DistroIcon url={currentDistro?.iconUrl || ''} name={currentDistro?.name || ''} size={16} />
                                <span className="text-[13px] font-semibold text-[var(--text-primary)] max-w-[84px] truncate">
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
                                className="inline-flex items-center justify-center w-9 h-9 rounded-[7px] text-[var(--text-secondary)] active:bg-[var(--bg-hover)]"
                            >
                                <Search className="w-[18px] h-[18px]" />
                            </button>

                            <button
                                type="button"
                                onClick={onOpenMenuSheet}
                                aria-label="Open menu and settings"
                                className="inline-flex items-center justify-center w-9 h-9 -mr-1 rounded-[7px] text-[var(--text-secondary)] active:bg-[var(--bg-hover)]"
                            >
                                <Menu className="w-[18px] h-[18px]" />
                            </button>
                        </div>
                    </>
                )}
            </div>

            {searchQuery.trim() ? (
                <div className="px-4 h-9 flex items-center justify-between text-xs text-[var(--text-muted)] border-t border-[var(--border-primary)]">
                    <span>
                        <strong className="font-semibold text-[var(--text-primary)]">{searchMatchCount}</strong>{' '}
                        {searchMatchCount === 1 ? 'app' : 'apps'} in {searchCategoryCount}{' '}
                        {searchCategoryCount === 1 ? 'category' : 'categories'}
                    </span>
                    <button
                        type="button"
                        onClick={handleCloseSearch}
                        className="font-medium text-[var(--text-secondary)] active:text-[var(--text-primary)]"
                    >
                        Reset
                    </button>
                </div>
            ) : (
                <nav
                    ref={navRef}
                    aria-label="Application categories"
                    className="flex items-center gap-0.5 px-3 overflow-x-auto no-scrollbar"
                >
                    <button
                        ref={setTabRef('all')}
                        type="button"
                        onClick={() => onSelectFilter('all')}
                        aria-pressed={activeFilter === 'all'}
                        className={`relative inline-flex items-center h-[38px] px-2.5 text-[13px] font-semibold shrink-0 transition-colors ${
                            activeFilter === 'all'
                                ? 'text-[var(--text-primary)]'
                                : 'text-[var(--text-muted)]'
                        }`}
                    >
                        <span>All</span>
                        {activeFilter === 'all' && (
                            <span
                                className="absolute left-2.5 right-2.5 bottom-0 h-[2px] rounded-t"
                                style={{ backgroundColor: distroColor }}
                            />
                        )}
                    </button>

                    {selectedCount > 0 && (
                        <button
                            ref={setTabRef('selected')}
                            type="button"
                            onClick={() => onSelectFilter('selected')}
                            aria-pressed={activeFilter === 'selected'}
                            className={`relative inline-flex items-center gap-1.5 h-[38px] px-2.5 text-[13px] font-semibold shrink-0 transition-colors ${
                                activeFilter === 'selected'
                                    ? 'text-[var(--text-primary)]'
                                    : 'text-[var(--text-muted)]'
                            }`}
                        >
                            <span>Selected</span>
                            <span className="font-mono text-[11.5px] font-bold" style={{ color: distroColor }}>
                                {selectedCount}
                            </span>
                            {activeFilter === 'selected' && (
                                <span
                                    className="absolute left-2.5 right-2.5 bottom-0 h-[2px] rounded-t"
                                    style={{ backgroundColor: distroColor }}
                                />
                            )}
                        </button>
                    )}

                    {categories.map((cat) => {
                        const meta = MOBILE_CATEGORY_META[cat];
                        const active = activeFilter === cat;
                        const count = selectedCountByCategory[cat] || 0;

                        return (
                            <button
                                key={cat}
                                ref={setTabRef(cat)}
                                type="button"
                                onClick={() => onSelectFilter(cat)}
                                aria-pressed={active}
                                className={`relative inline-flex items-center gap-1.5 h-[38px] px-2.5 text-[13px] font-semibold shrink-0 transition-colors ${
                                    active
                                        ? 'text-[var(--text-primary)]'
                                        : 'text-[var(--text-muted)]'
                                }`}
                            >
                                <span>{meta.shortLabel}</span>
                                {count > 0 && (
                                    <span className="font-mono text-[11.5px] font-bold" style={{ color: meta.color }}>
                                        {count}
                                    </span>
                                )}
                                {active && (
                                    <span
                                        className="absolute left-2.5 right-2.5 bottom-0 h-[2px] rounded-t"
                                        style={{ backgroundColor: meta.color }}
                                    />
                                )}
                            </button>
                        );
                    })}
                </nav>
            )}
        </header>
    );
}
