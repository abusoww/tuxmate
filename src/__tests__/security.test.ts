import { describe, it, expect } from 'vitest';
import { apps, distros, type DistroId } from '@/lib/data';
import { UNAVAILABLE_GUIDES } from '@/lib/unavailable';
import { escapeShellString } from '@/lib/scripts/shared';
import { parseProfileJson } from '@/lib/profiles';
import { generateInstallScript, generateCommandline } from '@/lib/generateInstallScript';

const SAFE_PKG_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9.+:@/_-]*$/;
const SAFE_FLATPAK_ID_RE = /^[A-Za-z0-9_]+(\.[A-Za-z0-9_-]+)+$/;
const SAFE_SNAP_TARGET_RE = /^[a-z0-9][a-z0-9-]*( --classic)?$/;
const SAFE_BREW_TARGET_RE = /^(--cask )?[a-z0-9][a-z0-9@.+/_-]*$/;
const SAFE_NPM_PKG_RE = /^(@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/;
const SAFE_SCRIPT_ALLOWLIST = new Set([
    'curl -fsSL https://claude.ai/install.sh | bash',
    'curl -fsSL https://opencode.ai/install | bash',
    'curl -fsSL https://ollama.com/install.sh | sh',
]);

describe('Security & Catalog Integrity Invariants', () => {
    it('forbids shell metacharacters or malformed tokens across all 270+ app targets', () => {
        const forbiddenChars = /[;&|`$<>\\'"\n\r\t]/;

        for (const app of apps) {
            for (const [ecosystem, rawTarget] of Object.entries(app.targets)) {
                if (!rawTarget) continue;

                if (ecosystem === 'script') {
                    expect(
                        SAFE_SCRIPT_ALLOWLIST.has(rawTarget),
                        `${app.id}.targets.script must be explicitly allowlisted: ${rawTarget}`
                    ).toBe(true);
                    continue;
                }

                expect(
                    forbiddenChars.test(rawTarget),
                    `${app.id}.targets.${ecosystem} contains forbidden shell characters: ${rawTarget}`
                ).toBe(false);

                switch (ecosystem) {
                    case 'flatpak':
                        expect(rawTarget, `${app.id} flatpak ID`).toMatch(SAFE_FLATPAK_ID_RE);
                        break;
                    case 'snap':
                        expect(rawTarget, `${app.id} snap target`).toMatch(SAFE_SNAP_TARGET_RE);
                        break;
                    case 'homebrew':
                        expect(rawTarget, `${app.id} homebrew target`).toMatch(SAFE_BREW_TARGET_RE);
                        break;
                    case 'npm':
                        expect(rawTarget, `${app.id} npm target`).toMatch(SAFE_NPM_PKG_RE);
                        break;
                    default:
                        expect(rawTarget, `${app.id}.${ecosystem} package name`).toMatch(SAFE_PKG_NAME_RE);
                        break;
                }
            }
        }
    });

    it('escapes dangerous double-quoted shell injection payloads in escapeShellString', () => {
        const payloads = [
            '$(rm -rf /)',
            '`whoami`',
            'App "Quoted" $HOME',
            'Slash\\Test',
        ];

        for (const payload of payloads) {
            const escaped = escapeShellString(payload);
            expect(escaped).not.toMatch(/(?<!\\)\$/);
            expect(escaped).not.toMatch(/(?<!\\)`/);
            expect(escaped).not.toMatch(/(?<!\\)"/);
        }
    });

    it('rejects malformed, non-object, and prototype-polluting JSON profiles safely', () => {
        const badInputs = [
            '',
            'not json',
            'null',
            '[]',
            '"ubuntu"',
            '123',
            JSON.stringify({ version: 1, distro: 'invalid-distro', apps: ['firefox'] }),
            JSON.stringify({ version: 1, distro: 'ubuntu', apps: 'firefox' }),
            JSON.stringify({ version: 1, apps: ['firefox'] }),
        ];

        for (const input of badInputs) {
            expect(() => parseProfileJson(input)).toThrow();
        }

        const protoPayload = '{"version":1,"distro":"ubuntu","apps":["firefox","__proto__","constructor"],"settings":{"__proto__":{"polluted":true}}}';
        const parsed = parseProfileJson(protoPayload);
        expect(parsed.apps).toEqual(['firefox']);
        expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    });

    it('keeps safe system PATH ordering and zero Arch partial upgrades across all generated scripts', () => {
        const bashDistros: DistroId[] = ['ubuntu', 'debian', 'arch', 'fedora', 'opensuse', 'void', 'chimera', 'flatpak', 'snap', 'homebrew'];

        for (const distroId of bashDistros) {
            const script = generateInstallScript({
                distroId,
                selectedAppIds: new Set(['firefox']),
            });
            expect(script).toContain('set -euo pipefail');

            const pathMatch = script.match(/export PATH="([^"]+)"/);
            expect(pathMatch, `${distroId} must declare explicit PATH`).toBeTruthy();
            const pathEntries = pathMatch![1].split(':');
            const usrBinIdx = pathEntries.indexOf('/usr/bin');
            const localBinIdx = pathEntries.indexOf('$HOME/.local/bin');
            expect(usrBinIdx).toBeGreaterThanOrEqual(0);
            expect(localBinIdx).toBeGreaterThan(usrBinIdx);

            if (distroId === 'arch') {
                expect(script).not.toMatch(/pacman\s+-Sy\s/);
                expect(script).toContain('pacman -Syu');
            }
        }

        const archOneLiner = generateCommandline({
            distroId: 'arch',
            selectedAppIds: new Set(['firefox', 'brave']),
            helper: 'paru',
            hasAurHelperInstalled: false,
        });
        expect(archOneLiner).not.toMatch(/pacman\s+-Sy\s/);
        expect(archOneLiner).toContain('paru-bin.git');
    });

    it('contains only recognized top-level keys and distro targets across every catalog app', () => {
        const validTopKeys = new Set([
            'id',
            'name',
            'description',
            'category',
            'icon',
            'targets',
            'unavailableReason',
            'note',
        ]);
        const validTargetKeys = new Set<string>([...distros.map(d => d.id), 'npm', 'script']);
        for (const app of apps) {
            for (const key of Object.keys(app)) {
                expect(validTopKeys.has(key), `${app.id} has unknown top-level key "${key}"`).toBe(true);
            }
            for (const key of Object.keys(app.targets)) {
                expect(validTargetKeys.has(key), `${app.id} has unknown target key "${key}"`).toBe(true);
            }
        }
    });

    it('restricts all markdown links in catalog descriptions, notes, and unavailable guides to valid http(s) URLs', () => {
        const mdLinkRe = /\[([^\]]*)\]\(((?:[^()\s]|\([^()\s]*\))+)\)/g;
        const assertSafeLinks = (labelContext: string, text: string) => {
            for (const match of text.matchAll(mdLinkRe)) {
                const label = match[1].trim();
                const href = match[2].trim();
                expect(label.length, `${labelContext} has blank markdown link label: ${match[0]}`).toBeGreaterThan(0);
                let parsed: URL | null = null;
                try {
                    parsed = new URL(href);
                } catch {
                    parsed = null;
                }
                expect(
                    parsed !== null && (parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.hostname.length > 0,
                    `${labelContext} has invalid or non-http(s) markdown link: ${match[0]}`
                ).toBe(true);
            }
        };

        for (const app of apps) {
            const fields = [
                app.description,
                app.note,
                app.unavailableReason,
            ].filter((v): v is string => typeof v === 'string');

            for (const text of fields) {
                assertSafeLinks(app.id, text);
            }
        }

        for (const [distro, guides] of Object.entries(UNAVAILABLE_GUIDES)) {
            for (const [appId, text] of Object.entries(guides ?? {})) {
                assertSafeLinks(`${distro}/${appId}`, text);
            }
        }
    });
});
