import { StrictMode } from 'react';
import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest';
import { render, fireEvent, act, cleanup, within } from '@testing-library/react';
import { apps, categories, getAppsByCategory } from '@/lib/data';
import { MobileAppList } from '@/components/mobile/MobileAppList';
import { MobileUnavailableSheet } from '@/components/mobile/MobileUnavailableSheet';
import { MobileCommandSheet } from '@/components/mobile/MobileCommandSheet';

describe('mobile UI components', () => {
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

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    it('keeps natural catalog order inside categories without an unavailable split and supports collapsing categories', () => {
        const groups = categories.map(category => ({ category, apps: getAppsByCategory(category) }));
        const onToggleApp = vi.fn();
        const onInspectUnavailable = vi.fn();
        const onToggleCategory = vi.fn();

        const { container, queryByText, rerender } = render(
            <MobileAppList
                groups={groups}
                filterMode="all"
                collapsedCategories={new Set()}
                onToggleCategory={onToggleCategory}
                searchQuery=""
                selectedDistro="ubuntu"
                selectedApps={new Set(['firefox'])}
                isAppAvailable={(id) => Boolean(apps.find(a => a.id === id)?.targets.ubuntu)}
                isFlatpakFallback={() => false}
                isVerified={() => false}
                getVerificationSource={() => null}
                onToggleApp={onToggleApp}
                onInspectUnavailable={onInspectUnavailable}
                onClearSearch={vi.fn()}
                onResetFilter={vi.fn()}
            />
        );

        const sections = container.querySelectorAll('section');
        expect(sections.length).toBe(categories.length);
        expect(sections[0].getAttribute('aria-label')).toBe('Web Browsers');
        expect(queryByText(/Not in Ubuntu repos/i)).toBeNull();

        // First button is the collapsible category header; following buttons are app rows in natural order
        const headerBtn = within(sections[0] as HTMLElement).getByRole('button', { name: /Collapse Web Browsers/i });
        expect(headerBtn.getAttribute('aria-expanded')).toBe('true');

        fireEvent.click(headerBtn);
        expect(onToggleCategory).toHaveBeenCalledWith('Web Browsers');

        const allButtons = Array.from(sections[0].querySelectorAll('button'));
        expect(allButtons[1].getAttribute('aria-label')).toMatch(/^Firefox/);
        expect(allButtons[2].getAttribute('aria-label')).toMatch(/^Chromium/);
        expect(allButtons[3].getAttribute('aria-label')).toMatch(/^Brave unavailable/);

        const firefoxBtn = within(sections[0] as HTMLElement).getByRole('checkbox', { name: /Firefox/i });
        expect(firefoxBtn.getAttribute('aria-checked')).toBe('true');

        fireEvent.click(allButtons[3]);
        expect(onInspectUnavailable).toHaveBeenCalledTimes(1);
        expect(onInspectUnavailable.mock.calls[0][0].id).toBe('brave');

        // When collapsed, aria-expanded flips to false and inner content becomes inert
        rerender(
            <MobileAppList
                groups={groups}
                filterMode="all"
                collapsedCategories={new Set(['Web Browsers'])}
                onToggleCategory={onToggleCategory}
                searchQuery=""
                selectedDistro="ubuntu"
                selectedApps={new Set(['firefox'])}
                isAppAvailable={(id) => Boolean(apps.find(a => a.id === id)?.targets.ubuntu)}
                isFlatpakFallback={() => false}
                isVerified={() => false}
                getVerificationSource={() => null}
                onToggleApp={onToggleApp}
                onInspectUnavailable={onInspectUnavailable}
                onClearSearch={vi.fn()}
                onResetFilter={vi.fn()}
            />
        );
        const collapsedHeader = within(sections[0] as HTMLElement).getByRole('button', { name: /Expand Web Browsers/i });
        expect(collapsedHeader.getAttribute('aria-expanded')).toBe('false');
    });

    it('offers 1-tap Flatpak fallback unlock in MobileUnavailableSheet and keeps CTA mounted during exit animation', () => {
        vi.useFakeTimers();
        const brave = apps.find(a => a.id === 'brave')!;
        const onEnableFlatpakAndSelect = vi.fn();
        const onClose = vi.fn();

        const { getByRole, getByText, rerender } = render(
            <MobileUnavailableSheet
                app={brave}
                onClose={onClose}
                selectedDistro="ubuntu"
                useFlatpakFallback={false}
                onEnableFlatpakAndSelect={onEnableFlatpakAndSelect}
            />
        );

        expect(getByText('Unavailable on Ubuntu')).toBeTruthy();

        const cta = getByRole('button', { name: /Enable Flatpak Fallback & Select/i });
        fireEvent.click(cta);
        expect(onEnableFlatpakAndSelect).toHaveBeenCalledWith(brave);

        // Parent immediately flips useFlatpakFallback=true; CTA stays mounted & disabled during exit slide
        rerender(
            <MobileUnavailableSheet
                app={brave}
                onClose={onClose}
                selectedDistro="ubuntu"
                useFlatpakFallback={true}
                onEnableFlatpakAndSelect={onEnableFlatpakAndSelect}
            />
        );
        const closingCta = getByRole('button', { name: /Enable Flatpak Fallback & Select/i }) as HTMLButtonElement;
        expect(closingCta.disabled).toBe(true);

        act(() => {
            vi.advanceTimersByTime(250);
        });
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('supports touch swipe-to-dismiss on MobileSheet handle', () => {
        vi.useFakeTimers();
        const brave = apps.find(a => a.id === 'brave')!;
        const onClose = vi.fn();

        render(
            <MobileUnavailableSheet
                app={brave}
                onClose={onClose}
                selectedDistro="ubuntu"
                useFlatpakFallback={false}
                onEnableFlatpakAndSelect={vi.fn()}
            />
        );

        const handle = document.querySelector('[data-sheet-handle]')!;
        expect(handle.closest('dialog')?.parentElement).toBe(document.body);
        fireEvent.touchStart(handle, { touches: [{ clientX: 50, clientY: 100 }] });
        fireEvent.touchMove(handle, { touches: [{ clientX: 50, clientY: 240 }] });
        fireEvent.touchEnd(handle);

        act(() => {
            vi.advanceTimersByTime(250);
        });
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('does not hijack horizontal swipes inside MobileSheet content into vertical dismiss', () => {
        vi.useFakeTimers();
        const brave = apps.find(a => a.id === 'brave')!;
        const onClose = vi.fn();

        render(
            <MobileUnavailableSheet
                app={brave}
                onClose={onClose}
                selectedDistro="ubuntu"
                useFlatpakFallback={false}
                onEnableFlatpakAndSelect={vi.fn()}
            />
        );

        const bodyText = document.querySelector('dialog p')!;
        fireEvent.touchStart(bodyText, { touches: [{ clientX: 200, clientY: 100 }] });
        fireEvent.touchMove(bodyText, { touches: [{ clientX: 120, clientY: 125 }] });
        fireEvent.touchMove(bodyText, { touches: [{ clientX: 40, clientY: 250 }] });
        fireEvent.touchEnd(bodyText);

        act(() => {
            vi.advanceTimersByTime(250);
        });
        expect(onClose).not.toHaveBeenCalled();
    });

    it('keeps MobileCommandSheet open under StrictMode and supports tab switching + app removal', async () => {
        const onClose = vi.fn();
        const onToggleApp = vi.fn();
        const onClearAll = vi.fn();

        const { getByRole } = render(
            <StrictMode>
                <MobileCommandSheet
                    isOpen={true}
                    onClose={onClose}
                    command="sudo apt install -y firefox"
                    selectedApps={new Set(['firefox'])}
                    selectedCount={1}
                    distroId="ubuntu"
                    copied={false}
                    linkCopied={false}
                    onCopyCommand={vi.fn()}
                    onDownload={vi.fn()}
                    onShareLink={vi.fn()}
                    onToggleApp={onToggleApp}
                    onClearAll={onClearAll}
                    getPackageName={() => 'firefox'}
                    hasAurPackages={false}
                    aurAppNames={[]}
                    hasYayInstalled={false}
                    setHasYayInstalled={vi.fn()}
                    selectedHelper="yay"
                    setSelectedHelper={vi.fn()}
                    hasRpmFusionPackages={false}
                    rpmFusionAppNames={[]}
                    hasRpmFusionInstalled={false}
                    setHasRpmFusionInstalled={vi.fn()}
                    hasUnfreePackages={false}
                    unfreeAppNames={[]}
                    useFlatpakFallback={false}
                    hasFlatpakFallbackPackages={false}
                    flatpakFallbackAppNames={[]}
                />
            </StrictMode>
        );

        await act(async () => {
            await Promise.resolve();
        });
        expect(onClose).not.toHaveBeenCalled();
        expect(document.querySelector('dialog[open]')).not.toBeNull();

        fireEvent.click(getByRole('tab', { name: /Apps \(1\)/i }));
        const removeBtn = getByRole('button', { name: 'Remove Firefox' });
        fireEvent.click(removeBtn);
        expect(onToggleApp).toHaveBeenCalledWith('firefox');
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('cleans up MobileCommandSheet state on Clear and never traps UI in closing state when reopened', () => {
        const onClose = vi.fn();
        const onClearAll = vi.fn();
        const baseProps = {
            onClose,
            command: 'sudo apt update && sudo apt install -y firefox',
            distroId: 'ubuntu' as const,
            copied: false,
            linkCopied: false,
            onCopyCommand: vi.fn(),
            onDownload: vi.fn(),
            onShareLink: vi.fn(),
            onToggleApp: vi.fn(),
            onClearAll,
            getPackageName: () => 'firefox',
            hasAurPackages: false,
            aurAppNames: [],
            hasYayInstalled: false,
            setHasYayInstalled: vi.fn(),
            selectedHelper: 'yay' as const,
            setSelectedHelper: vi.fn(),
            hasRpmFusionPackages: false,
            rpmFusionAppNames: [],
            hasRpmFusionInstalled: false,
            setHasRpmFusionInstalled: vi.fn(),
            hasUnfreePackages: false,
            unfreeAppNames: [],
            useFlatpakFallback: false,
            hasFlatpakFallbackPackages: false,
            flatpakFallbackAppNames: [],
        };

        const { getByRole, rerender } = render(
            <MobileCommandSheet
                {...baseProps}
                isOpen={true}
                selectedApps={new Set(['firefox'])}
                selectedCount={1}
            />
        );

        fireEvent.click(getByRole('button', { name: 'Clear all selected apps' }));
        expect(onClearAll).toHaveBeenCalledTimes(1);
        expect(onClose).toHaveBeenCalledTimes(1);

        // Simulate clearing state and later reopening with a new selection
        rerender(
            <MobileCommandSheet
                {...baseProps}
                isOpen={false}
                selectedApps={new Set()}
                selectedCount={0}
            />
        );
        expect(document.querySelector('dialog[open]')).toBeNull();

        rerender(
            <MobileCommandSheet
                {...baseProps}
                isOpen={true}
                selectedApps={new Set(['firefox'])}
                selectedCount={1}
            />
        );
        const dialog = document.querySelector('dialog[open]');
        expect(dialog).not.toBeNull();
        expect(dialog?.innerHTML).not.toContain('animate-fade-out');
        expect(dialog?.innerHTML).not.toContain('animate-sheet-exit');
    });

    it('renders a GitHub app request link when mobile search has no matches', () => {
        const { getByRole } = render(
            <MobileAppList
                groups={[]}
                filterMode="all"
                collapsedCategories={new Set()}
                onToggleCategory={vi.fn()}
                searchQuery="Distrobox"
                selectedDistro="ubuntu"
                selectedApps={new Set()}
                isAppAvailable={() => true}
                isFlatpakFallback={() => false}
                isVerified={() => false}
                getVerificationSource={() => null}
                onToggleApp={vi.fn()}
                onInspectUnavailable={vi.fn()}
                onClearSearch={vi.fn()}
                onResetFilter={vi.fn()}
            />
        );

        const requestLink = getByRole('link', { name: /Request on GitHub/i });
        const href = requestLink.getAttribute('href') || '';
        expect(href).toContain('template=app_request.yml');
        expect(href).toContain('title=Add+Distrobox');
        expect(href).toContain('app_name=Distrobox');
    });

    it('never renders non-http(s) markdown links as clickable anchors in MobileUnavailableSheet', () => {
        const unsafeApp = {
            ...apps[0],
            id: 'mock-unsafe',
            name: 'Unsafe Mock',
            targets: {},
            unavailableReason: 'Visit [evil](javascript:alert(1)) or [safe](https://example.com).',
        };
        render(
            <MobileUnavailableSheet
                app={unsafeApp}
                onClose={vi.fn()}
                selectedDistro="ubuntu"
                useFlatpakFallback={false}
                onEnableFlatpakAndSelect={vi.fn()}
            />
        );

        const anchors = Array.from(document.querySelectorAll('dialog a'));
        expect(anchors.map(a => a.getAttribute('href'))).toEqual(['https://example.com']);
    });
});
