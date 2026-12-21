import { describe, it, expect } from 'vitest';
import { distros, apps, categories, getAppsByCategory, isAppAvailable } from '@/lib/data';
import { isUnfreePackage } from '@/lib/nixUnfree';
import { NIX_MODULE_MAP } from '@/lib/nixModules';
import { POST_INSTALL_NOTES } from '@/lib/postInstallNotes';

describe('Data Module', () => {
    describe('distros', () => {
        it('should have all expected distros', () => {
            const distroIds = distros.map(d => d.id);
            expect(distroIds).toContain('ubuntu');
            expect(distroIds).toContain('debian');
            expect(distroIds).toContain('arch');
            expect(distroIds).toContain('fedora');
            expect(distroIds).toContain('opensuse');
            expect(distroIds).toContain('void');
            expect(distroIds).toContain('chimera');
            expect(distroIds).toContain('nix');
            expect(distroIds).toContain('flatpak');
            expect(distroIds).toContain('snap');
        });

        it('should have valid install prefixes for imperative distros and canonical openSUSE casing', () => {
            distros.forEach(distro => {
                if (distro.id === 'nix') {
                    expect(distro.installPrefix).toBeUndefined();
                } else {
                    expect(distro.installPrefix).toBeTruthy();
                    expect(typeof distro.installPrefix).toBe('string');
                }
            });
            expect(distros.find(d => d.id === 'opensuse')?.name).toBe('openSUSE');
        });

        it('should have local icon paths', () => {
            distros.forEach(distro => {
                expect(distro.iconUrl).toBeTruthy();
                expect(distro.iconUrl).toMatch(/^\/icons\/distros\/.+\.svg$/);
                expect(distro.onColor).toMatch(/^#[0-9a-fA-F]{6}$/);
            });
        });
    });

    describe('apps', () => {
        it('should have many apps', () => {
            expect(apps.length).toBeGreaterThan(150);
        });

        it('should have required fields for each app', () => {
            apps.forEach(app => {
                expect(app.id).toBeTruthy();
                expect(app.name).toBeTruthy();
                expect(app.description).toBeTruthy();
                expect(app.category).toBeTruthy();
                expect(app.icon).toBeDefined();
                expect(app.icon.type).toBeTruthy();
                expect(app.targets).toBeDefined();
            });
        });

        it('should have unique IDs', () => {
            const ids = apps.map(a => a.id);
            const uniqueIds = new Set(ids);
            expect(uniqueIds.size).toBe(ids.length);
        });

        it('should have valid categories', () => {
            apps.forEach(app => {
                expect(categories).toContain(app.category);
            });
        });

        it('should mention Homebrew in Snap unavailability reasons when Homebrew is unavailable', () => {
            const snapOnlyReasons = apps.filter(app =>
                !app.targets.homebrew && /Snap package/i.test(app.unavailableReason || '')
            );

            expect(snapOnlyReasons).toEqual([]);
        });
    });

    describe('categories', () => {
        it('should have expected categories', () => {
            expect(categories).toContain('Web Browsers');
            expect(categories).toContain('Communication');
            expect(categories).toContain('Dev: Editors');
            expect(categories).toContain('Gaming');
        });
    });

    describe('getAppsByCategory', () => {
        it('should return apps for a valid category', () => {
            const browsers = getAppsByCategory('Web Browsers');
            expect(browsers.length).toBeGreaterThan(0);
            browsers.forEach(app => {
                expect(app.category).toBe('Web Browsers');
            });
        });

        it('should return empty array for invalid category', () => {
            // @ts-expect-error Testing invalid input
            const result = getAppsByCategory('Invalid Category');
            expect(result).toEqual([]);
        });
    });

    describe('isAppAvailable', () => {
        it('should return true for Firefox on Ubuntu', () => {
            const firefox = apps.find(a => a.id === 'firefox');
            expect(firefox).toBeDefined();
            expect(isAppAvailable(firefox!, 'ubuntu')).toBe(true);
        });

        it('should return true for Firefox on Arch', () => {
            const firefox = apps.find(a => a.id === 'firefox');
            expect(firefox).toBeDefined();
            expect(isAppAvailable(firefox!, 'arch')).toBe(true);
        });

        it('should return false for apps not on distro', () => {
            // Discord is not in Ubuntu repos
            const discord = apps.find(a => a.id === 'discord');
            expect(discord).toBeDefined();
            expect(isAppAvailable(discord!, 'ubuntu')).toBe(false);
        });

        it('should return true for GNOME Boxes on Snap', () => {
            const gnomeBoxes = apps.find(a => a.id === 'gnomeboxes');
            expect(gnomeBoxes).toBeDefined();
            expect(isAppAvailable(gnomeBoxes!, 'snap')).toBe(true);
        });

        it('should scope universal script/npm fallbacks away from Flatpak and Snap', () => {
            const claudeCode = apps.find(a => a.id === 'claude-code')!;
            const opencode = apps.find(a => a.id === 'opencode')!;
            expect(isAppAvailable(claudeCode, 'ubuntu')).toBe(true);
            expect(isAppAvailable(claudeCode, 'flatpak')).toBe(false);
            expect(isAppAvailable(claudeCode, 'snap')).toBe(false);
            expect(isAppAvailable(opencode, 'snap')).toBe(true);
        });
    });

    describe('isUnfreePackage', () => {
        it('matches exact unfree Nix attributes case-insensitively without substring false positives', () => {
            expect(isUnfreePackage('steam')).toBe(true);
            expect(isUnfreePackage('STEAM')).toBe(true);
            expect(isUnfreePackage('sublime4')).toBe(true);
            expect(isUnfreePackage('steam-run')).toBe(false);
            expect(isUnfreePackage('spotify-player')).toBe(false);
            expect(isUnfreePackage('vscode-langservers-extracted')).toBe(false);
        });
    });

    describe('NIX_MODULE_MAP & POST_INSTALL_NOTES registries', () => {
        it('only references Nix targets that exist in the catalog', () => {
            const catalogNixTargets = new Set(
                apps.map(a => a.targets.nix?.trim()).filter((v): v is string => Boolean(v))
            );
            for (const pkg of Object.keys(NIX_MODULE_MAP)) {
                expect(catalogNixTargets.has(pkg)).toBe(true);
                expect(NIX_MODULE_MAP[pkg].length).toBeGreaterThan(0);
            }
        });

        it('only references valid catalog app IDs and existing distro targets in post-install notes', () => {
            const appById = new Map(apps.map(a => [a.id, a]));
            for (const appId of Object.keys(POST_INSTALL_NOTES)) {
                const app = appById.get(appId);
                expect(app, `${appId} in post-install-notes.json must exist in catalog`).toBeDefined();
                if (!app) continue;
                expect(POST_INSTALL_NOTES[appId].note.length).toBeGreaterThan(0);
                for (const distro of POST_INSTALL_NOTES[appId].distros) {
                    expect(
                        Boolean(app.targets[distro as keyof typeof app.targets]),
                        `post-install note for ${appId} lists ${distro}, which has no target`
                    ).toBe(true);
                }
            }
        });
    });
});
