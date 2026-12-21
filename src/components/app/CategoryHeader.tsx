'use client';

import {
    ChevronRight, Globe, MessageCircle, Code2, FileCode, Wrench,
    Terminal, Command, Play, Palette, Gamepad2, Briefcase,
    Network, Lock, Share2, Cpu, Sparkles, Wand2, type LucideIcon
} from 'lucide-react';

const CATEGORY_ICONS: Record<string, LucideIcon> = {
    'Web Browsers': Globe,
    'Communication': MessageCircle,
    'Dev: Languages': Code2,
    'Dev: Editors': FileCode,
    'Dev: Tools': Wrench,
    'Terminal': Terminal,
    'CLI Tools': Command,
    'Media': Play,
    'Creative': Palette,
    'Gaming': Gamepad2,
    'Office': Briefcase,
    'VPN & Network': Network,
    'Security': Lock,
    'File Sharing': Share2,
    'System': Cpu,
    'Ricing': Wand2,
    'AI Tools': Sparkles,
};

export const CATEGORY_COLOR_MAP: Record<string, string> = {
    orange: '#f97316',
    blue: '#3b82f6',
    emerald: '#10b981',
    sky: '#0ea5e9',
    yellow: 'var(--cat-yellow)',
    slate: '#64748b',
    zinc: '#71717a',
    rose: '#f43f5e',
    purple: '#a855f7',
    red: '#ef4444',
    indigo: '#6366f1',
    cyan: '#06b6d4',
    green: '#22c55e',
    teal: '#14b8a6',
    gray: '#6b7280',
    violet: '#8b5cf6',
    fuchsia: '#d946ef',
};

export function CategoryHeader({
    category,
    isExpanded,
    isFocused,
    isTabStop,
    onToggle,
    selectedCount,
    onFocus,
    color = 'gray',
    staggerIndex = 0,
}: {
    category: string;
    isExpanded: boolean;
    isFocused: boolean;
    isTabStop: boolean;
    onToggle: () => void;
    selectedCount: number;
    onFocus?: (fromKeyboard?: boolean) => void;
    color?: string;
    staggerIndex?: number;
}) {
    const hexColor = CATEGORY_COLOR_MAP[color] || CATEGORY_COLOR_MAP.gray;
    const Icon = CATEGORY_ICONS[category] || Terminal;

    return (
        <button
            type="button"
            data-nav-id={`category:${category}`}
            onClick={(e) => {
                e.stopPropagation();
                onFocus?.(e.detail === 0);
                onToggle();
            }}
            onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) onFocus?.(true); }}
            tabIndex={isTabStop ? 0 : -1}
            aria-expanded={isExpanded}
            aria-label={`${category} category, ${selectedCount} apps selected`}
            className="category-header category-sweep group w-full py-2 px-3 mb-1.5 flex items-center gap-2.5 text-[15.5px] font-semibold border-l-4 transition-colors duration-200 outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--header-color)] cursor-pointer hover:bg-[color-mix(in_srgb,var(--header-color),transparent_82%)]"
            style={{
                color: 'var(--text-primary)',
                borderColor: hexColor,
                backgroundColor: isFocused
                    ? `color-mix(in srgb, ${hexColor}, transparent 75%)`
                    : `color-mix(in srgb, ${hexColor}, transparent 90%)`,
                '--header-color': hexColor,
                animationDelay: `${Math.min(staggerIndex * 35, 320)}ms`,
            } as React.CSSProperties}
        >
            <ChevronRight
                className={`w-[17px] h-[17px] shrink-0 chevron-spring ${isExpanded ? 'rotate-90' : ''}`}
                style={{ color: hexColor }}
            />
            <Icon className="w-[17px] h-[17px] shrink-0 transition-transform duration-200 group-hover:scale-105" style={{ color: hexColor }} />
            <span className="flex-1 text-left truncate">{category}</span>
            {selectedCount > 0 && (
                <span
                    className="text-xs font-bold ml-1.5 px-2 py-0.5 rounded checkbox-pop"
                    style={{
                        color: hexColor,
                        backgroundColor: `color-mix(in srgb, ${hexColor}, transparent 84%)`,
                    }}
                >
                    {selectedCount}
                </span>
            )}
        </button>
    );
}
