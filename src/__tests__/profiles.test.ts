import { describe, it, expect } from 'vitest';
import {
    createProfile,
    serializeProfile,
    parseProfileJson,
    inspectProfileImport,
    encodeShareSearchParams,
    parseShareSearchParams,
} from '@/lib/profiles';

describe('Profiles & Shareable Setup URLs', () => {
    it('creates, serializes, and parses valid JSON profiles while filtering unavailable/fake IDs', () => {
        const profile = createProfile({
            distro: 'arch',
            selectedApps: ['neovim', 'firefox', 'nonexistent-pkg-xyz'],
            aurHelper: 'paru',
            hasAurHelperInstalled: true,
        });

        expect(profile.distro).toBe('arch');
        expect(profile.apps).toEqual(['firefox', 'neovim']);
        expect(profile.settings?.aurHelper).toBe('paru');
        expect(profile.settings?.hasAurHelperInstalled).toBe(true);

        const json = serializeProfile(profile);
        const parsed = parseProfileJson(json);
        expect(parsed).toEqual(profile);
    });

    it('rejects malformed or invalid JSON profiles with clear errors', () => {
        expect(() => parseProfileJson('{bad json')).toThrow('Invalid JSON');
        expect(() => parseProfileJson('{"distro":"gentoo","apps":[]}')).toThrow('distro');
        expect(() => parseProfileJson('{"distro":"arch","apps":"firefox"}')).toThrow('apps');
    });

    it('encodes and decodes human-readable shareable URLs accurately', () => {
        const profile = createProfile({
            distro: 'fedora',
            selectedApps: ['steam', 'firefox'],
            hasRpmFusionInstalled: true,
        });

        const query = encodeShareSearchParams(profile);
        expect(query).toBe('?distro=fedora&apps=firefox,steam&rpmfReady=1');

        const decoded = parseShareSearchParams(query);
        expect(decoded?.distro).toBe('fedora');
        expect(decoded?.apps).toEqual(['firefox', 'steam']);
        expect(decoded?.settings?.hasRpmFusionInstalled).toBe(true);
    });

    it('returns null when URL has no TuxMate share parameters or invalid/unrelated params', () => {
        expect(parseShareSearchParams('')).toBeNull();
        expect(parseShareSearchParams('?utm_source=github')).toBeNull();
        expect(parseShareSearchParams('?d=1')).toBeNull();
        expect(parseShareSearchParams('?distro=manjaro&apps=firefox')).toBeNull();
        expect(parseShareSearchParams('?a=newsletter')).toBeNull();
    });

    it('accepts case-insensitive distro names in share URLs and JSON profiles', () => {
        const fromUrl = parseShareSearchParams('?distro=Arch&apps=firefox');
        expect(fromUrl?.distro).toBe('arch');
        expect(fromUrl?.apps).toEqual(['firefox']);

        const fromJson = parseProfileJson('{"version":1,"distro":" Fedora ","apps":["firefox"]}');
        expect(fromJson.distro).toBe('fedora');
        expect(fromJson.apps).toEqual(['firefox']);
    });

    it('preserves Flatpak fallback apps and setting in JSON profiles and shareable URLs', () => {
        const profile = createProfile({
            distro: 'ubuntu',
            selectedApps: ['firefox', 'discord'],
            useFlatpakFallback: true,
        });

        expect(profile.apps).toEqual(['discord', 'firefox']);
        expect(profile.settings?.useFlatpakFallback).toBe(true);

        const roundtripJson = parseProfileJson(serializeProfile(profile));
        expect(roundtripJson).toEqual(profile);

        const query = encodeShareSearchParams(profile);
        expect(query).toBe('?distro=ubuntu&apps=discord,firefox&flatpak=1');

        const decoded = parseShareSearchParams(query);
        expect(decoded?.apps).toEqual(['discord', 'firefox']);
        expect(decoded?.settings?.useFlatpakFallback).toBe(true);
    });

    it('sanitizes, encodes, and decodes optional share notes with length capping and alias support', () => {
        const longNote = `  My\t\nFedora\u0007  Gaming Setup ${'x'.repeat(100)} `;
        const profile = createProfile({
            distro: 'fedora',
            selectedApps: ['firefox', 'steam'],
            note: longNote,
        });

        expect(profile.note).toBeDefined();
        expect(profile.note!.length).toBeLessThanOrEqual(80);
        expect(profile.note).toMatch(/^My Fedora Gaming Setup x+$/);

        const query = encodeShareSearchParams(profile);
        expect(query).toContain('&note=');

        const decoded = parseShareSearchParams(query);
        expect(decoded?.note).toBe(profile.note);

        const fromAlias = parseShareSearchParams('?distro=arch&apps=firefox&title=Hyprland+rice+deps');
        expect(fromAlias?.note).toBe('Hyprland rice deps');

        const fromShort = parseShareSearchParams('?d=ubuntu&a=firefox&n=Fresh+laptop');
        expect(fromShort?.note).toBe('Fresh laptop');
    });

    it('normalizes mixed-case app IDs/helpers, rejects unsupported versions, and never wipes selections on empty share links', () => {
        const mixedUrl = parseShareSearchParams('?distro=Arch&apps=Firefox,Neovim&helper=PARU');
        expect(mixedUrl?.distro).toBe('arch');
        expect(mixedUrl?.apps).toEqual(['firefox', 'neovim']);
        expect(mixedUrl?.settings?.aurHelper).toBe('paru');

        expect(parseShareSearchParams('?distro=arch&apps=nonexistent-foo')).toBeNull();
        expect(() => parseProfileJson('{"version":2,"distro":"ubuntu","apps":["firefox"]}')).toThrow('version');

        const inspected = inspectProfileImport('{"version":1,"distro":"ubuntu","apps":["Firefox","nonexistent-foo",123]}');
        expect(inspected.profile.apps).toEqual(['firefox']);
        expect(inspected.rawAppCount).toBe(3);
        expect(inspected.droppedCount).toBe(2);
    });

    it('preserves Nix output mode in JSON profiles and shareable URLs', () => {
        const hmProfile = createProfile({
            distro: 'nix',
            selectedApps: ['firefox', 'steam'],
            nixMode: 'home-manager',
        });
        expect(hmProfile.settings?.nixMode).toBe('home-manager');
        expect(parseProfileJson(serializeProfile(hmProfile))).toEqual(hmProfile);

        const hmQuery = encodeShareSearchParams(hmProfile);
        expect(hmQuery).toBe('?distro=nix&apps=firefox,steam&nix=home-manager');
        expect(parseShareSearchParams(hmQuery)?.settings?.nixMode).toBe('home-manager');

        const shellProfile = createProfile({
            distro: 'nix',
            selectedApps: ['firefox'],
            nixMode: 'shell',
        });
        expect(encodeShareSearchParams(shellProfile)).toBe('?distro=nix&apps=firefox&nix=shell');
        expect(parseShareSearchParams('?distro=nix&apps=firefox&nixMode=shell')?.settings?.nixMode).toBe('shell');

        // Default NixOS mode keeps share URLs compact
        const nixosProfile = createProfile({
            distro: 'nix',
            selectedApps: ['firefox'],
            nixMode: 'nixos',
        });
        expect(encodeShareSearchParams(nixosProfile)).toBe('?distro=nix&apps=firefox');
    });

    it('scopes Arch and Fedora settings strictly to their matching distros so cross-distro profiles never poison state', () => {
        const ubuntuProfile = createProfile({
            distro: 'ubuntu',
            selectedApps: ['firefox'],
            aurHelper: 'paru',
            hasAurHelperInstalled: true,
            hasRpmFusionInstalled: true,
        });
        expect(ubuntuProfile.settings).toBeUndefined();

        const craftedUrl = parseShareSearchParams('?distro=ubuntu&apps=firefox&helper=paru&aurReady=1&rpmfReady=1');
        expect(craftedUrl?.settings).toBeUndefined();
    });
});
