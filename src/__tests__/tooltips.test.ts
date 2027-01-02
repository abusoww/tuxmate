import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { apps, distros, isAppAvailable, isFlatpakFallbackApp, supportsFlatpakFallback, type DistroId } from '@/lib/data';
import { buildAppDescriptionTooltip, buildUnavailableTooltip } from '@/lib/tooltips';
import { UNAVAILABLE_GUIDES, getUnavailableGuide } from '@/lib/unavailable';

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
        expect(torOnDebian).toContain('debian.sources');

        const steam = apps.find(a => a.id === 'steam')!;
        const steamOnArch = buildUnavailableTooltip(steam, 'arch');
        expect(steamOnArch).toContain('multilib');
        expect(steamOnArch).not.toMatch(/debian|apt/i);

        const steamOnDebian = buildUnavailableTooltip(steam, 'debian');
        expect(steamOnDebian).toContain('contrib');
        expect(steamOnDebian).not.toMatch(/multilib|pacman/i);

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
        const ghosttyOnDebian = buildUnavailableTooltip(ghostty, 'debian');
        expect(ghosttyOnDebian).toContain('https://ghostty.org/docs/install/binary#debian-and-ubuntu');
        const ghosttyOnFlatpak = buildUnavailableTooltip(ghostty, 'flatpak');
        expect(ghosttyOnFlatpak).not.toMatch(/most repos/i);
        expect(ghosttyOnFlatpak).toContain('https://ghostty.org/docs/install/binary#linux');

        const geany = apps.find(a => a.id === 'geany')!;
        expect(buildUnavailableTooltip(geany, 'snap')).toContain('No official Snap exists');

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
        expect(buildUnavailableTooltip(deno, 'ubuntu')).not.toMatch(/other distros/i);

        // macOS-only Homebrew casks must not be recommended as Linux "Works via: Homebrew" alternatives
        const helium = apps.find(a => a.id === 'helium')!;
        expect(buildUnavailableTooltip(helium, 'ubuntu')).not.toContain('Works via: **Homebrew**');

        const steamOnDebian = buildUnavailableTooltip(apps.find(a => a.id === 'steam')!, 'debian');
        expect(steamOnDebian).toContain('dpkg --add-architecture i386');
    });

    it('gates host-incompatible alternatives, includes universal-target distros, and classifies GUI terminals accurately', () => {
        const brave = apps.find(a => a.id === 'brave')!;
        expect(buildUnavailableTooltip(brave, 'void')).not.toContain('Snap');

        const discord = apps.find(a => a.id === 'discord')!;
        const discordOnChimera = buildUnavailableTooltip(discord, 'chimera');
        expect(discordOnChimera).not.toContain('Snap');
        expect(discordOnChimera).not.toContain('Homebrew');

        const zig = apps.find(a => a.id === 'zig')!;
        expect(buildUnavailableTooltip(zig, 'chimera')).not.toContain('Homebrew');

        const claudeCode = apps.find(a => a.id === 'claude-code')!;
        expect(buildUnavailableTooltip(claudeCode, 'flatpak')).toContain('Ubuntu');

        const ptyxis = apps.find(a => a.id === 'ptyxis')!;
        expect(buildUnavailableTooltip(ptyxis, 'snap')).not.toContain('CLI or system package');
        expect(buildUnavailableTooltip(ptyxis, 'snap')).toContain('Linux desktop terminal emulator');

        const virtmanager = apps.find(a => a.id === 'virtmanager')!;
        expect(buildUnavailableTooltip(virtmanager, 'flatpak')).toContain('CLI or system package');

        const resources = apps.find(a => a.id === 'resources')!;
        expect(buildUnavailableTooltip(resources, 'homebrew')).toContain('Linux-only system monitor');

        const warehouse = apps.find(a => a.id === 'warehouse')!;
        expect(buildUnavailableTooltip(warehouse, 'homebrew')).toContain('Linux Flatpak manager');

        const flatseal = apps.find(a => a.id === 'flatseal')!;
        expect(buildUnavailableTooltip(flatseal, 'homebrew')).toContain('Flatpak permission manager');

        const freecad = apps.find(a => a.id === 'freecad')!;
        expect(buildUnavailableTooltip(freecad, 'chimera')).toContain('Flathub');

        const cpux = apps.find(a => a.id === 'cpux')!;
        expect(buildUnavailableTooltip(cpux, 'chimera')).toContain('Flathub');
    });

    it('merges upstream links into a single friendly fallback sentence and checks official wording on labels only', () => {
        const podmanDesktop = apps.find(a => a.id === 'podman-desktop')!;
        const fedoraTip = buildUnavailableTooltip(podmanDesktop, 'fedora', { useFlatpakFallback: false });
        expect(fedoraTip).toContain(
            'Not packaged in official Fedora repos. Check [podman-desktop.io/downloads](https://podman-desktop.io/downloads) for official builds and other install options.'
        );
        expect(fedoraTip).not.toContain('Official:');

        // Balanced-paren URL with "official" only inside the URL fragment must still keep "official builds" in copy.
        const mockApp = {
            ...podmanDesktop,
            id: 'mock-url-official',
            unavailableReason: 'Not in most repos. See [example.org](https://example.org/docs#linux-(official)) for info.',
        };
        const mockTip = buildUnavailableTooltip(mockApp, 'flatpak');
        expect(mockTip).toContain('Check [example.org](https://example.org/docs#linux-(official)) for official builds and other install options.');
    });

    it('guards prototype keys in unavailable guide and target availability lookups', () => {
        expect(getUnavailableGuide('name', 'toString' as DistroId)).toBeUndefined();
        expect(getUnavailableGuide('length', 'toString' as DistroId)).toBeUndefined();

        const emptyTargetApp = {
            ...apps[0],
            targets: { ubuntu: undefined, flatpak: '' },
        };
        expect(isAppAvailable(emptyTargetApp, 'ubuntu')).toBe(false);
        expect(isFlatpakFallbackApp(emptyTargetApp, 'ubuntu', true)).toBe(false);
        expect(isAppAvailable(emptyTargetApp, 'toString' as DistroId)).toBe(false);
    });

    it('enforces strict invariants across all modular src/lib/unavailable/*.json guides', () => {
        const unavailableDir = path.join(process.cwd(), 'src/lib/unavailable');
        const diskJsonDistros = fs
            .readdirSync(unavailableDir)
            .filter(f => f.endsWith('.json'))
            .map(f => f.replace(/\.json$/, ''))
            .sort();
        const registeredDistros = Object.keys(UNAVAILABLE_GUIDES).sort();
        expect(registeredDistros).toEqual(diskJsonDistros);

        const appById = new Map(apps.map(a => [a.id, a]));
        const validDistroIds = new Set<string>(distros.map(d => d.id));
        const anyMdLinkRe = /\[([^\]]*)\]\(((?:[^()\s]|\([^()\s]*\))+)\)/g;

        const leakPatterns: Partial<Record<DistroId, RegExp>> = {
            ubuntu: /\bpacman\b|\bdnf\b|\bxbps\b|\bapk\b|\bzypper\b/i,
            debian: /\bpacman\b|\bdnf\b|\bxbps\b|\bapk\b|\bzypper\b|\bppa:/i,
            arch: /\bapt(?:-get)?\b|\bdpkg\b|\bdnf\b|\bcopr\b|\bxbps\b|\bapk\b|\bzypper\b/i,
            fedora: /\bapt(?:-get)?\b|\bdpkg\b|\bpacman\b|\bxbps\b|\bapk\b|\bzypper\b/i,
            opensuse: /\bapt(?:-get)?\b|\bdpkg\b|\bpacman\b|\bdnf\b|\bcopr\b|\bxbps\b|\bapk\b/i,
            void: /\bsystemctl\b|\bdinitctl\b|\bapt(?:-get)?\b|\bdpkg\b|\bdnf\b|\bpacman\b|\bapk\b|\bzypper\b/i,
            chimera: /\bsudo\b|\bsystemctl\b|\/etc\/sv\/|\brunit\b|\bxbps\b|\bapt(?:-get)?\b|\bdpkg\b|\bdnf\b|\bpacman\b|\bzypper\b/i,
            nix: /\bapt(?:-get)?\b|\bdpkg\b|\bdnf\b|\bpacman\b|\bxbps\b|\bapk\b|\bzypper\b/i,
            snap: /\bapt(?:-get)?\b|\bdpkg\b|\bdnf\b|\bpacman\b|\bxbps\b|\bapk\b|\bzypper\b/i,
        };

        for (const [distro, guides] of Object.entries(UNAVAILABLE_GUIDES)) {
            expect(validDistroIds.has(distro), `Unknown distro "${distro}" in UNAVAILABLE_GUIDES`).toBe(true);

            for (const [appId, text] of Object.entries(guides ?? {})) {
                const app = appById.get(appId);
                expect(app, `Orphaned guide "${distro}/${appId}" does not exist in catalog`).toBeDefined();
                if (!app) continue;

                expect(
                    isAppAvailable(app, distro as DistroId, false),
                    `Stale guide "${distro}/${appId}" because the app is already available`
                ).toBe(false);
                expect(text.trim().length, `Empty guide "${distro}/${appId}"`).toBeGreaterThan(0);
                expect(text.length, `Overlong guide "${distro}/${appId}" (${text.length} chars)`).toBeLessThanOrEqual(280);
                expect(text, `Embedded newline in "${distro}/${appId}"`).not.toContain('\n');
                expect(text, `Em/en dash in "${distro}/${appId}"`).not.toMatch(/[\u2014\u2013]/);
                expect((text.match(/`/g) || []).length % 2, `Unbalanced backticks in "${distro}/${appId}"`).toBe(0);
                expect((text.match(/\*\*/g) || []).length % 2, `Unbalanced bold markers in "${distro}/${appId}"`).toBe(0);

                for (const match of text.matchAll(anyMdLinkRe)) {
                    const label = match[1].trim();
                    const href = match[2].trim();
                    expect(label.length, `Blank link label in "${distro}/${appId}"`).toBeGreaterThan(0);
                    const parsed = new URL(href);
                    expect(parsed.protocol, `Link in "${distro}/${appId}" must use https:`).toBe('https:');
                    expect(parsed.hostname.length, `Link in "${distro}/${appId}" missing host`).toBeGreaterThan(0);
                }

                const leakRe = leakPatterns[distro as DistroId];
                if (leakRe) {
                    expect(text, `${distro} guide "${appId}" leaked foreign distro/init syntax`).not.toMatch(leakRe);
                }
            }
        }
    });
});
