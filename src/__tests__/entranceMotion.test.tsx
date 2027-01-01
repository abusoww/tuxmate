// @vitest-environment jsdom
import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest';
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

async function flushRevealFrame() {
    await act(async () => {
        await vi.advanceTimersByTimeAsync(20);
    });
}

describe('UI motion & interaction invariants', () => {
    beforeAll(() => {
        HTMLDialogElement.prototype.showModal = function showModal() {
            this.setAttribute('open', '');
        };
        HTMLDialogElement.prototype.close = function close() {
            if (!this.hasAttribute('open')) return;
            this.removeAttribute('open');
            queueMicrotask(() => this.dispatchEvent(new Event('close')));
        };
    });

    beforeEach(() => {
        localStorage.clear();
        delete document.documentElement.dataset.tuxBoot;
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
        delete document.documentElement.dataset.tuxBoot;
        vi.useRealTimers();
    });

    it('reveals from data-intro="pending" to "playing" with diagonal wave delays, clears boot guard, and latches to "done"', async () => {
        document.documentElement.dataset.tuxBoot = 'pending';
        const { container } = renderHome();
        const root = container.firstElementChild as HTMLElement;
        expect(root.id).toBe('tuxmate-app');
        expect(root.getAttribute('data-intro')).toBe('pending');
        expect(document.documentElement.dataset.tuxBoot).toBe('pending');

        await flushRevealFrame();

        expect(root.getAttribute('data-intro')).toBe('playing');
        expect(document.documentElement.dataset.tuxBoot).toBeUndefined();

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

        // Above-the-fold desktop headers animate (2 rows x 3 cols = 6); below-fold headers do not spawn wasted entrance animations
        const animatedHeaders = Array.from(container.querySelectorAll<HTMLElement>('.sidebar-main main .intro-category-header'));
        expect(animatedHeaders.length).toBe(6);
        for (const h of animatedHeaders) {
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
            vi.advanceTimersByTime(820);
        });
        expect(root.getAttribute('data-intro')).toBe('done');
    });

    it('restores saved Arch + AUR state synchronously before reveal and marks above-fold icons eager', async () => {
        localStorage.setItem('tuxmate_distro', 'arch');
        localStorage.setItem('tuxmate_apps', JSON.stringify(['zen', 'vlc']));
        localStorage.setItem('tuxmate_flatpak_fallback', 'true');
        document.documentElement.dataset.tuxBoot = 'pending';

        const { container } = renderHome();
        const root = container.firstElementChild as HTMLElement;

        // Even before reveal fires, localStorage state is already committed synchronously via layout effect (zero Ubuntu flash)
        expect(root.getAttribute('data-intro')).toBe('pending');
        const distroTrigger = container.querySelector<HTMLButtonElement>('aside button[aria-haspopup="listbox"]')!;
        expect(distroTrigger.textContent).toContain('Arch');
        const zenRow = container.querySelector<HTMLElement>('[data-nav-id="app:zen"]')!;
        expect(zenRow.getAttribute('aria-checked')).toBe('true');
        expect(container.querySelector('aside')?.textContent).toContain('AUR helper');

        // Above-the-fold icons load eagerly; below-the-fold icons stay lazy
        const firefoxImg = container.querySelector<HTMLImageElement>('[data-nav-id="app:firefox"] img')!;
        expect(firefoxImg.getAttribute('loading')).toBe('eager');
        expect(firefoxImg.getAttribute('data-priority-icon')).toBe('true');

        const aiSection = Array.from(container.querySelectorAll('main section')).find((s) =>
            s.textContent?.includes('AI Tools')
        );
        const aiImg = aiSection?.querySelector<HTMLImageElement>('img');
        expect(aiImg?.getAttribute('loading')).toBe('lazy');
        expect(aiImg?.getAttribute('data-priority-icon')).toBeNull();

        await flushRevealFrame();
        expect(root.getAttribute('data-intro')).toBe('playing');
        expect(document.documentElement.dataset.tuxBoot).toBeUndefined();
    });

    it('latches straight to data-intro="done" without replaying the wave if boot failsafe timed out', async () => {
        document.documentElement.dataset.tuxBoot = 'timed-out';
        const { container } = renderHome();
        const root = container.firstElementChild as HTMLElement;

        await flushRevealFrame();
        expect(root.getAttribute('data-intro')).toBe('done');
        expect(document.documentElement.dataset.tuxBoot).toBeUndefined();
    });

    it('latches straight to data-intro="done" when prefers-reduced-motion is enabled', () => {
        Object.defineProperty(window, 'matchMedia', {
            writable: true,
            configurable: true,
            value: vi.fn().mockImplementation((query: string) => ({
                matches: query === '(prefers-reduced-motion: reduce)',
                media: query,
                onchange: null,
                addEventListener: vi.fn(),
                removeEventListener: vi.fn(),
                addListener: vi.fn(),
                removeListener: vi.fn(),
                dispatchEvent: vi.fn(),
            })),
        });
        document.documentElement.dataset.tuxBoot = 'pending';

        const { container } = renderHome();
        const root = container.firstElementChild as HTMLElement;
        expect(root.getAttribute('data-intro')).toBe('done');
        expect(document.documentElement.dataset.tuxBoot).toBeUndefined();
    });

    it('immediately latches data-intro="done" when user types into search so filtered results never replay load sweeps', async () => {
        const { container } = renderHome();
        const root = container.firstElementChild as HTMLElement;
        await flushRevealFrame();
        expect(root.getAttribute('data-intro')).toBe('playing');

        const search = container.querySelector<HTMLInputElement>('aside input[aria-label="Search applications"]')!;
        fireEvent.change(search, { target: { value: 'fire' } });
        expect(root.getAttribute('data-intro')).toBe('done');

        // Clearing search keeps data-intro="done" so categories do not replay entrance animations
        fireEvent.change(search, { target: { value: '' } });
        expect(root.getAttribute('data-intro')).toBe('done');
    });

    it('immediately latches data-intro="done" when user switches distribution', async () => {
        const { container } = renderHome();
        const root = container.firstElementChild as HTMLElement;
        await flushRevealFrame();
        expect(root.getAttribute('data-intro')).toBe('playing');

        const trigger = container.querySelector<HTMLButtonElement>('aside button[aria-haspopup="listbox"]')!;
        fireEvent.click(trigger);
        const archOption = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="option"]'))
            .find(b => b.textContent?.includes('Arch'));
        expect(archOption).toBeTruthy();
        fireEvent.click(archOption!);

        expect(root.getAttribute('data-intro')).toBe('done');
    });

    it('keeps collapsed sidebar inert, routes / to header search, and opens only one Help modal on ?', () => {
        const { container } = renderHome();
        const aside = container.querySelector<HTMLElement>('aside')!;
        expect(aside.getAttribute('aria-hidden')).toBe('false');

        // Simulate visible desktop layout (jsdom returns null offsetParent by default)
        const helpButtons = Array.from(container.querySelectorAll<HTMLButtonElement>('button[aria-label="Help and shortcuts"]'));
        expect(helpButtons.length).toBe(2);
        for (const btn of helpButtons) {
            Object.defineProperty(btn, 'offsetParent', { configurable: true, get: () => document.body });
        }
        const sidebarSearch = container.querySelector<HTMLInputElement>('aside input[aria-label="Search applications"]')!;
        const headerSearch = container.querySelector<HTMLInputElement>('header input[aria-label="Search applications"]')!;
        Object.defineProperty(sidebarSearch, 'offsetParent', { configurable: true, get: () => document.body });
        Object.defineProperty(headerSearch, 'offsetParent', { configurable: true, get: () => document.body });

        // Collapse sidebar with `[`
        fireEvent.keyDown(window, { key: '[' });
        expect(aside.getAttribute('aria-hidden')).toBe('true');

        // `/` must focus the visible collapsed header search, never the inert hidden sidebar input
        fireEvent.keyDown(window, { key: '/' });
        expect(document.activeElement).toBe(headerSearch);
        headerSearch.blur();

        // `?` must open ONLY ONE Help modal (not two from hidden sidebar + visible header)
        fireEvent.keyDown(document, { key: '?' });
        expect(document.querySelectorAll('dialog[open]').length).toBe(1);
    });
});
