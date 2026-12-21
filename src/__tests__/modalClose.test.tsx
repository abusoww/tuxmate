import { StrictMode } from 'react';
import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest';
import { render, fireEvent, act, cleanup } from '@testing-library/react';
import { CommandDrawer } from '@/components/command/CommandDrawer';
import { HowItWorks } from '@/components/header/HowItWorks';

describe('modal close timers and shortcuts', () => {
    beforeAll(() => {
        HTMLDialogElement.prototype.showModal = function showModal() {
            this.setAttribute('open', '');
        };
        HTMLDialogElement.prototype.close = function close() {
            if (!this.hasAttribute('open')) return;
            this.removeAttribute('open');
            // Match HTML spec: dialog.close() queues an async `close` event.
            queueMicrotask(() => this.dispatchEvent(new Event('close')));
        };
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    it('cancels stale close timer in CommandDrawer after a forced native close and reopen', () => {
        vi.useFakeTimers();
        const onClose = vi.fn();
        const baseProps = {
            onClose,
            command: 'sudo pacman -S firefox',
            selectedApps: new Set(['firefox']),
            selectedCount: 1,
            copied: false,
            linkCopied: false,
            onCopyCommand: vi.fn(),
            onDownload: vi.fn(),
            onShareLink: vi.fn(),
            onExportProfile: vi.fn(),
            onImportProfile: vi.fn(),
            distroColor: '#1793d1',
            distroId: 'arch' as const,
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

        const { container, rerender } = render(<CommandDrawer {...baseProps} isOpen={true} />);
        const dialog = container.querySelector('dialog')!;

        // First Escape triggers animated close (180ms timer); second forced native close clears `open` and fires `close` early.
        fireEvent(dialog, new Event('cancel', { cancelable: true }));
        dialog.removeAttribute('open');
        fireEvent(dialog, new Event('close'));
        expect(onClose).toHaveBeenCalledTimes(1);

        // Reopen immediately before the 180ms timer would have fired.
        rerender(<CommandDrawer {...baseProps} isOpen={false} />);
        rerender(<CommandDrawer {...baseProps} isOpen={true} />);

        act(() => {
            vi.advanceTimersByTime(250);
        });
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('allows ? to close an open HowItWorks dialog even if its trigger button becomes hidden, and ignores Ctrl+?', () => {
        vi.useFakeTimers();
        const { getByRole } = render(<HowItWorks />);
        const trigger = getByRole('button', { name: 'Help and shortcuts' });

        fireEvent.click(trigger);
        expect(document.querySelector('dialog[open]')).not.toBeNull();

        // Simulate responsive layout hiding the trigger button after the modal opened.
        Object.defineProperty(trigger, 'offsetParent', { configurable: true, get: () => null });

        fireEvent.keyDown(document, { key: '?', ctrlKey: true });
        act(() => {
            vi.advanceTimersByTime(250);
        });
        expect(document.querySelector('dialog[open]')).not.toBeNull();

        fireEvent.keyDown(document, { key: '?' });
        act(() => {
            vi.advanceTimersByTime(250);
        });
        expect(document.querySelector('dialog[open]')).toBeNull();
    });

    it('keeps Help and Preview open under React StrictMode when dialog.close() queues a stale close event', async () => {
        const onDrawerClose = vi.fn();
        const { getByRole } = render(
            <StrictMode>
                <HowItWorks />
                <CommandDrawer
                    isOpen={true}
                    onClose={onDrawerClose}
                    command="sudo apt install -y firefox"
                    selectedApps={new Set(['firefox'])}
                    selectedCount={1}
                    copied={false}
                    linkCopied={false}
                    onCopyCommand={vi.fn()}
                    onDownload={vi.fn()}
                    onShareLink={vi.fn()}
                    onExportProfile={vi.fn()}
                    onImportProfile={vi.fn()}
                    distroColor="#E95420"
                    distroId="ubuntu"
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

        fireEvent.click(getByRole('button', { name: 'Help and shortcuts' }));
        await act(async () => {
            await Promise.resolve();
        });

        expect(onDrawerClose).not.toHaveBeenCalled();
        expect(document.querySelectorAll('dialog[open]')).toHaveLength(2);
    });

    it('resets CommandDrawer closing state when closed externally mid-animation and reopened', () => {
        vi.useFakeTimers();
        const baseProps = {
            onClose: vi.fn(),
            command: 'sudo pacman -S firefox',
            selectedApps: new Set(['firefox']),
            selectedCount: 1,
            copied: false,
            linkCopied: false,
            onCopyCommand: vi.fn(),
            onDownload: vi.fn(),
            onShareLink: vi.fn(),
            onExportProfile: vi.fn(),
            onImportProfile: vi.fn(),
            distroColor: '#1793d1',
            distroId: 'arch' as const,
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

        const { container, rerender } = render(<CommandDrawer {...baseProps} isOpen={true} />);
        const dialog = container.querySelector('dialog')!;
        fireEvent(dialog, new Event('cancel', { cancelable: true }));
        expect(dialog.getAttribute('data-closing')).toBe('true');

        // External close before 180ms animation ends (e.g. clicking Share or clearing selection)
        rerender(<CommandDrawer {...baseProps} isOpen={false} />);
        rerender(<CommandDrawer {...baseProps} isOpen={true} />);

        const reopened = container.querySelector('dialog')!;
        expect(reopened.getAttribute('data-closing')).toBeNull();
        expect(reopened.innerHTML).not.toContain('animate-fade-out');
        expect(reopened.innerHTML).not.toContain('animate-modal-exit');
    });
});
