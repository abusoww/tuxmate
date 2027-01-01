'use client';

import {
    ChevronDown, Globe, MessageCircle, Code2, FileCode, Wrench,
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
    orange: 'var(--cat-orange)',
    blue: 'var(--cat-blue)',
    emerald: 'var(--cat-emerald)',
    sky: 'var(--cat-sky)',
    yellow: 'var(--cat-yellow)',
    slate: 'var(--cat-slate)',
    zinc: 'var(--cat-zinc)',
    rose: 'var(--cat-rose)',
    purple: 'var(--cat-purple)',
    red: 'var(--cat-red)',
    indigo: 'var(--cat-indigo)',
    cyan: 'var(--cat-cyan)',
    green: 'var(--cat-green)',
    teal: 'var(--cat-teal)',
    gray: 'var(--cat-gray)',
    violet: 'var(--cat-violet)',
    fuchsia: 'var(--cat-fuchsia)',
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
    introDelayMs = 0,
    animateIntro = false,
}: {
    category: string;
    isExpanded: boolean;
    isFocused: boolean;
    isTabStop: boolean;
    onToggle: () => void;
    selectedCount: number;
    onFocus?: (fromKeyboard?: boolean) => void;
    color?: string;
    introDelayMs?: number;
    animateIntro?: boolean;
}) {
    const accentColor = CATEGORY_COLOR_MAP[color] || CATEGORY_COLOR_MAP.gray;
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
            className={`category-header ${animateIntro ? 'intro-category-header ' : ''}group w-full pt-1 pb-2.5 px-1.5 mb-2 flex items-center gap-2.5 text-left outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--header-color)] rounded-t-md cursor-pointer border-b-[1.5px] pressable-row`}
            style={{
                borderBottomColor: isFocused
                    ? accentColor
                    : `color-mix(in srgb, ${accentColor} 42%, var(--border-primary))`,
                backgroundColor: isFocused
                    ? `color-mix(in srgb, ${accentColor}, transparent 88%)`
                    : 'transparent',
                '--header-color': accentColor,
                '--intro-delay': `${introDelayMs}ms`,
            } as React.CSSProperties}
        >
            <Icon className="w-[18px] h-[18px] shrink-0 category-icon-hover" style={{ color: accentColor }} strokeWidth={2.1} />
            <span className="flex-1 text-[17px] font-bold tracking-[-0.02em] leading-tight text-[var(--text-primary)] truncate">
                {category}
            </span>
            {selectedCount > 0 && (
                <span
                    key={selectedCount}
                    className="font-mono text-[12.5px] font-semibold tabular-nums shrink-0 badge-pop inline-block"
                    style={{ color: accentColor }}
                >
                    {selectedCount}
                </span>
            )}
            <ChevronDown
                className={`w-[15px] h-[15px] shrink-0 text-[var(--text-subtle)] group-hover:text-[var(--text-secondary)] chevron-spring ${
                    isExpanded ? 'rotate-0' : '-rotate-90'
                }`}
            />
        </button>
    );
}
