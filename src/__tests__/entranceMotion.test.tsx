// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, fireEvent, act } from '@testing-library/react';
import Home from '@/app/page';
import { ThemeProvider } from '@/hooks/useTheme';

function renderHome() {
    return render(
        <ThemeProvider>
            <Home />
        </ThemeProvider>
    );
}

describe('Choreographed entrance motion invariants', () => {
    beforeEach(() => {
        localStorage.clear();
        vi.useFakeTimers();
        Object.defineProperty(window, 'innerWidth', { value: 1440, writable: true, configurable: true });
        Object.defineProperty(window, 'matchMedia', {
            writable: true,
            configurable: true,
            value: vi.fn().mockImplementation((query: string) => ({
                matches: false,
                media: query,
                onchange: null,
                addEventListener: vi.fn(),
                removeEventListener: vi.fn(),
                addListener: vi.fn(),
                removeListener: vi.fn(),
                dispatchEvent: vi.fn(),
            })),
        });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('starts in data-intro="active" with diagonal wave delays and latches to "done" after settle', () => {
        const { container } = renderHome();
        const root = container.firstElementChild as HTMLElement;
        expect(root.getAttribute('data-intro')).toBe('active');

        const webHeader = container.querySelector<HTMLElement>('[data-nav-id="category:Web Browsers"]');
        const commHeader = container.querySelector<HTMLElement>('[data-nav-id="category:Communication"]');
        const mediaHeader = container.querySelector<HTMLElement>('[data-nav-id="category:Media"]');
        expect(webHeader).not.toBeNull();
        expect(commHeader).not.toBeNull();
        expect(mediaHeader).not.toBeNull();

        const dWeb = parseInt(webHeader!.style.getPropertyValue('--intro-delay'), 10);
        const dComm = parseInt(commHeader!.style.getPropertyValue('--intro-delay'), 10);
        const dMedia = parseInt(mediaHeader!.style.getPropertyValue('--intro-delay'), 10);

        expect(dWeb).toBeLessThan(dComm);
        expect(dComm).toBeLessThan(dMedia);
        expect(dMedia).toBeLessThanOrEqual(250);

        // Every category header stays capped <= 250ms so scrolling early never hits invisible sections
        const allHeaders = Array.from(container.querySelectorAll<HTMLElement>('.intro-category-header'));
        expect(allHeaders.length).toBeGreaterThan(5);
        for (const h of allHeaders) {
            const delay = parseInt(h.style.getPropertyValue('--intro-delay'), 10);
            expect(delay).toBeGreaterThanOrEqual(0);
            expect(delay).toBeLessThanOrEqual(250);
        }

        // Interaction works immediately during active intro (never blocked)
        const firefox = container.querySelector<HTMLElement>('[data-nav-id="app:firefox"]')!;
        expect(firefox.getAttribute('aria-checked')).toBe('false');
        fireEvent.click(firefox);
        expect(firefox.getAttribute('aria-checked')).toBe('true');

        // Latches permanently to "done" once settle timer completes
        act(() => {
            vi.advanceTimersByTime(900);
        });
        expect(root.getAttribute('data-intro')).toBe('done');
    });

    it('immediately latches data-intro="done" when user types into search so filtered results never replay load sweeps', () => {
        const { container } = renderHome();
        const root = container.firstElementChild as HTMLElement;
        expect(root.getAttribute('data-intro')).toBe('active');

        const search = container.querySelector<HTMLInputElement>('aside input[aria-label="Search applications"]')!;
        fireEvent.change(search, { target: { value: 'fire' } });
        expect(root.getAttribute('data-intro')).toBe('done');

        // Clearing search keeps data-intro="done" so categories do not replay entrance animations
        fireEvent.change(search, { target: { value: '' } });
        expect(root.getAttribute('data-intro')).toBe('done');
    });

    it('immediately latches data-intro="done" when user switches distribution', () => {
        const { container } = renderHome();
        const root = container.firstElementChild as HTMLElement;
        expect(root.getAttribute('data-intro')).toBe('active');

        const trigger = container.querySelector<HTMLButtonElement>('aside button[aria-haspopup="listbox"]')!;
        fireEvent.click(trigger);
        const archOption = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="option"]'))
            .find(b => b.textContent?.includes('Arch'));
        expect(archOption).toBeTruthy();
        fireEvent.click(archOption!);

        expect(root.getAttribute('data-intro')).toBe('done');
    });
});
