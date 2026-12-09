import { StrictMode } from 'react';
import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest';
import { render, fireEvent, act, cleanup } from '@testing-library/react';
import { ShareSetupModal, SharedSetupModal } from '@/components/share';
import { useLinuxInit } from '@/hooks/useLinuxInit';

function SharedUrlProbe() {
    const state = useLinuxInit();
    return (
        <div>
            <span data-testid="hydrated">{String(state.isHydrated)}</span>
            <span data-testid="note">{state.sharedSetup?.note ?? ''}</span>
            <span data-testid="count">{state.sharedSetup?.appIds.length ?? 0}</span>
            <button type="button" onClick={state.dismissSharedSetup}>
                Dismiss
            </button>
        </div>
    );
}

describe('ShareSetupModal & SharedSetupModal', () => {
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
        vi.restoreAllMocks();
        vi.useRealTimers();
        window.localStorage.clear();
        window.history.replaceState({}, '', '/');
    });

    it('updates live share URL as optional note is typed and copies on click', async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        Object.defineProperty(navigator, 'clipboard', {
            value: { writeText },
            configurable: true,
        });

        const onCopied = vi.fn();
        const { getByLabelText, getByRole, getByText } = render(
            <ShareSetupModal
                isOpen={true}
                onClose={vi.fn()}
                distroId="arch"
                selectedCount={2}
                buildShareUrl={(note) =>
                    `https://tuxmate.com/?distro=arch&apps=firefox,waybar${note?.trim() ? `&note=${encodeURIComponent(note.trim())}` : ''}`
                }
                onCopied={onCopied}
            />
        );

        const input = getByLabelText(/Add a short note/i);
        fireEvent.change(input, { target: { value: 'Hyprland rice deps' } });

        expect(
            getByText('https://tuxmate.com/?distro=arch&apps=firefox,waybar&note=Hyprland%20rice%20deps')
        ).toBeTruthy();

        await act(async () => {
            fireEvent.click(getByRole('button', { name: /Copy Link/i }));
        });

        expect(writeText).toHaveBeenCalledWith(
            'https://tuxmate.com/?distro=arch&apps=firefox,waybar&note=Hyprland%20rice%20deps'
        );
        expect(onCopied).toHaveBeenCalledTimes(1);
    });

    it('renders shared note, app chips, and switches between One-Liner and Full Script under StrictMode', () => {
        vi.useFakeTimers();
        const onDismiss = vi.fn();
        const { getByText, getByRole } = render(
            <StrictMode>
                <SharedSetupModal
                    sharedSetup={{
                        distro: 'fedora',
                        appIds: ['firefox', 'docker'],
                        note: 'Fedora workstation basics',
                        useFlatpakFallback: false,
                    }}
                    onDismiss={onDismiss}
                    command="sudo dnf install -y firefox moby-engine"
                    selectedApps={new Set(['firefox', 'docker'])}
                    copied={false}
                    onCopyCommand={vi.fn()}
                    onDownload={vi.fn()}
                    distroId="fedora"
                    useFlatpakFallback={false}
                    isFlatpakFallback={() => false}
                    getPackageName={(id) => (id === 'docker' ? 'moby-engine' : id)}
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
                    hasFlatpakFallbackPackages={false}
                    flatpakFallbackAppNames={[]}
                />
            </StrictMode>
        );

        expect(getByText('Fedora workstation basics')).toBeTruthy();
        expect(getByText('Firefox')).toBeTruthy();
        expect(getByText('Docker')).toBeTruthy();
        expect(getByText('sudo dnf install -y firefox moby-engine')).toBeTruthy();

        fireEvent.click(getByRole('button', { name: /Full Script/i }));
        expect(getByText(/set -euo pipefail/)).toBeTruthy();

        fireEvent.click(getByRole('button', { name: /Customize apps/i }));
        act(() => {
            vi.advanceTimersByTime(200);
        });
        expect(onDismiss).toHaveBeenCalledTimes(1);
    });

    it('hydrates sharedSetup with note under React StrictMode and strips note param from URL', () => {
        window.history.replaceState(
            {},
            '',
            '/?distro=arch&apps=firefox,waybar&note=My+Arch+Rice&ref=reddit#top'
        );

        const { getByTestId, getByRole } = render(
            <StrictMode>
                <SharedUrlProbe />
            </StrictMode>
        );

        expect(getByTestId('hydrated').textContent).toBe('true');
        expect(getByTestId('note').textContent).toBe('My Arch Rice');
        expect(getByTestId('count').textContent).toBe('2');
        expect(window.location.search).toBe('?ref=reddit');
        expect(window.location.hash).toBe('#top');

        fireEvent.click(getByRole('button', { name: 'Dismiss' }));
        expect(getByTestId('count').textContent).toBe('0');
    });
});
