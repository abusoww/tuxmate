'use client';

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { type Category } from '@/lib/data';
import { shouldIgnoreShortcut } from '@/lib/keyboard';

export interface NavItem {
    type: 'category' | 'app';
    id: string;
    category: Category;
}

export interface FocusPosition {
    col: number;
    row: number;
}


// Keyboard navigation hook.
export function useKeyboardNavigation(
    navItems: NavItem[][],
    onToggleCategory: (id: string) => void,
    onToggleApp: (id: string) => void
) {
    const [focusPos, setFocusPos] = useState<FocusPosition | null>(null);

    const fromKeyboard = useRef(false);

    const [isKeyboardNavigating, setIsKeyboardNavigating] = useState(false);

    const clearFocus = useCallback(() => {
        setFocusPos(null);
        // Real focus follows the highlight, so drop it too: an outlined item that Space ignores would mislead.
        const active = document.activeElement;
        if (active instanceof HTMLElement && active.hasAttribute('data-nav-id')) active.blur();
    }, []);

    const focusedItem = useMemo(() => {
        if (!focusPos) return null;
        return navItems[focusPos.col]?.[focusPos.row] || null;
    }, [navItems, focusPos]);

    // CategorySection is memoized and keeps old callbacks, so look items up in the current list, not a captured one.
    const navItemsRef = useRef(navItems);
    useEffect(() => { navItemsRef.current = navItems; }, [navItems]);

    // fromKeyboard: the item got focus by Tab (show the highlight) rather than by a mouse click (hide it).
    const setFocusByItem = useCallback((type: 'category' | 'app', id: string, fromKeyboardFocus = false) => {
        const items = navItemsRef.current;
        for (let col = 0; col < items.length; col++) {
            const colItems = items[col];
            for (let row = 0; row < colItems.length; row++) {
                if (colItems[row].type === type && colItems[row].id === id) {
                    fromKeyboard.current = fromKeyboardFocus;
                    setIsKeyboardNavigating(fromKeyboardFocus);
                    setFocusPos(prev => (prev?.col === col && prev.row === row ? prev : { col, row }));
                    return;
                }
            }
        }
    }, []);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (shouldIgnoreShortcut(e)) return;

            const key = e.key;

            if (key === ' ') {
                e.preventDefault();
                if (focusPos) {
                    const item = navItems[focusPos.col]?.[focusPos.row];
                    if (item?.type === 'category') onToggleCategory(item.id);
                    else if (item?.type === 'app') onToggleApp(item.id);
                }
                return;
            }

            if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'j', 'k', 'h', 'l', 'Escape'].includes(key)) return;
            e.preventDefault();

            if (key === 'Escape') {
                clearFocus();
                return;
            }

            fromKeyboard.current = true;
            setIsKeyboardNavigating(true);

            setFocusPos(prev => {
                if (!prev) return { col: 0, row: 0 };

                let { col, row } = prev;
                const currentCol = navItems[col] || [];

                // Down / j
                if (key === 'ArrowDown' || key === 'j') {
                    row = Math.min(row + 1, currentCol.length - 1);
                }
                // Up / k
                else if (key === 'ArrowUp' || key === 'k') {
                    row = Math.max(row - 1, 0);
                }
                // Right / l
                else if (key === 'ArrowRight' || key === 'l') {
                    if (col < navItems.length - 1) {
                        col++;
                        row = Math.min(row, (navItems[col]?.length || 1) - 1);
                    }
                }
                // Left / h
                else if (key === 'ArrowLeft' || key === 'h') {
                    if (col > 0) {
                        col--;
                        row = Math.min(row, (navItems[col]?.length || 1) - 1);
                    }
                }

                return { col, row };
            });
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [navItems, focusPos, onToggleCategory, onToggleApp, clearFocus]);

    useEffect(() => {
        if (!focusPos || !fromKeyboard.current) return;

        const item = navItems[focusPos.col]?.[focusPos.row];
        if (!item) return;

        const elements = document.querySelectorAll<HTMLElement>(
            `[data-nav-id="${item.type}:${item.id}"]`
        );
        const el = Array.from(elements).find(e => e.offsetWidth > 0 && e.offsetHeight > 0);

        if (!el) return;

        el.scrollIntoView({
            behavior: 'auto',
            block: 'center',
            inline: 'nearest',
        });
        // Move real focus with the highlight, so screen readers follow it and Space acts on the highlighted item, not on a
        // button that kept focus. Never take it from a text field: typing in search re-runs this effect.
        if (!document.activeElement?.closest('input, textarea, select')) el.focus({ preventScroll: true });
    }, [focusPos, navItems]);

    return {
        focusPos,
        focusedItem,
        clearFocus,
        setFocusByItem,
        isKeyboardNavigating,
    };
}
