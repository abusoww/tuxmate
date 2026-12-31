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

            const hasVisibleNav = Array.from(document.querySelectorAll<HTMLElement>('[data-nav-id]')).some(
                el => el.offsetWidth > 0 && el.offsetHeight > 0
            );
            if (!hasVisibleNav) return;

            const key = e.key;

            if (key === ' ') {
                if (focusPos) {
                    const item = navItems[focusPos.col]?.[focusPos.row];
                    if (item) {
                        e.preventDefault();
                        if (item.type === 'category') onToggleCategory(item.id);
                        else if (item.type === 'app') onToggleApp(item.id);
                    }
                }
                return;
            }

            if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'j', 'k', 'h', 'l', 'Escape'].includes(key)) return;
            e.preventDefault();

            if (key === 'Escape') {
                clearFocus();
                return;
            }

            const firstNonEmptyCol = navItems.findIndex(col => col.length > 0);
            if (firstNonEmptyCol === -1) return;

            fromKeyboard.current = true;
            setIsKeyboardNavigating(true);

            setFocusPos(prev => {
                if (!prev || !(navItems[prev.col]?.length)) {
                    return { col: firstNonEmptyCol, row: 0 };
                }

                let { col } = prev;
                const currentCol = navItems[col] || [];
                let row = Math.min(prev.row, currentCol.length - 1);
                const wasOutOfBounds = prev.row >= currentCol.length;

                // Down / j
                if (key === 'ArrowDown' || key === 'j') {
                    if (!wasOutOfBounds) row = Math.min(row + 1, Math.max(0, currentCol.length - 1));
                }
                // Up / k
                else if (key === 'ArrowUp' || key === 'k') {
                    if (!wasOutOfBounds) row = Math.max(row - 1, 0);
                }
                // Right / l
                else if (key === 'ArrowRight' || key === 'l') {
                    for (let nextCol = col + 1; nextCol < navItems.length; nextCol++) {
                        if (navItems[nextCol].length > 0) {
                            col = nextCol;
                            row = Math.min(row, navItems[col].length - 1);
                            break;
                        }
                    }
                }
                // Left / h
                else if (key === 'ArrowLeft' || key === 'h') {
                    for (let nextCol = col - 1; nextCol >= 0; nextCol--) {
                        if (navItems[nextCol].length > 0) {
                            col = nextCol;
                            row = Math.min(row, navItems[col].length - 1);
                            break;
                        }
                    }
                }

                return { col, row };
            });
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [navItems, focusPos, onToggleCategory, onToggleApp, clearFocus]);

    useEffect(() => {
        const handleFocusIn = (e: FocusEvent) => {
            const target = e.target;
            if (target instanceof HTMLElement && !target.closest('[data-nav-id]')) {
                setFocusPos(prev => (prev === null ? prev : null));
                setIsKeyboardNavigating(prev => (prev ? false : prev));
            }
        };
        document.addEventListener('focusin', handleFocusIn);
        return () => document.removeEventListener('focusin', handleFocusIn);
    }, []);

    useEffect(() => {
        if (!focusPos || !fromKeyboard.current) return;

        const item = navItems[focusPos.col]?.[focusPos.row];
        if (!item) return;

        const elements = document.querySelectorAll<HTMLElement>(
            `[data-nav-id="${item.type}:${item.id}"]`
        );
        const el = Array.from(elements).find(e => e.offsetWidth > 0 && e.offsetHeight > 0);

        if (!el) return;

        // Never jump the viewport or steal focus while the user is typing in a search/text field.
        if (document.activeElement?.closest('input, textarea, select')) return;

        el.scrollIntoView({
            behavior: 'auto',
            block: 'center',
            inline: 'nearest',
        });
        el.focus({ preventScroll: true });
    }, [focusPos, navItems]);

    return {
        focusPos,
        focusedItem,
        clearFocus,
        setFocusByItem,
        isKeyboardNavigating,
    };
}
