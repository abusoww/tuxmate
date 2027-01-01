'use client';

import { memo } from 'react';
import { type DistroId, type AppData, type Category } from '@/lib/data';
import { analytics } from '@/lib/analytics';
import type { TooltipPayload } from '@/hooks/useTooltip';
import { CategoryHeader } from './CategoryHeader';
import { AppItem } from './AppItem';

interface CategorySectionProps {
    category: Category;
    categoryApps: AppData[];
    selectedApps: Set<string>;
    isAppAvailable: (id: string) => boolean;
    isFlatpakFallback: (id: string) => boolean;
    useFlatpakFallback: boolean;
    selectedDistro: DistroId;
    toggleApp: (id: string) => void;
    isExpanded: boolean;
    onToggleExpanded: () => void;
    focusedId: string | undefined;
    focusedType: 'category' | 'app' | undefined;
    tabStop: string | undefined;
    onTooltipEnter: (payload: TooltipPayload, e: React.SyntheticEvent<HTMLElement>, delayMs?: number) => void;
    onTooltipLeave: () => void;
    introDelayMs?: number;
    isAboveFold?: boolean;
    priorityIconLimit?: number;
    onCategoryFocus?: (fromKeyboard?: boolean) => void;
    onAppFocus?: (appId: string, fromKeyboard?: boolean) => void;
    isVerified?: (distro: DistroId, packageName: string) => boolean;
    getVerificationSource?: (distro: DistroId, packageName: string) => 'flathub' | 'snap' | null;
}

const CATEGORY_COLORS: Record<Category, string> = {
    'Web Browsers': 'orange',
    'Communication': 'blue',
    'Media': 'yellow',
    'Gaming': 'purple',
    'Office': 'indigo',
    'Creative': 'cyan',
    'System': 'red',
    'File Sharing': 'teal',
    'Security': 'green',
    'VPN & Network': 'emerald',
    'Dev: Editors': 'sky',
    'Dev: Languages': 'rose',
    'Dev: Tools': 'slate',
    'Terminal': 'zinc',
    'CLI Tools': 'gray',
    'Ricing': 'violet',
    'AI Tools': 'fuchsia',
};

function CategorySectionComponent({
    category,
    categoryApps,
    selectedApps,
    isAppAvailable,
    isFlatpakFallback,
    useFlatpakFallback,
    selectedDistro,
    toggleApp,
    isExpanded,
    onToggleExpanded,
    focusedId,
    focusedType,
    tabStop,
    onTooltipEnter,
    onTooltipLeave,
    introDelayMs = 0,
    isAboveFold = false,
    priorityIconLimit = 0,
    onCategoryFocus,
    onAppFocus,
    isVerified,
    getVerificationSource,
}: CategorySectionProps) {
    const selectedInCategory = categoryApps.filter(a => selectedApps.has(a.id)).length;
    const isCategoryFocused = focusedType === 'category' && focusedId === category;
    const color = CATEGORY_COLORS[category] || 'gray';

    return (
        <section className="mb-7 md:mb-8">
            <CategoryHeader
                category={category}
                isExpanded={isExpanded}
                isFocused={isCategoryFocused}
                isTabStop={tabStop === `category:${category}`}
                onToggle={() => {
                    const willExpand = !isExpanded;
                    onToggleExpanded();
                    if (willExpand) analytics.categoryExpanded(category);
                    else analytics.categoryCollapsed(category);
                }}
                selectedCount={selectedInCategory}
                onFocus={onCategoryFocus}
                color={color}
                introDelayMs={introDelayMs}
                animateIntro={isAboveFold}
            />

            <div
                className={`grid collapsible-grid ${
                    isExpanded ? 'grid-rows-[1fr] opacity-100 visible' : 'grid-rows-[0fr] opacity-0 invisible'
                }`}
            >
                <div className="overflow-hidden" inert={!isExpanded}>
                    <div
                        className={`pt-0.5 space-y-[1px]${isAboveFold ? ' intro-category-items' : ''}`}
                        style={{ '--intro-delay': `${introDelayMs}ms` } as React.CSSProperties}
                    >
                        {categoryApps.map((app, appIdx) => {
                            const fallbackFlatpak = isFlatpakFallback(app.id);
                            const verifyDistro: DistroId | null = fallbackFlatpak
                                ? 'flatpak'
                                : selectedDistro === 'flatpak' || selectedDistro === 'snap'
                                    ? selectedDistro
                                    : null;
                            const verifyPkg = verifyDistro ? app.targets?.[verifyDistro] || '' : '';

                            return (
                                <AppItem
                                    key={app.id}
                                    app={app}
                                    isSelected={selectedApps.has(app.id)}
                                    isAvailable={isAppAvailable(app.id)}
                                    isFlatpakFallback={fallbackFlatpak}
                                    useFlatpakFallback={useFlatpakFallback}
                                    isFocused={focusedType === 'app' && focusedId === app.id}
                                    isTabStop={tabStop === `app:${app.id}`}
                                    selectedDistro={selectedDistro}
                                    onToggle={() => toggleApp(app.id)}
                                    onTooltipEnter={onTooltipEnter}
                                    onTooltipLeave={onTooltipLeave}
                                    onFocus={(fromKeyboard) => onAppFocus?.(app.id, fromKeyboard)}
                                    color={color}
                                    priority={appIdx < priorityIconLimit}
                                    isVerified={verifyDistro ? isVerified?.(verifyDistro, verifyPkg) || false : false}
                                    verificationSource={
                                        verifyDistro ? getVerificationSource?.(verifyDistro, verifyPkg) || null : null
                                    }
                                />
                            );
                        })}
                    </div>
                </div>
            </div>
        </section>
    );
}

export const CategorySection = memo(CategorySectionComponent, (prevProps, nextProps) => {
    if (prevProps.categoryApps.length !== nextProps.categoryApps.length) return false;
    if (prevProps.category !== nextProps.category) return false;
    if (prevProps.isExpanded !== nextProps.isExpanded) return false;
    if (prevProps.selectedDistro !== nextProps.selectedDistro) return false;
    if (prevProps.useFlatpakFallback !== nextProps.useFlatpakFallback) return false;
    if (prevProps.focusedId !== nextProps.focusedId) return false;
    if (prevProps.focusedType !== nextProps.focusedType) return false;
    if (prevProps.tabStop !== nextProps.tabStop) return false;
    if (prevProps.introDelayMs !== nextProps.introDelayMs) return false;
    if (prevProps.isAboveFold !== nextProps.isAboveFold) return false;
    if (prevProps.priorityIconLimit !== nextProps.priorityIconLimit) return false;
    if (prevProps.isVerified !== nextProps.isVerified) return false;
    if (prevProps.getVerificationSource !== nextProps.getVerificationSource) return false;

    for (let i = 0; i < nextProps.categoryApps.length; i++) {
        if (prevProps.categoryApps[i].id !== nextProps.categoryApps[i].id) return false;
        const id = nextProps.categoryApps[i].id;
        if (prevProps.selectedApps.has(id) !== nextProps.selectedApps.has(id)) return false;
    }

    return true;
});
