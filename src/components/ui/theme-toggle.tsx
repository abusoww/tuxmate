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
        return <div className={cn('w-[66px] h-8 shrink-0', className)} />;
    }

    return (
        <button
            type="button"
            onClick={handleClick}
            aria-label="Toggle theme"
            aria-pressed={!isDark}
            title="Toggle light/dark theme (t)"
            className={cn(
                'relative inline-grid grid-cols-2 items-center w-[66px] h-8 p-[3px] rounded-[9px] bg-[var(--bg-well)] border border-[var(--border-primary)] hover:border-[var(--border-secondary)] cursor-pointer shrink-0 select-none pressable',
                className
            )}
        >
            <span
                aria-hidden="true"
                className="pointer-events-none absolute top-[3px] bottom-[3px] left-[3px] w-[calc(50%-3px)] rounded-[6px] bg-[var(--bg-secondary)] border border-[var(--border-secondary)]/70 shadow-xs"
                style={{
                    transform: isDark ? 'translateX(0%)' : 'translateX(100%)',
                    transition: 'transform 280ms var(--ease-spring), background-color 200ms ease',
                }}
            />
            <span
                className={cn(
                    'relative z-10 flex items-center justify-center h-full transition-colors duration-200',
                    isDark ? 'text-[var(--text-primary)]' : 'text-[var(--text-subtle)]'
                )}
            >
                <Moon
                    className="w-[14.5px] h-[14.5px]"
                    strokeWidth={1.9}
                    style={{
                        transform: isDark ? 'rotate(0deg) scale(1)' : 'rotate(-30deg) scale(0.84)',
                        transition: 'transform 300ms var(--ease-spring)',
                    }}
                />
            </span>
            <span
                className={cn(
                    'relative z-10 flex items-center justify-center h-full transition-colors duration-200',
                    !isDark ? 'text-[var(--text-primary)]' : 'text-[var(--text-subtle)]'
                )}
            >
                <Sun
                    className="w-[14.5px] h-[14.5px]"
                    strokeWidth={1.9}
                    style={{
                        transform: !isDark ? 'rotate(0deg) scale(1)' : 'rotate(45deg) scale(0.84)',
                        transition: 'transform 300ms var(--ease-spring)',
                    }}
                />
            </span>
        </button>
    );
}
