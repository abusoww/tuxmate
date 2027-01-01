'use client';

import { useMemo } from 'react';
import { ChevronDown, ExternalLink } from 'lucide-react';
import { distros, type AppData, type Category, type DistroId } from '@/lib/data';
import type { DistroAliasMatch } from '@/lib/distroAliases';
import { buildAppRequestUrl } from '@/lib/utils';
import { DistroIcon } from '@/components/distro/DistroIcon';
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
    distroSuggestion?: DistroAliasMatch | null;
    onSwitchDistro?: (id: DistroId) => void;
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
    distroSuggestion,
    onSwitchDistro,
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
    const suggestedDistro = distroSuggestion
        ? distros.find(d => d.id === distroSuggestion.target) ?? null
        : null;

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
            <div className="px-4 pt-4 pb-24 space-y-4">
                {distroSuggestion && suggestedDistro && onSwitchDistro && (
                    <div className="p-3.5 rounded-[10px] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <DistroIcon url={suggestedDistro.iconUrl} name={suggestedDistro.name} size={22} />
                            <div className="min-w-0">
                                <p className="text-[13.5px] font-bold text-[var(--text-primary)] truncate">
                                    {distroSuggestion.label} &rarr; {suggestedDistro.name}
                                </p>
                                <p className="text-[12px] text-[var(--text-muted)] truncate">
                                    {distroSuggestion.reason}
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                onSwitchDistro(suggestedDistro.id);
                                onClearSearch();
                            }}
                            className="h-8 px-3 rounded-[7px] text-xs font-bold shrink-0"
                            style={{ backgroundColor: suggestedDistro.color, color: suggestedDistro.onColor }}
                        >
                            Switch
                        </button>
                    </div>
                )}

                {!distroSuggestion && (
                    <div className="py-16 text-center space-y-3">
                        {isSearching ? (
                            <>
                                <p className="text-[15px] text-[var(--text-secondary)]">
                                    No apps matched{' '}
                                    <code className="px-2 py-0.5 rounded bg-[var(--bg-secondary)] font-mono text-sm text-[var(--text-primary)]">
                                        {searchQuery}
                                    </code>
                                </p>
                                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                                    <button
                                        type="button"
                                        onClick={onClearSearch}
                                        className="px-4 py-2 rounded-[7px] border border-[var(--border-primary)] bg-[var(--bg-secondary)] text-sm font-semibold text-[var(--text-primary)]"
                                    >
                                        Clear search
                                    </button>
                                    <a
                                        href={buildAppRequestUrl(searchQuery)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[7px] border border-[var(--border-primary)] bg-[var(--bg-tertiary)] text-sm font-semibold text-[var(--text-secondary)]"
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
                                    className="px-4 py-2 rounded-[7px] border border-[var(--border-primary)] bg-[var(--bg-secondary)] text-sm font-semibold text-[var(--text-primary)]"
                                >
                                    Browse all apps
                                </button>
                            </>
                        )}
                    </div>
                )}
            </div>
        );
    }

    const viewKey = isSearching ? 'search' : `${selectedDistro}:${filterMode}`;

    return (
        <div
            key={viewKey}
            className="px-4 pt-4 pb-[calc(6.75rem+env(safe-area-inset-bottom))] space-y-8 animate-view-fade"
        >
            {distroSuggestion && suggestedDistro && onSwitchDistro && (
                <div className="p-3.5 rounded-[10px] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] flex items-center justify-between gap-3 animate-item-reveal">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <DistroIcon url={suggestedDistro.iconUrl} name={suggestedDistro.name} size={22} />
                        <div className="min-w-0">
                            <p className="text-[13.5px] font-bold text-[var(--text-primary)] truncate">
                                {distroSuggestion.label} &rarr; {suggestedDistro.name}
                            </p>
                            <p className="text-[12px] text-[var(--text-muted)] truncate">
                                {distroSuggestion.reason}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => {
                            onSwitchDistro(suggestedDistro.id);
                            onClearSearch();
                        }}
                        className="h-8 px-3 rounded-[7px] text-xs font-bold shrink-0 pressable"
                        style={{ backgroundColor: suggestedDistro.color, color: suggestedDistro.onColor }}
                    >
                        Switch
                    </button>
                </div>
            )}

            {visibleGroups.map(({ category, apps: categoryApps }, catIdx) => {
                const meta = MOBILE_CATEGORY_META[category];
                const Icon = meta.icon;
                const selectedInCat = categoryApps.filter(a => selectedApps.has(a.id)).length;
                const isExpanded = isSearching || !collapsedCategories.has(category);
                const animateIntro = catIdx <= 2;
                const mobileIntroDelay = Math.min(catIdx, 2) * 55;

                return (
                    <section
                        key={category}
                        ref={(el) => registerSectionRef?.(category, el)}
                        data-mobile-category={category}
                        aria-label={category}
                        className="scroll-mt-[106px]"
                    >
                        <button
                            type="button"
                            onClick={() => onToggleCategory(category)}
                            aria-expanded={isExpanded}
                            aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${category}`}
                            className={`${animateIntro ? 'intro-category-header ' : ''}w-full pt-1.5 pb-3 mb-1.5 px-1 flex items-center gap-2.5 text-left border-b-[2px] rounded-t-md active:bg-[var(--bg-hover)] pressable-row`}
                            style={{
                                borderBottomColor: `color-mix(in srgb, ${meta.color} 60%, var(--border-primary))`,
                                '--intro-delay': `${mobileIntroDelay}ms`,
                            } as React.CSSProperties}
                        >
                            <Icon className="w-[20px] h-[20px] shrink-0" style={{ color: meta.color }} strokeWidth={2.2} />
                            <h2 className="flex-1 text-[18.5px] font-extrabold tracking-[-0.025em] leading-tight text-[var(--text-primary)] truncate">
                                {category}
                            </h2>
                            {selectedInCat > 0 ? (
                                <span
                                    key={selectedInCat}
                                    className="font-mono text-[13px] font-bold shrink-0 badge-pop inline-block"
                                    style={{ color: meta.color }}
                                >
                                    {selectedInCat}
                                </span>
                            ) : (
                                <span className="font-mono text-[12px] font-medium text-[var(--text-subtle)] shrink-0 tabular-nums">
                                    {categoryApps.length}
                                </span>
                            )}
                            <ChevronDown
                                className={`w-[17px] h-[17px] text-[var(--text-muted)] chevron-spring shrink-0 ${
                                    isExpanded ? 'rotate-0' : '-rotate-90'
                                }`}
                            />
                        </button>

                        <div
                            className={`grid collapsible-grid ${
                                isExpanded ? 'grid-rows-[1fr] opacity-100 visible' : 'grid-rows-[0fr] opacity-0 invisible'
                            }`}
                        >
                            <div className="overflow-hidden" inert={!isExpanded}>
                                <div
                                    className={`divide-y divide-[var(--border-primary)]/60${animateIntro ? ' intro-category-items' : ''}`}
                                    style={{ '--intro-delay': `${mobileIntroDelay}ms` } as React.CSSProperties}
                                >
                                    {categoryApps.map((app, appIdx) => {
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
                                                priority={catIdx === 0 && appIdx < 10}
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
