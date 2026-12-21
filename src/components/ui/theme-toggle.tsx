'use client';

import { useState, useEffect, useRef } from 'react';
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
    const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setMounted(true);
        return () => {
            if (flashTimerRef.current) {
                clearTimeout(flashTimerRef.current);
                document.body.classList.remove('theme-flash');
            }
        };
    }, []);

    const isDark = theme === 'dark';

    const handleClick = () => {
        document.body.classList.add('theme-flash');
        if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
        flashTimerRef.current = setTimeout(() => {
            document.body.classList.remove('theme-flash');
            flashTimerRef.current = null;
        }, 180);
        toggle();
        analytics.themeChanged(isDark ? 'light' : 'dark');
    };

    if (!mounted) {
        return (
            <div
                className={cn(
                    'flex w-[68px] h-9 p-1 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-primary)] shrink-0',
                    className
                )}
            />
        );
    }

    return (
        <button
            type="button"
            onClick={handleClick}
            aria-label="Toggle theme"
            title="Toggle light/dark theme (t)"
            className={cn(
                'relative flex items-center justify-between w-[68px] h-9 p-1 rounded-full cursor-pointer shrink-0',
                'bg-[var(--bg-secondary)] border border-[var(--border-primary)] hover:border-[var(--border-secondary)] transition-colors duration-200',
                className
            )}
        >
            <span
                className={cn(
                    'absolute top-1 left-1 w-7 h-7 rounded-full bg-[var(--bg-tertiary)] shadow-sm transition-transform duration-300',
                    isDark ? 'translate-x-0' : 'translate-x-[30px]'
                )}
                style={{ transitionTimingFunction: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }}
            />
            <span className="relative z-10 flex items-center justify-center w-7 h-7">
                <Moon
                    className={cn(
                        'w-4 h-4 transition-colors duration-200',
                        isDark ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                    )}
                    strokeWidth={1.75}
                />
            </span>
            <span className="relative z-10 flex items-center justify-center w-7 h-7">
                <Sun
                    className={cn(
                        'w-4 h-4 transition-colors duration-200',
                        !isDark ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                    )}
                    strokeWidth={1.75}
                />
            </span>
        </button>
    );
}
