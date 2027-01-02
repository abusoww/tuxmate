import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { apps, distros, supportsFlatpakFallback, isAppAvailable, type DistroId } from '@/lib/data';
import { generateInstallScript, generateCommandline } from '@/lib/generateInstallScript';
import type { NixOutputMode } from '@/lib/scripts';
import { buildAppHoverCardData } from '@/lib/tooltips';

function assertBashAndInvariants(label: string, script: string) {
    execFileSync('bash', ['-n'], { input: script, stdio: 'pipe' });

    const lines = script.split('\n');
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const trimmed = line.trim();
        if (trimmed.startsWith('#')) continue;
        expect(line, `${label}:${i + 1} ((var++)) under set -e`).not.toMatch(/\(\([A-Za-z_][A-Za-z0-9_]*\+\+\)\)/);
        expect(line, `${label}:${i + 1} literal escaped newline`).not.toMatch(/then\\n|\\nprint_summary|fi\\n/);
        expect(line, `${label}:${i + 1} [ -r /dev/tty ] ENXIO bug`).not.toContain('[ -r /dev/tty ]');
    }

    if (script.includes('print_summary()')) {
        const summaryCalls = (script.match(/^print_summary$/gm) || []).length;
        expect(summaryCalls, `${label}: print_summary call count`).toBe(1);
    }

    for (const fn of ['start_sudo_keepalive', 'init_chimera_priv', 'chimera_run', 'wait_for_lock', 'with_retry', 'has_tty']) {
        if (new RegExp(`\\b${fn}\\b`).test(script)) {
            expect(script, `${label}: missing definition for ${fn}`).toMatch(new RegExp(`${fn}\\(\\)`));
        }
    }
}

describe('Exhaustive Script & Catalog Matrix Audit', () => {
    it('generates valid bash scripts across all 11 ecosystems and edge-case combinations', () => {
        for (const d of distros) {
            const allNative = new Set(apps.filter(a => a.targets[d.id]).map(a => a.id));
            const allAvailFp = new Set(apps.filter(a => isAppAvailable(a, d.id, true)).map(a => a.id));

            if (d.id === 'nix') {
                expect(generateInstallScript({ distroId: 'nix', selectedAppIds: new Set() })).toBe('# No packages selected');
                for (const mode of ['nixos', 'home-manager', 'shell'] as NixOutputMode[]) {
                    for (const set of [
                        new Set(['steam']),
                        new Set(['firefox']),
                        new Set(['discord']),
                        new Set(['steam', 'firefox', 'docker', 'incus', 'hyprlock', 'swaylock', 'sunshine', 'ivpn']),
                        allNative,
                    ]) {
                        const cmd = generateCommandline({ distroId: 'nix', selectedAppIds: set, nixMode: mode });
                        const full = generateInstallScript({ distroId: 'nix', selectedAppIds: set, nixMode: mode });
                        expect(cmd.length, `nix/${mode}`).toBeGreaterThan(0);
                        expect(full.length, `nix/${mode}`).toBeGreaterThan(0);
                        if (mode === 'shell') {
                            assertBashAndInvariants(`nix/shell`, full);
                            expect(cmd).not.toMatch(/programs\.|services\./);
                        }
                    }
                }
                continue;
            }

            const allNativeScript = generateInstallScript({ distroId: d.id, selectedAppIds: allNative });
            assertBashAndInvariants(`${d.id}/all-native`, allNativeScript);
            if (d.id === 'chimera') {
                expect(allNativeScript.startsWith('#!/bin/sh\n')).toBe(true);
                expect(allNativeScript).toContain('exec bash "$0" "$@"');
                expect(allNativeScript).not.toMatch(/with_retry "\$ELEVATE".*&/);
                expect(allNativeScript).toContain('chimera_run "$name" "$ELEVATE" apk add "$pkg"');
            } else {
                expect(allNativeScript.startsWith('#!/usr/bin/env bash\n')).toBe(true);
            }
            if (d.id === 'flatpak') {
                expect(allNativeScript).toContain('[ "$EUID" -eq 0 ]');
            }

            if (supportsFlatpakFallback(d.id)) {
                assertBashAndInvariants(
                    `${d.id}/all-with-fp`,
                    generateInstallScript({ distroId: d.id, selectedAppIds: allAvailFp, useFlatpakFallback: true })
                );

                const fpOnlyApp = apps.find(a => !a.targets[d.id] && !a.targets.npm && !a.targets.script && a.targets.flatpak);
                if (fpOnlyApp) {
                    const s = generateInstallScript({ distroId: d.id, selectedAppIds: new Set([fpOnlyApp.id]), useFlatpakFallback: true });
                    assertBashAndInvariants(`${d.id}/fp-only`, s);
                    // Root guard must run unconditionally even if flatpak is already installed
                    expect(s.indexOf('[ "$EUID" -eq 0 ]')).toBeLessThan(s.indexOf('if ! command -v flatpak'));
                    const c = generateCommandline({ distroId: d.id, selectedAppIds: new Set([fpOnlyApp.id]), useFlatpakFallback: true });
                    expect(c).toContain('flatpak install');
                    expect(c).toContain('{ command -v flatpak >/dev/null 2>&1 || {');
                }

                for (const ids of [
                    ['codex'],
                    ['claude-code'],
                    ['ollama'],
                    ['codex', 'claude-code', 'ollama', ...(fpOnlyApp ? [fpOnlyApp.id] : [])],
                ]) {
                    const validIds = ids.filter(id => {
                        const app = apps.find(a => a.id === id);
                        return !!app && isAppAvailable(app, d.id, true);
                    });
                    if (validIds.length === 0) continue;
                    const set = new Set(validIds);
                    const s = generateInstallScript({ distroId: d.id, selectedAppIds: set, useFlatpakFallback: true });
                    assertBashAndInvariants(`${d.id}/${validIds.join('+')}`, s);
                    if (validIds.includes('codex') && !apps.find(a => a.id === 'codex')?.targets[d.id]) {
                        expect(s).toContain('export PATH="$node_dir:$PATH"');
                        expect(s).toContain('export PATH="$nvm_bin:$PATH"');
                        expect(s).toContain('sort -V');
                    }
                }
            }
        }
    }, 15_000);

    it('enforces Snap deduplication + already-installed guard, NixOS companion/incus modules, and tooltip fidelity', () => {
        const snapDupCmd = generateCommandline({ distroId: 'snap', selectedAppIds: new Set(['nodejs', 'npm', 'firefox']) });
        expect((snapDupCmd.match(/node --classic/g) || []).length).toBe(1);
        expect(snapDupCmd).toContain('{ snap list node >/dev/null 2>&1 || sudo snap install node --classic; }');
        expect(snapDupCmd).toContain('{ snap list firefox >/dev/null 2>&1 || sudo snap install firefox; }');
        execFileSync('bash', ['-n'], { input: snapDupCmd, stdio: 'pipe' });

        const nixModulesCmd = generateCommandline({
            distroId: 'nix',
            selectedAppIds: new Set(['incus', 'hyprlock', 'sunshine', 'swaylock', 'ivpn']),
            nixMode: 'nixos',
        });
        expect(nixModulesCmd).toContain('virtualisation.incus.enable = true;');
        expect(nixModulesCmd).toContain('networking.nftables.enable = true;');
        expect(nixModulesCmd).toContain('programs.hyprlock.enable = true;');
        expect(nixModulesCmd).toContain('services.sunshine.enable = true;');
        expect(nixModulesCmd).toContain('security.pam.services.swaylock = {};');
        expect(nixModulesCmd).toContain('services.ivpn.enable = true;');
        // Companion modules keep their packages in environment.systemPackages
        expect(nixModulesCmd).toContain('environment.systemPackages = with pkgs; [\n  ivpn-ui\n  swaylock\n];');

        // Hover card preserves full multi-line NixOS modules
        const virtManagerApp = apps.find(a => a.id === 'virtmanager')!;
        const virtCard = buildAppHoverCardData(virtManagerApp, 'nix', {
            isAvailable: true,
            isFlatpakFallback: false,
            useFlatpakFallback: false,
        });
        expect(virtCard.packageValue).toContain('programs.virt-manager.enable = true;');
        expect(virtCard.packageValue).toContain('virtualisation.libvirtd.enable = true;');

        // Non-Nix Linux unavailable cards must not suggest Nix for NixOS-only system modules
        const virtualboxApp = apps.find(a => a.id === 'virtualbox')!;
        const vbDebianCard = buildAppHoverCardData(virtualboxApp, 'debian', {
            isAvailable: false,
            isFlatpakFallback: false,
            useFlatpakFallback: false,
        });
        expect((vbDebianCard.unavailableLines || []).join('\n')).not.toContain('Works via: **Nix**');

        // llama-cpp unavailable tooltip must not leak "brew or nix" on Ubuntu
        const llamaApp = apps.find(a => a.id === 'llama-cpp')!;
        const llamaUbuntuCard = buildAppHoverCardData(llamaApp, 'ubuntu', {
            isAvailable: false,
            isFlatpakFallback: false,
            useFlatpakFallback: false,
        });
        expect((llamaUbuntuCard.unavailableLines || []).join('\n')).not.toContain('[brew or nix]');
    });

    it('has zero missing local icon files or orphaned metadata entries', () => {
        for (const app of apps) {
            const card = buildAppHoverCardData(app, 'ubuntu', {
                isAvailable: true,
                isFlatpakFallback: false,
                useFlatpakFallback: false,
            });
            if (card.iconUrl.startsWith('/')) {
                const diskPath = path.join(process.cwd(), 'public', card.iconUrl);
                expect(fs.existsSync(diskPath), `Missing icon file ${card.iconUrl} for ${app.id}`).toBe(true);
            }
        }

        const readJson = (p: string) => JSON.parse(fs.readFileSync(path.join(process.cwd(), 'src/lib', p), 'utf8'));
        const targetsBy = (d: DistroId) => new Set(apps.map(a => a.targets[d]).filter(Boolean));
        for (const [file, key, distro] of [
            ['aur-packages.json', 'packages', 'arch'],
            ['fedora-rpmfusion.json', 'packages', 'fedora'],
            ['chimera-user.json', 'packages', 'chimera'],
            ['nix-unfree.json', 'packages', 'nix'],
        ] as Array<[string, string, DistroId]>) {
            const data = readJson(file);
            const targets = targetsBy(distro);
            for (const pkg of data[key] || []) {
                expect(targets.has(pkg), `Orphaned package "${pkg}" in ${file}`).toBe(true);
            }
        }

        const nixModData = readJson('nix-modules.json');
        const nixTargets = targetsBy('nix');
        for (const pkg of [...Object.keys(nixModData.modules || {}), ...Object.keys(nixModData.companionModules || {})]) {
            expect(nixTargets.has(pkg), `Orphaned module "${pkg}" in nix-modules.json`).toBe(true);
        }
    });
});
