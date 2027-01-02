import { describe, it, expect } from 'vitest';
import { apps, distros, isAppAvailable, supportsFlatpakFallback, type DistroId } from '@/lib/data';
import { buildAppDescriptionTooltip, buildUnavailableTooltip } from '@/lib/tooltips';
import { UNAVAILABLE_GUIDES } from '@/lib/unavailable';

describe('Distro-Aware Tooltips', () => {
    it('never emits em dashes or en dashes for any app description or unavailable tooltip', () => {
        for (const app of apps) {
            const desc = buildAppDescriptionTooltip(app);
            expect(desc).not.toMatch(/[\u2014\u2013]/);

            for (const distro of distros) {
                if (isAppAvailable(app, distro.id, false)) continue;
                const tip = buildUnavailableTooltip(app, distro.id, { useFlatpakFallback: false });
                expect(tip, `${app.id} on ${distro.id}`).not.toMatch(/[\u2014\u2013]/);
                expect(tip, `${app.id} on ${distro.id}`).toContain(distro.name);
            }
        }
    });

    it('never leaks other-distro setup instructions onto the selected distro', () => {
        const tor = apps.find(a => a.id === 'tor')!;
        const torOnSnap = buildUnavailableTooltip(tor, 'snap');
        expect(torOnSnap).not.toMatch(/debian|contrib|apt/i);
        expect(torOnSnap).toContain('torproject.org');

        const torOnDebian = buildUnavailableTooltip(tor, 'debian');
        expect(torOnDebian).toContain('contrib');

        const steam = apps.find(a => a.id === 'steam')!;
        const steamOnArch = buildUnavailableTooltip(steam, 'arch');
        expect(steamOnArch).toContain('multilib');
        expect(steamOnArch).not.toMatch(/debian|apt/i);

        const steamOnDebian = buildUnavailableTooltip(steam, 'debian');
        expect(steamOnDebian).toContain('contrib');
        expect(steamOnDebian).not.toMatch(/multilib|pacman/i);

        const eza = apps.find(a => a.id === 'eza')!;
        expect(buildUnavailableTooltip(eza, 'fedora')).toContain('Fedora');
        expect(buildUnavailableTooltip(eza, 'flatpak')).not.toMatch(/fedora/i);

        const fsearch = apps.find(a => a.id === 'fsearch')!;
        expect(buildUnavailableTooltip(fsearch, 'fedora')).toContain('COPR');
        expect(buildUnavailableTooltip(fsearch, 'opensuse')).not.toMatch(/fedora|copr/i);
    });

    it('shows the Flatpak fallback tip on Linux distros only when Flatpak fallback is off and a Flathub target exists', () => {
        const discord = apps.find(a => a.id === 'discord')!;
        const ubuntuTip = buildUnavailableTooltip(discord, 'ubuntu', { useFlatpakFallback: false });
        expect(ubuntuTip).toContain('Flatpak fallback');
        expect(ubuntuTip).toContain('com.discordapp.Discord');

        const btop = apps.find(a => a.id === 'btop')!;
        const flatpakTip = buildUnavailableTooltip(btop, 'flatpak', { useFlatpakFallback: false });
        expect(flatpakTip).not.toContain('Flatpak fallback');

        // Verify all Linux distros that lack Discord natively get the Flatpak fallback tip
        for (const distro of distros) {
            if (!supportsFlatpakFallback(distro.id) || isAppAvailable(discord, distro.id, false)) continue;
            const tip = buildUnavailableTooltip(discord, distro.id, { useFlatpakFallback: false });
            expect(tip).toContain('Flatpak fallback');
        }
    });

    it('handles .deb/.rpm detection, balanced URL parens, repo wording, Geany Snap, and plural kernel modules', () => {
        const yaak = apps.find(a => a.id === 'yaak')!;
        const yaakOnFlatpak = buildUnavailableTooltip(yaak, 'flatpak');
        expect(yaakOnFlatpak).not.toMatch(/\.deb|\.rpm|official repos/i);
        expect(yaakOnFlatpak).toContain('yaak.app');

        const ghostty = apps.find(a => a.id === 'ghostty')!;
        const ghosttyOnUbuntu = buildUnavailableTooltip(ghostty, 'ubuntu');
        expect(ghosttyOnUbuntu).toContain('https://ghostty.org/docs/install/binary#linux-(official)');
        const ghosttyOnFlatpak = buildUnavailableTooltip(ghostty, 'flatpak');
        expect(ghosttyOnFlatpak).not.toMatch(/most repos/i);
        expect(ghosttyOnFlatpak).toContain('https://ghostty.org/docs/install/binary#linux-(official)');

        const geany = apps.find(a => a.id === 'geany')!;
        expect(buildUnavailableTooltip(geany, 'snap')).toContain('Snap is unmaintained');

        const virtualbox = apps.find(a => a.id === 'virtualbox')!;
        expect(buildUnavailableTooltip(virtualbox, 'flatpak')).toContain('CLI or system package');

        const konqueror = apps.find(a => a.id === 'konqueror')!;
        expect(konqueror.unavailableReason).not.toContain('/lt/');
        expect(buildUnavailableTooltip(konqueror, 'flatpak')).not.toMatch(/native package manager/i);
        expect(buildUnavailableTooltip(konqueror, 'homebrew')).not.toMatch(/native package manager/i);

        const chrome = apps.find(a => a.id === 'chrome')!;
        expect(buildUnavailableTooltip(chrome, 'snap')).not.toMatch(/official linux repositories/i);

        const deno = apps.find(a => a.id === 'deno')!;
        expect(buildUnavailableTooltip(deno, 'flatpak')).not.toMatch(/other distros/i);

        // macOS-only Homebrew casks must not be recommended as Linux "Works via: Homebrew" alternatives
        const helium = apps.find(a => a.id === 'helium')!;
        expect(buildUnavailableTooltip(helium, 'ubuntu')).not.toContain('Works via: **Homebrew**');

        const steamOnDebian = buildUnavailableTooltip(apps.find(a => a.id === 'steam')!, 'debian');
        expect(steamOnDebian).toContain('dpkg --add-architecture i386');
    });

    it('merges upstream links into a single friendly fallback sentence without a detached Official footer', () => {
        const podmanDesktop = apps.find(a => a.id === 'podman-desktop')!;
        const fedoraTip = buildUnavailableTooltip(podmanDesktop, 'fedora', { useFlatpakFallback: false });
        expect(fedoraTip).toContain(
            'Not packaged in official Fedora repos. Check [podman-desktop.io/downloads](https://podman-desktop.io/downloads) for official builds and other install options.'
        );
        expect(fedoraTip).not.toContain('Official:');
    });

    it('enforces strict invariants across all modular src/lib/unavailable/*.json guides', () => {
        const appById = new Map(apps.map(a => [a.id, a]));
        const validDistroIds = new Set<string>(distros.map(d => d.id));
        const mdLinkRe = /\[([^\]]+)\]\((https?:\/\/(?:[^()\s]|\([^()\s]*\))+)\)/g;

        for (const [distro, guides] of Object.entries(UNAVAILABLE_GUIDES)) {
            expect(validDistroIds.has(distro), `Unknown distro "${distro}" in UNAVAILABLE_GUIDES`).toBe(true);

            for (const [appId, text] of Object.entries(guides ?? {})) {
                const app = appById.get(appId);
                expect(app, `Orphaned guide "${distro}/${appId}" does not exist in catalog`).toBeDefined();
                if (!app) continue;

                expect(
                    Boolean(app.targets[distro as DistroId]),
                    `Stale guide "${distro}/${appId}" because a native target already exists`
                ).toBe(false);
                expect(text.trim().length, `Empty guide "${distro}/${appId}"`).toBeGreaterThan(0);
                expect(text.length, `Overlong guide "${distro}/${appId}" (${text.length} chars)`).toBeLessThanOrEqual(280);
                expect(text, `Em/en dash in "${distro}/${appId}"`).not.toMatch(/[\u2014\u2013]/);
                expect((text.match(/`/g) || []).length % 2, `Unbalanced backticks in "${distro}/${appId}"`).toBe(0);

                for (const match of text.matchAll(mdLinkRe)) {
                    expect(match[2], `Link in "${distro}/${appId}" must use https://`).toMatch(/^https:\/\//);
                }

                if (distro === 'void') {
                    expect(text, `Void guide "${appId}" leaked systemd/dinit/apt/dnf/pacman`).not.toMatch(
                        /\bsystemctl\b|\bdinitctl\b|\bapt(?:-get)?\b|\bdnf\b|\bpacman\b/i
                    );
                }
                if (distro === 'chimera') {
                    expect(text, `Chimera guide "${appId}" leaked sudo/systemd/runit/xbps/apt/dnf/pacman`).not.toMatch(
                        /\bsudo\b|\bsystemctl\b|\/etc\/sv\/|\brunit\b|\bxbps\b|\bapt(?:-get)?\b|\bdnf\b|\bpacman\b/i
                    );
                }
                if (distro === 'ubuntu' || distro === 'debian') {
                    expect(text, `${distro} guide "${appId}" leaked pacman/dnf/xbps/apk`).not.toMatch(
                        /\bpacman\b|\bdnf\b|\bxbps\b|\bapk\b/i
                    );
                }
                if (distro === 'arch' || distro === 'fedora' || distro === 'opensuse') {
                    expect(text, `${distro} guide "${appId}" leaked apt/dpkg`).not.toMatch(/\bapt(?:-get)?\b|\bdpkg\b/i);
                }
            }
        }
    });
});
