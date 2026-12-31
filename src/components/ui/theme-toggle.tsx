'use client';

import { useState, useEffect } from 'react';
import { Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useTheme } from '@/hooks/useTheme';
import { analytics } from '@/lib/analytics';

interface ThemeToggleProps {
    className?: string;
    showLabel?: boolean;
}

export function ThemeToggle({ className, showLabel = false }: ThemeToggleProps) {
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
        return <div className={cn(showLabel ? 'w-[76px] h-8 shrink-0' : 'w-8 h-8 shrink-0', className)} />;
    }

    return (
        <button
            type="button"
            onClick={handleClick}
            aria-label="Toggle theme"
            aria-pressed={!isDark}
            title={isDark ? 'Switch to light theme (t)' : 'Switch to dark theme (t)'}
            className={cn(
                'inline-flex items-center justify-center rounded-[7px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer shrink-0 select-none pressable',
                showLabel
                    ? 'h-8 px-2.5 gap-2 border border-[var(--border-primary)] bg-[var(--bg-secondary)] text-[var(--text-primary)] text-[12.5px] font-medium'
                    : 'w-8 h-8',
                className
            )}
        >
            <span className="relative w-4 h-4 flex items-center justify-center shrink-0">
                <Moon
                    className="absolute w-[15.5px] h-[15.5px]"
                    strokeWidth={1.85}
                    style={{
                        opacity: isDark ? 1 : 0,
                        transform: isDark ? 'rotate(0deg) scale(1)' : 'rotate(-40deg) scale(0.65)',
                        filter: isDark ? 'blur(0px)' : 'blur(1.5px)',
                        transition: 'transform 240ms var(--ease-out), opacity 180ms var(--ease-out), filter 200ms ease',
                    }}
                />
                <Sun
                    className="absolute w-[15.5px] h-[15.5px]"
                    strokeWidth={1.85}
                    style={{
                        opacity: !isDark ? 1 : 0,
                        transform: !isDark ? 'rotate(0deg) scale(1)' : 'rotate(45deg) scale(0.65)',
                        filter: !isDark ? 'blur(0px)' : 'blur(1.5px)',
                        transition: 'transform 240ms var(--ease-out), opacity 180ms var(--ease-out), filter 200ms ease',
                    }}
                />
            </span>
            {showLabel && (
                <span>{isDark ? 'Dark' : 'Light'}</span>
            )}
        </button>
    );
}
