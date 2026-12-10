'use client';

import { useEffect, useRef } from 'react';
import { ArrowLeft, ChevronDown, Menu, Search, X, Check } from 'lucide-react';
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
    const pillRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

    const currentDistro = distros.find(d => d.id === selectedDistro);
    const distroColor = currentDistro?.color || 'var(--accent)';
    const distroOnColor = currentDistro?.onColor || '#ffffff';
    const isSearchVisible = searchOpen || searchQuery.length > 0;

    useEffect(() => {
        if (searchOpen) {
            requestAnimationFrame(() => inputRef.current?.focus());
        }
    }, [searchOpen]);

    useEffect(() => {
        const nav = navRef.current;
        const el = pillRefs.current.get(activeFilter);
        if (nav && el && typeof nav.scrollTo === 'function') {
            const targetLeft = el.offsetLeft - (nav.clientWidth - el.offsetWidth) / 2;
            nav.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
        }
    }, [activeFilter]);

    const handleCloseSearch = () => {
        onSearchChange('');
        onSearchOpenChange(false);
    };

    const setPillRef = (key: string) => (el: HTMLButtonElement | null) => {
        if (el) pillRefs.current.set(key, el);
        else pillRefs.current.delete(key);
    };

    return (
        <header className="sticky top-0 z-30 bg-[var(--bg-primary)]/92 backdrop-blur-md border-b border-[var(--border-primary)]/60">
            <div className="px-3.5 h-[54px] flex items-center justify-between gap-2">
                {isSearchVisible ? (
                    <div className="flex-1 flex items-center gap-2 animate-mobile-search">
                        <button
                            type="button"
                            onClick={handleCloseSearch}
                            className="inline-flex items-center justify-center w-9 h-9 rounded-xl text-[var(--text-secondary)] active:bg-[var(--bg-hover)] active:scale-95 transition-all shrink-0"
                            aria-label="Close search"
                        >
                            <ArrowLeft className="w-[18px] h-[18px]" />
                        </button>

                        <div className="flex-1 flex items-center gap-2 h-10 px-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-secondary)] focus-within:border-[var(--accent)] transition-colors">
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
                                placeholder="Search apps..."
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
                                    className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[var(--bg-tertiary)] text-[var(--text-secondary)] active:scale-90 transition-transform shrink-0"
                                    aria-label="Clear search"
                                >
                                    <X className="w-3.5 h-3.5" />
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
                                className="w-8 h-8 object-contain shrink-0"
                            />
                            <span className="font-heading text-[18px] font-extrabold tracking-tight text-[var(--text-primary)] leading-none truncate">
                                TuxMate
                            </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                            <button
                                type="button"
                                onClick={onOpenDistroSheet}
                                aria-label={`Select distribution, current: ${currentDistro?.name}`}
                                className="inline-flex items-center gap-1.5 h-9 pl-2.5 pr-2 rounded-xl border border-[var(--border-primary)] border-l-[3px] bg-[var(--bg-secondary)]/85 active:bg-[var(--bg-hover)] active:scale-[0.96] transition-transform duration-150"
                                style={{ borderLeftColor: distroColor }}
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
                                className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-[var(--border-primary)]/80 bg-[var(--bg-secondary)]/65 text-[var(--text-secondary)] active:bg-[var(--bg-hover)] active:scale-[0.94] transition-transform duration-150"
                            >
                                <Search className="w-[17px] h-[17px]" />
                            </button>

                            <button
                                type="button"
                                onClick={onOpenMenuSheet}
                                aria-label="Open menu and settings"
                                className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-[var(--border-primary)]/80 bg-[var(--bg-secondary)]/65 text-[var(--text-secondary)] active:bg-[var(--bg-hover)] active:scale-[0.94] transition-transform duration-150"
                            >
                                <Menu className="w-[17px] h-[17px]" />
                            </button>
                        </div>
                    </>
                )}
            </div>

            {searchQuery.trim() ? (
                <div className="px-4 h-9 flex items-center justify-between text-xs text-[var(--text-muted)] border-t border-[var(--border-primary)]/40 bg-[var(--bg-secondary)]/30">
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
                    className="flex items-center gap-1.5 px-3.5 pt-1 pb-2.5 overflow-x-auto no-scrollbar"
                >
                    <button
                        ref={setPillRef('all')}
                        type="button"
                        onClick={() => onSelectFilter('all')}
                        aria-pressed={activeFilter === 'all'}
                        className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-[12.5px] font-semibold shrink-0 border transition-[transform,background-color,border-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.93] ${
                            activeFilter === 'all'
                                ? 'bg-[var(--text-primary)] text-[var(--bg-primary)] border-transparent shadow-xs'
                                : 'bg-[var(--bg-secondary)]/75 text-[var(--text-secondary)] border-[var(--border-primary)]/80'
                        }`}
                    >
                        All
                    </button>

                    {selectedCount > 0 && (
                        <button
                            ref={setPillRef('selected')}
                            type="button"
                            onClick={() => onSelectFilter('selected')}
                            aria-pressed={activeFilter === 'selected'}
                            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-[12.5px] font-semibold shrink-0 border transition-[transform,background-color,border-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.93] animate-mobile-pill"
                            style={
                                activeFilter === 'selected'
                                    ? {
                                        backgroundColor: distroColor,
                                        borderColor: distroColor,
                                        color: distroOnColor,
                                    }
                                    : {
                                        backgroundColor: `color-mix(in srgb, ${distroColor}, transparent 86%)`,
                                        borderColor: `color-mix(in srgb, ${distroColor}, transparent 60%)`,
                                        color: 'var(--text-primary)',
                                    }
                            }
                        >
                            <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.75} />
                            <span>Selected</span>
                            <span
                                key={selectedCount}
                                className="font-mono text-[11px] font-bold px-1.5 py-px rounded-full animate-mobile-count"
                                style={{
                                    backgroundColor:
                                        activeFilter === 'selected'
                                            ? 'rgba(255,255,255,0.22)'
                                            : `color-mix(in srgb, ${distroColor}, transparent 76%)`,
                                }}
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
                                ref={setPillRef(cat)}
                                type="button"
                                onClick={() => onSelectFilter(cat)}
                                aria-pressed={active}
                                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-[12.5px] font-medium shrink-0 border transition-[transform,background-color,border-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.93]"
                                style={
                                    active
                                        ? {
                                            backgroundColor: `color-mix(in srgb, ${meta.color}, transparent 82%)`,
                                            borderColor: `color-mix(in srgb, ${meta.color}, transparent 35%)`,
                                            color: 'var(--text-primary)',
                                            fontWeight: 600,
                                        }
                                        : {
                                            backgroundColor: 'color-mix(in srgb, var(--bg-secondary), transparent 20%)',
                                            borderColor: 'color-mix(in srgb, var(--border-primary), transparent 20%)',
                                            color: 'var(--text-secondary)',
                                        }
                                }
                            >
                                <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: meta.color }} />
                                <span>{meta.shortLabel}</span>
                                {count > 0 && (
                                    <span
                                        key={count}
                                        className="font-mono text-[10.5px] font-bold px-1.5 py-px rounded-full animate-mobile-count"
                                        style={{
                                            backgroundColor: `color-mix(in srgb, ${meta.color}, transparent 80%)`,
                                            color: meta.color,
                                        }}
                                    >
                                        {count}
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </nav>
            )}
        </header>
    );
}
