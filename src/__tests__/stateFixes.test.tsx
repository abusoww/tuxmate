import { StrictMode } from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, fireEvent, act, cleanup } from '@testing-library/react';
import { ThemeProvider, useTheme } from '@/hooks/useTheme';
import { useLinuxInit } from '@/hooks/useLinuxInit';
import { copyToClipboard } from '@/lib/clipboard';

function ThemeConsumer() {
    const { theme, toggle } = useTheme();
    return (
        <button type="button" onClick={toggle}>
            theme:{theme}
        </button>
    );
}

function LinuxInitHarness({ onState }: { onState: (state: ReturnType<typeof useLinuxInit>) => void }) {
    const state = useLinuxInit();
    onState(state);
    return (
        <div>
            <span data-testid="distro">{state.selectedDistro}</span>
            <span data-testid="apps">{Array.from(state.selectedApps).sort().join(',')}</span>
            <span data-testid="helper">{state.selectedHelper}</span>
            <span data-testid="yay">{String(state.hasYayInstalled)}</span>
            <span data-testid="rpmf">{String(state.hasRpmFusionInstalled)}</span>
        </div>
    );
}

describe('State, Theme, Hydration & Clipboard Hardening', () => {
    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        localStorage.clear();
        window.history.replaceState({}, '', '/');
    });

    it('ThemeProvider survives throwing localStorage without crashing and does not write on mount', () => {
        const setItemSpy = vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => {
            throw new DOMException('Blocked', 'SecurityError');
        });

        const { getByRole } = render(
            <ThemeProvider>
                <ThemeConsumer />
            </ThemeProvider>
        );

        expect(setItemSpy).not.toHaveBeenCalled();
        const btn = getByRole('button');
        const initialText = btn.textContent;
        fireEvent.click(btn);
        expect(btn.textContent).not.toBe(initialText);
        expect(setItemSpy).toHaveBeenCalledTimes(1);
    });

    it('preserves shared URL state under React Strict Mode and keeps unrelated params and hash', () => {
        localStorage.setItem('tuxmate_distro', 'debian');
        localStorage.setItem('tuxmate_apps', JSON.stringify(['vlc']));
        window.history.replaceState({}, '', '/?utm_source=hn&distro=arch&apps=firefox,neovim#top');

        let latestState: ReturnType<typeof useLinuxInit> | null = null;
        const { getByTestId } = render(
            <StrictMode>
                <LinuxInitHarness onState={(s) => { latestState = s; }} />
            </StrictMode>
        );

        expect(getByTestId('distro').textContent).toBe('arch');
        expect(getByTestId('apps').textContent).toBe('firefox,neovim');
        expect(window.location.search).toBe('?utm_source=hn');
        expect(window.location.hash).toBe('#top');
        expect(latestState).not.toBeNull();
    });

    it('applyProfile resets omitted AUR helper and RPM Fusion flags to safe defaults', () => {
        let latestState!: ReturnType<typeof useLinuxInit>;
        const { getByTestId } = render(
            <LinuxInitHarness onState={(s) => { latestState = s; }} />
        );

        act(() => {
            latestState.setSelectedHelper('paru');
            latestState.setHasYayInstalled(true);
            latestState.setHasRpmFusionInstalled(true);
        });
        expect(getByTestId('helper').textContent).toBe('paru');
        expect(getByTestId('yay').textContent).toBe('true');
        expect(getByTestId('rpmf').textContent).toBe('true');

        act(() => {
            latestState.applyProfile({
                version: 1,
                distro: 'arch',
                apps: ['firefox', 'nonexistent-app'],
            });
        });
        expect(getByTestId('apps').textContent).toBe('firefox');
        expect(getByTestId('helper').textContent).toBe('yay');
        expect(getByTestId('yay').textContent).toBe('false');
        expect(getByTestId('rpmf').textContent).toBe('false');
    });

    it('copyToClipboard falls back safely when navigator.clipboard is unavailable or rejects', async () => {
        const originalClipboard = navigator.clipboard;
        Object.defineProperty(navigator, 'clipboard', {
            value: { writeText: vi.fn().mockRejectedValue(new DOMException('Denied', 'NotAllowedError')) },
            configurable: true,
        });
        const execCommandMock = vi.fn().mockReturnValue(true);
        document.execCommand = execCommandMock;

        const ok = await copyToClipboard('sudo apt update');
        expect(ok).toBe(true);
        expect(execCommandMock).toHaveBeenCalledWith('copy');

        execCommandMock.mockReturnValue(false);
        const fail = await copyToClipboard('sudo apt update');
        expect(fail).toBe(false);

        Object.defineProperty(navigator, 'clipboard', {
            value: originalClipboard,
            configurable: true,
        });
    });

    it('returns universal npm/script package subtitles and keeps Flatpak fallback synced with flatpaksupport', () => {
        let latestState!: ReturnType<typeof useLinuxInit>;
        render(<LinuxInitHarness onState={(s) => { latestState = s; }} />);

        expect(latestState.getPackageName('codex')).toMatch(/^npm i -g /);
        expect(latestState.getPackageName('claude-code')).toContain('curl');

        act(() => {
            latestState.toggleApp('flatpaksupport');
        });
        expect(latestState.useFlatpakFallback).toBe(true);
        expect(latestState.selectedApps.has('flatpaksupport')).toBe(true);

        act(() => {
            latestState.setUseFlatpakFallback(false);
        });
        expect(latestState.useFlatpakFallback).toBe(false);
        expect(latestState.selectedApps.has('flatpaksupport')).toBe(false);
    });

    it('guards enableFlatpakFallbackAndSelect and applyProfile against unavailable apps and non-fallback distros', () => {
        let latestState!: ReturnType<typeof useLinuxInit>;
        render(<LinuxInitHarness onState={(s) => { latestState = s; }} />);

        // An app without Ubuntu or Flatpak target should not flip Flatpak fallback on
        act(() => {
            latestState.enableFlatpakFallbackAndSelect('nonexistent-id');
        });
        expect(latestState.useFlatpakFallback).toBe(false);

        let count = 0;
        act(() => {
            count = latestState.applyProfile({
                version: 1,
                distro: 'nix',
                apps: ['firefox', 'firefox'],
                settings: { useFlatpakFallback: true },
            });
        });
        expect(count).toBe(1);
        expect(latestState.useFlatpakFallback).toBe(false);
    });

    it('preserves saved localStorage selections and nixMode while previewing a shared URL', () => {
        localStorage.setItem('tuxmate_distro', 'debian');
        localStorage.setItem('tuxmate_apps', JSON.stringify(['vlc']));
        localStorage.setItem('tuxmate_nix_mode', 'home-manager');
        window.history.replaceState({}, '', '/?distro=ubuntu&apps=firefox');

        let latestState!: ReturnType<typeof useLinuxInit>;
        render(<LinuxInitHarness onState={(s) => { latestState = s; }} />);

        expect(latestState.selectedDistro).toBe('ubuntu');
        expect(latestState.sharedSetup).not.toBeNull();
        expect(latestState.nixMode).toBe('home-manager');
        // Merely viewing a shared link must not clobber the user's own saved localStorage setup
        expect(localStorage.getItem('tuxmate_distro')).toBe('debian');
        expect(localStorage.getItem('tuxmate_apps')).toBe(JSON.stringify(['vlc']));
        expect(localStorage.getItem('tuxmate_nix_mode')).toBe('home-manager');

        // Dismissing ("Customize apps") commits the shared setup while keeping saved nixMode intact
        act(() => {
            latestState.dismissSharedSetup();
        });
        expect(localStorage.getItem('tuxmate_distro')).toBe('ubuntu');
        expect(localStorage.getItem('tuxmate_nix_mode')).toBe('home-manager');
    });
});
