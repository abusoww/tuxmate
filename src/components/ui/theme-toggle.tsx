'use client';

import { useState, useEffect } from 'react';
import { Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useTheme } from '@/hooks/useTheme';
import { analytics } from '@/lib/analytics';

interface ThemeToggleProps {
    className?: string;
}

export function ThemeToggle({ className }: ThemeToggleProps) {
    const { theme, toggle } = useTheme();
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setMounted(true);
    }, []);

    const isDark = theme === 'dark';

    const handleClick = () => {
        toggle();
        analytics.themeChanged(isDark ? 'light' : 'dark');
    };

    if (!mounted) {
        return <div className={cn('w-[62px] h-8 shrink-0', className)} />;
    }

    return (
        <button
            type="button"
            onClick={handleClick}
            aria-label="Toggle theme"
            title="Toggle light/dark theme (t)"
            className={cn(
                'inline-flex items-center gap-0.5 h-8 p-0.5 rounded-lg cursor-pointer shrink-0 transition-colors',
                className
            )}
        >
            <span
                className={cn(
                    'flex items-center justify-center w-7 h-7 rounded-md transition-colors duration-150',
                    isDark
                        ? 'bg-[var(--bg-secondary)] text-[var(--text-primary)]'
                        : 'text-[var(--text-subtle)] hover:text-[var(--text-secondary)]'
                )}
            >
                <Moon className="w-[15px] h-[15px]" strokeWidth={1.85} />
            </span>
            <span
                className={cn(
                    'flex items-center justify-center w-7 h-7 rounded-md transition-colors duration-150',
                    !isDark
                        ? 'bg-[var(--bg-secondary)] text-[var(--text-primary)]'
                        : 'text-[var(--text-subtle)] hover:text-[var(--text-secondary)]'
                )}
            >
                <Sun className="w-[15px] h-[15px]" strokeWidth={1.85} />
            </span>
        </button>
    );
}
