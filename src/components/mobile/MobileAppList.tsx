'use client';

import { useMemo } from 'react';
import { ChevronDown, ExternalLink } from 'lucide-react';
import { type AppData, type Category, type DistroId } from '@/lib/data';
import { buildAppRequestUrl } from '@/lib/utils';
import { MOBILE_CATEGORY_META } from './mobileMeta';
import { MobileAppRow } from './MobileAppRow';

interface CategoryGroup {
    category: Category;
    apps: AppData[];
}

interface MobileAppListProps {
    groups: CategoryGroup[];
    filterMode: 'all' | 'selected';
    collapsedCategories: Set<Category>;
    onToggleCategory: (category: Category) => void;
    registerSectionRef?: (category: Category, el: HTMLElement | null) => void;
    searchQuery: string;
    selectedDistro: DistroId;
    selectedApps: Set<string>;
    isAppAvailable: (id: string) => boolean;
    isFlatpakFallback: (id: string) => boolean;
    useFlatpakFallback: boolean;
    isVerified: (distro: DistroId, packageName: string) => boolean;
    getVerificationSource: (distro: DistroId, packageName: string) => 'flathub' | 'snap' | null;
    onToggleApp: (id: string) => void;
    onInspectUnavailable: (app: AppData) => void;
    onClearSearch: () => void;
    onResetFilter: () => void;
}

export function MobileAppList({
    groups,
    filterMode,
    collapsedCategories,
    onToggleCategory,
    registerSectionRef,
    searchQuery,
    selectedDistro,
    selectedApps,
    isAppAvailable,
    isFlatpakFallback,
    useFlatpakFallback,
    isVerified,
    getVerificationSource,
    onToggleApp,
    onInspectUnavailable,
    onClearSearch,
    onResetFilter,
}: MobileAppListProps) {
    const isSearching = searchQuery.trim().length > 0;

    const visibleGroups = useMemo(() => {
        return groups
            .map(({ category, apps: catApps }) => {
                if (!isSearching && filterMode === 'selected') {
                    const picked = catApps.filter(a => selectedApps.has(a.id));
                    return { category, apps: picked };
                }

                return { category, apps: catApps };
            })
            .filter((g): g is CategoryGroup => Boolean(g && g.apps.length > 0));
    }, [groups, filterMode, isSearching, selectedApps]);

    if (visibleGroups.length === 0) {
        return (
            <div className="px-5 py-20 text-center space-y-3 animate-mobile-list">
                {isSearching ? (
                    <>
                        <p className="text-[15px] text-[var(--text-secondary)]">
                            No apps matched{' '}
                            <code className="px-2 py-0.5 rounded-md bg-[var(--bg-secondary)] border border-[var(--border-primary)] font-mono text-sm text-[var(--text-primary)]">
                                {searchQuery}
                            </code>
                        </p>
                        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                            <button
                                type="button"
                                onClick={onClearSearch}
                                className="px-4 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-secondary)] active:bg-[var(--bg-hover)] text-sm font-semibold text-[var(--text-primary)] transition-transform active:scale-95"
                            >
                                Clear search
                            </button>
                            <a
                                href={buildAppRequestUrl(searchQuery)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-tertiary)] active:bg-[var(--bg-hover)] text-sm font-semibold text-[var(--text-secondary)] transition-transform active:scale-95"
                            >
                                <span>Request on GitHub</span>
                                <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                        </div>
                    </>
                ) : (
                    <>
                        <p className="text-[15px] text-[var(--text-secondary)]">
                            No apps selected yet
                        </p>
                        <button
                            type="button"
                            onClick={onResetFilter}
                            className="px-4 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-secondary)] active:bg-[var(--bg-hover)] text-sm font-semibold text-[var(--text-primary)] transition-transform active:scale-95"
                        >
                            Browse all apps
                        </button>
                    </>
                )}
            </div>
        );
    }

    const viewKey = isSearching ? 'search' : `${selectedDistro}:${filterMode}`;

    return (
        <div
            key={viewKey}
            className="px-3.5 pt-3.5 pb-[calc(6.5rem+env(safe-area-inset-bottom))] space-y-4 animate-mobile-list"
        >
            {visibleGroups.map(({ category, apps: categoryApps }, groupIdx) => {
                const meta = MOBILE_CATEGORY_META[category];
                const Icon = meta.icon;
                const availableInCat = categoryApps.filter(a => isAppAvailable(a.id)).length;
                const selectedInCat = categoryApps.filter(a => selectedApps.has(a.id)).length;
                const isExpanded = isSearching || !collapsedCategories.has(category);

                return (
                    <section
                        key={category}
                        ref={(el) => registerSectionRef?.(category, el)}
                        data-mobile-category={category}
                        aria-label={category}
                        className="scroll-mt-[112px] rounded-2xl border border-[var(--border-primary)]/85 bg-[var(--bg-secondary)]/55 overflow-hidden shadow-[0_2px_10px_rgba(0,0,0,0.1)] animate-mobile-row"
                        style={{ animationDelay: `${Math.min(groupIdx * 40, 160)}ms` }}
                    >
                        <button
                            type="button"
                            onClick={() => onToggleCategory(category)}
                            aria-expanded={isExpanded}
                            aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${category}`}
                            className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2 border-l-[3.5px] text-left active:brightness-110 transition-colors ${
                                isExpanded ? 'border-b border-b-[var(--border-primary)]/60' : ''
                            }`}
                            style={{
                                borderLeftColor: meta.color,
                                backgroundColor: `color-mix(in srgb, ${meta.color}, transparent 90%)`,
                            }}
                        >
                            <div className="flex items-center gap-2 min-w-0">
                                <Icon className="w-4 h-4 shrink-0" style={{ color: meta.color }} />
                                <h2 className="font-heading text-[14.5px] font-bold tracking-tight text-[var(--text-primary)] truncate">
                                    {category}
                                </h2>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                                {selectedInCat > 0 && (
                                    <span
                                        key={selectedInCat}
                                        className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-full animate-mobile-count"
                                        style={{
                                            color: meta.color,
                                            backgroundColor: `color-mix(in srgb, ${meta.color}, transparent 82%)`,
                                        }}
                                    >
                                        {selectedInCat} picked
                                    </span>
                                )}
                                <span className="font-mono text-[11px] text-[var(--text-muted)]">
                                    {availableInCat}
                                </span>
                                <ChevronDown
                                    className={`w-4 h-4 text-[var(--text-muted)] chevron-spring ${
                                        isExpanded ? 'rotate-0' : '-rotate-90'
                                    }`}
                                />
                            </div>
                        </button>

                        <div
                            className={`grid transition-[grid-template-rows,opacity] duration-250 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                                isExpanded ? 'grid-rows-[1fr] opacity-100 visible' : 'grid-rows-[0fr] opacity-0 invisible'
                            }`}
                        >
                            <div className="overflow-hidden" inert={!isExpanded}>
                                <div className="divide-y divide-[var(--border-primary)]/45">
                                    {categoryApps.map((app) => {
                                        const available = isAppAvailable(app.id);
                                        const fallbackFlatpak = isFlatpakFallback(app.id);
                                        const verifyDistro: DistroId | null = fallbackFlatpak
                                            ? 'flatpak'
                                            : selectedDistro === 'flatpak' || selectedDistro === 'snap'
                                                ? selectedDistro
                                                : null;
                                        const verifyPkg = verifyDistro ? app.targets?.[verifyDistro] || '' : '';

                                        return (
                                            <MobileAppRow
                                                key={app.id}
                                                app={app}
                                                isSelected={selectedApps.has(app.id)}
                                                isAvailable={available}
                                                isFlatpakFallback={fallbackFlatpak}
                                                useFlatpakFallback={useFlatpakFallback}
                                                selectedDistro={selectedDistro}
                                                categoryColor={meta.color}
                                                isVerified={verifyDistro ? isVerified(verifyDistro, verifyPkg) : false}
                                                verificationSource={verifyDistro ? getVerificationSource(verifyDistro, verifyPkg) : null}
                                                onToggle={() => onToggleApp(app.id)}
                                                onInspectUnavailable={onInspectUnavailable}
                                            />
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    </section>
                );
            })}
        </div>
    );
}
