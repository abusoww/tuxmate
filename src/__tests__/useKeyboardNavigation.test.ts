import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useKeyboardNavigation, type NavItem } from '@/hooks/useKeyboardNavigation';
import type { Category } from '@/lib/data';

const app = (id: string): NavItem => ({ type: 'app', id, category: 'Web Browsers' as Category });
const noop = () => {};

describe('useKeyboardNavigation focus', () => {
    beforeAll(() => {
        // jsdom has no layout: give list items a size so the hook treats them as visible.
        Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => 1 });
        Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => 1 });
        HTMLElement.prototype.scrollIntoView = noop;
    });
    afterEach(() => { document.body.innerHTML = ''; });

    it('takes focus from a button, so Space then acts on the highlighted app', () => {
        document.body.innerHTML = '<button id="theme">Theme</button><div data-nav-id="app:a" tabindex="-1"></div>';
        renderHook(() => useKeyboardNavigation([[app('a')]], noop, noop));
        document.getElementById('theme')!.focus();

        act(() => { document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'j', bubbles: true })); });
        expect(document.activeElement?.getAttribute('data-nav-id')).toBe('app:a');
    });

    it('moves focus along the list, but never out of the search field when the list is filtered', () => {
        document.body.innerHTML = '<input id="q"><div data-nav-id="app:a" tabindex="-1"></div><div data-nav-id="app:b" tabindex="-1"></div>';
        const { rerender } = renderHook(({ items }) => useKeyboardNavigation(items, noop, noop), {
            initialProps: { items: [[app('a'), app('b')]] },
        });

        act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'j' })); });
        expect(document.activeElement?.getAttribute('data-nav-id')).toBe('app:a');

        // Escape clears the highlight, so focus must leave the item too.
        act(() => { document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
        expect(document.activeElement).toBe(document.body);
        act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'j' })); });

        const search = document.getElementById('q')!;
        act(() => { search.focus(); });
        rerender({ items: [[app('b')]] });
        expect(document.activeElement).toBe(search);
    });

    it('skips empty columns cleanly and does not hijack Space when nothing is focused', () => {
        document.body.innerHTML = '<div data-nav-id="app:a" tabindex="-1"></div><div data-nav-id="app:b" tabindex="-1"></div>';
        const { result } = renderHook(() => useKeyboardNavigation([[], [app('a')], [], [app('b')]], noop, noop));

        const spaceEvent = new KeyboardEvent('keydown', { key: ' ', cancelable: true, bubbles: true });
        act(() => { window.dispatchEvent(spaceEvent); });
        expect(spaceEvent.defaultPrevented).toBe(false);

        act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'j', bubbles: true })); });
        expect(result.current.focusedItem?.id).toBe('a');

        act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'l', bubbles: true })); });
        expect(result.current.focusedItem?.id).toBe('b');

        act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'h', bubbles: true })); });
        expect(result.current.focusedItem?.id).toBe('a');
    });

    it('clamps out-of-bounds row focus after list shrinks and ignores keys when nav items are hidden', () => {
        document.body.innerHTML = '<div data-nav-id="app:a" tabindex="-1"></div><div data-nav-id="app:b" tabindex="-1"></div><div data-nav-id="app:c" tabindex="-1"></div>';
        const { result, rerender } = renderHook(({ items }) => useKeyboardNavigation(items, noop, noop), {
            initialProps: { items: [[app('a'), app('b'), app('c')]] },
        });

        act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'j', bubbles: true })); });
        act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'j', bubbles: true })); });
        act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'j', bubbles: true })); });
        expect(result.current.focusedItem?.id).toBe('c');

        rerender({ items: [[app('a')]] });
        act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', bubbles: true })); });
        expect(result.current.focusedItem?.id).toBe('a');

        // Simulate mobile viewport hiding the desktop grid (no visible [data-nav-id] elements)
        document.body.innerHTML = '';
        const arrowEvent = new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true, bubbles: true });
        act(() => { window.dispatchEvent(arrowEvent); });
        expect(arrowEvent.defaultPrevented).toBe(false);
    });
});
