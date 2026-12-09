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

    it('keeps natural catalog order inside categories without an unavailable split and filters by pill', () => {
        const groups = categories.map(category => ({ category, apps: getAppsByCategory(category) }));
        const onToggleApp = vi.fn();
        const onInspectUnavailable = vi.fn();

        const { container, queryByText } = render(
            <MobileAppList
                groups={groups}
                activeFilter="Web Browsers"
                searchQuery=""
                selectedDistro="ubuntu"
                selectedApps={new Set(['firefox'])}
                isAppAvailable={(id) => Boolean(apps.find(a => a.id === id)?.targets.ubuntu)}
                isFlatpakFallback={() => false}
                useFlatpakFallback={false}
                isVerified={() => false}
                getVerificationSource={() => null}
                onToggleApp={onToggleApp}
                onInspectUnavailable={onInspectUnavailable}
                onClearSearch={vi.fn()}
                onResetFilter={vi.fn()}
            />
        );

        const sections = container.querySelectorAll('section');
        expect(sections).toHaveLength(1);
        expect(sections[0].getAttribute('aria-label')).toBe('Web Browsers');
        expect(queryByText(/Not in Ubuntu repos/i)).toBeNull();

        // Natural order: Firefox -> Chromium -> Brave (inline, no split)
        const allRows = Array.from(sections[0].querySelectorAll('button'));
        expect(allRows[0].getAttribute('aria-label')).toMatch(/^Firefox/);
        expect(allRows[1].getAttribute('aria-label')).toMatch(/^Chromium/);
        expect(allRows[2].getAttribute('aria-label')).toMatch(/^Brave unavailable/);

        const firefoxBtn = within(sections[0] as HTMLElement).getByRole('checkbox', { name: /Firefox/i });
        expect(firefoxBtn.getAttribute('aria-checked')).toBe('true');

        fireEvent.click(allRows[2]);
        expect(onInspectUnavailable).toHaveBeenCalledTimes(1);
        expect(onInspectUnavailable.mock.calls[0][0].id).toBe('brave');
    });

    it('offers 1-tap Flatpak fallback unlock in MobileUnavailableSheet for Flathub apps on Ubuntu', () => {
        vi.useFakeTimers();
        const brave = apps.find(a => a.id === 'brave')!;
        const onEnableFlatpakAndSelect = vi.fn();
        const onClose = vi.fn();

        const { getByRole } = render(
            <MobileUnavailableSheet
                app={brave}
                onClose={onClose}
                selectedDistro="ubuntu"
                useFlatpakFallback={false}
                onEnableFlatpakAndSelect={onEnableFlatpakAndSelect}
            />
        );

        const cta = getByRole('button', { name: /Enable Flatpak Fallback & Select/i });
        fireEvent.click(cta);
        expect(onEnableFlatpakAndSelect).toHaveBeenCalledWith(brave);

        act(() => {
            vi.advanceTimersByTime(250);
        });
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('supports touch swipe-to-dismiss on MobileSheet handle', () => {
        vi.useFakeTimers();
        const brave = apps.find(a => a.id === 'brave')!;
        const onClose = vi.fn();

        const { container } = render(
            <MobileUnavailableSheet
                app={brave}
                onClose={onClose}
                selectedDistro="ubuntu"
                useFlatpakFallback={false}
                onEnableFlatpakAndSelect={vi.fn()}
            />
        );

        const handle = container.querySelector('[data-sheet-handle]')!;
        fireEvent.touchStart(handle, { touches: [{ clientY: 100 }] });
        fireEvent.touchMove(handle, { touches: [{ clientY: 240 }] });
        fireEvent.touchEnd(handle);

        act(() => {
            vi.advanceTimersByTime(250);
        });
        expect(onClose).toHaveBeenCalledTimes(1);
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
                    buildShareUrl={() => 'https://tuxmate.abusov.com/?distro=ubuntu&apps=firefox'}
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
            buildShareUrl: () => 'https://tuxmate.com/?distro=ubuntu&apps=firefox',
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
                activeFilter="all"
                searchQuery="Distrobox"
                selectedDistro="ubuntu"
                selectedApps={new Set()}
                isAppAvailable={() => true}
                isFlatpakFallback={() => false}
                useFlatpakFallback={false}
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
});
