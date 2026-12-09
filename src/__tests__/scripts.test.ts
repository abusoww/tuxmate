import { execFileSync } from 'node:child_process';
import { describe, it, expect } from 'vitest';
import { generateArchScript } from '@/lib/scripts/arch';
import { generateUbuntuScript } from '@/lib/scripts/ubuntu';
import { generateDebianScript } from '@/lib/scripts/debian';
import { generateFedoraScript } from '@/lib/scripts/fedora';
import { generateOpenSUSEScript } from '@/lib/scripts/opensuse';
import { generateFlatpakScript } from '@/lib/scripts/flatpak';
import { generateSnapScript } from '@/lib/scripts/snap';
import { generateHomebrewScript } from '@/lib/scripts/homebrew';
import { generateInstallScript, generateCommandline, RPMFUSION_SETUP_CMD } from '@/lib/generateInstallScript';
import { isRpmFusionPackage } from '@/lib/rpmFusion';
import { type DistroId, type AppData } from '@/lib/data';
import type { PackageInfo } from '@/lib/scripts/shared';

function hasShellCheck(): boolean {
    try {
        execFileSync('shellcheck', ['--version'], { stdio: 'pipe' });
        return true;
    } catch {
        return false;
    }
}

const SHELLCHECK_AVAILABLE = hasShellCheck();
const REQUIRE_SHELLCHECK = process.env.CI === 'true';

function assertValidBashSyntax(script: string) {
    expect(script).not.toContain('\\nprint_summary');
    expect(script).not.toContain('then\\n');
    execFileSync('bash', ['-n'], { input: script, stdio: 'pipe' });

    if (SHELLCHECK_AVAILABLE || REQUIRE_SHELLCHECK) {
        execFileSync('shellcheck', ['-s', 'bash', '-S', 'error', '-'], {
            input: script,
            stdio: 'pipe',
        });
    }
}

const mockAppOfficial: AppData = {
    id: 'mock-official',
    name: 'Mock Official App',
    description: 'A mock app from official repos',
    category: 'System',
    icon: { type: 'iconify', set: 'mdi', name: 'test' },
    targets: { arch: 'mock-pkg', ubuntu: 'mock-pkg', fedora: 'mock-pkg', flatpak: 'org.mock.App' },
};

const mockAppAur: AppData = {
    id: 'mock-aur',
    name: 'Mock AUR App',
    description: 'A mock app from AUR',
    category: 'System',
    icon: { type: 'iconify', set: 'mdi', name: 'test' },
    targets: { arch: 'mock-aur-bin' },
};

const mockAppRpmFusion: AppData = {
    id: 'mock-steam',
    name: 'Steam',
    description: 'Gaming platform',
    category: 'Gaming',
    icon: { type: 'iconify', set: 'mdi', name: 'steam' },
    targets: { fedora: 'steam' },
};

const mockAppFfmpeg: AppData = {
    id: 'mock-ffmpeg',
    name: 'FFmpeg',
    description: 'Media converter',
    category: 'Media',
    icon: { type: 'iconify', set: 'mdi', name: 'video' },
    targets: { fedora: 'ffmpeg' },
};

describe('Script Generators & Command Engine', () => {
    describe('Arch Linux Generator', () => {
        const officialPkg: PackageInfo = { app: mockAppOfficial, pkg: 'mock-pkg' };
        const aurPkg: PackageInfo = { app: mockAppAur, pkg: 'mock-aur-bin' };

        it('generates valid bash for official packages using pacman -Syu without AUR helpers', () => {
            const script = generateArchScript([officialPkg]);
            assertValidBashSyntax(script);
            expect(script).toContain('sudo pacman -Syu --noconfirm');
            expect(script).not.toContain('pacman -Sy ');
            expect(script).toContain('install_pkg "Mock Official App" "mock-pkg" "sudo pacman"');
            expect(script).not.toContain('yay');
            expect(script).not.toContain('paru');
        });

        it('auto-detects installed AUR helpers and bootstraps -bin package if missing', () => {
            const scriptWithYay = generateArchScript([officialPkg, aurPkg], 'yay');
            assertValidBashSyntax(scriptWithYay);
            expect(scriptWithYay).toContain('AUR_HELPER="yay"');
            expect(scriptWithYay).toContain('for candidate in paru yay; do');
            expect(scriptWithYay).toContain('https://aur.archlinux.org/${AUR_HELPER}-bin.git');
            expect(scriptWithYay).toContain('install_pkg "Mock AUR App" "mock-aur-bin" "$AUR_HELPER"');

            const scriptWithParu = generateArchScript([officialPkg, aurPkg], 'paru');
            assertValidBashSyntax(scriptWithParu);
            expect(scriptWithParu).toContain('AUR_HELPER="paru"');
            expect(scriptWithParu).toContain('https://aur.archlinux.org/${AUR_HELPER}-bin.git');
            expect(scriptWithParu).toContain('install_pkg "Mock AUR App" "mock-aur-bin" "$AUR_HELPER"');
        });
    });

    describe('Ubuntu & Debian Generators', () => {
        const pkg: PackageInfo = { app: mockAppOfficial, pkg: 'mock-pkg' };

        it('enables universe/multiverse idempotently on Ubuntu and uses native apt lock timeout', () => {
            const script = generateUbuntuScript([pkg]);
            assertValidBashSyntax(script);
            expect(script).toContain('add-apt-repository -y universe');
            expect(script).toContain('add-apt-repository -y multiverse');
            expect(script).toContain('DPkg::Lock::Timeout=60');
        });

        it('generates valid Debian script', () => {
            const script = generateDebianScript([pkg]);
            assertValidBashSyntax(script);
            expect(script).toContain('install_pkg "Mock Official App" "mock-pkg"');
        });
    });

    describe('Fedora & RPM Fusion Generator', () => {
        const officialPkg: PackageInfo = { app: mockAppOfficial, pkg: 'mock-pkg' };
        const rpmFusionPkg: PackageInfo = { app: mockAppRpmFusion, pkg: 'steam' };
        const ffmpegPkg: PackageInfo = { app: mockAppFfmpeg, pkg: 'ffmpeg' };

        it('detects RPM Fusion packages accurately', () => {
            expect(isRpmFusionPackage('steam')).toBe(true);
            expect(isRpmFusionPackage('discord')).toBe(true);
            expect(isRpmFusionPackage('firefox')).toBe(false);
        });

        it('omits RPM Fusion setup when only official Fedora packages are selected', () => {
            const script = generateFedoraScript([officialPkg]);
            assertValidBashSyntax(script);
            expect(script).not.toContain('rpmfusion-free-release');
        });

        it('enables RPM Fusion and passes --allowerasing for ffmpeg when required', () => {
            const script = generateFedoraScript([rpmFusionPkg, ffmpegPkg]);
            assertValidBashSyntax(script);
            expect(script).toContain('rpmfusion-free-release');
            expect(script).toContain('rpmfusion-nonfree-release');
            expect(script).toContain('--allowerasing');
        });
    });

    describe('openSUSE, Flatpak, Snap & Homebrew Generators', () => {
        const pkg: PackageInfo = { app: mockAppOfficial, pkg: 'mock-pkg' };

        it('generates valid bash across openSUSE, Flatpak, Snap, and Homebrew', () => {
            assertValidBashSyntax(generateOpenSUSEScript([pkg]));

            const flatpakScript = generateFlatpakScript([{ app: mockAppOfficial, pkg: 'org.mock.App' }]);
            assertValidBashSyntax(flatpakScript);
            expect(flatpakScript).toContain('flatpak install flathub -y --noninteractive "$appid"');
            expect(flatpakScript).toContain('flatpak remotes --columns=name 2>/dev/null | grep -Fxq flathub');
            expect(flatpakScript).toContain('with_retry sudo flatpak remote-add --if-not-exists flathub');

            assertValidBashSyntax(generateSnapScript([{ app: mockAppOfficial, pkg: 'code --classic' }]));

            const brewScript = generateHomebrewScript([pkg]);
            assertValidBashSyntax(brewScript);
            for (const prefix of ['/opt/homebrew', '/usr/local', '/home/linuxbrew/.linuxbrew']) {
                expect(brewScript).toContain(`${prefix}/bin/brew`);
            }
            expect(brewScript.indexOf('shellenv')).toBeLessThan(brewScript.indexOf('command -v brew'));
        });
    });

    describe('Full Integration: Universal Packages & Commandline Engine', () => {
        const bashDistros: DistroId[] = ['ubuntu', 'debian', 'arch', 'fedora', 'opensuse', 'flatpak', 'snap', 'homebrew'];

        it('produces valid bash -n scripts when combining native and universal (npm + script) apps', () => {
            const mixedSelection = new Set(['firefox', 'codex', 'claude-code']);
            for (const distroId of bashDistros) {
                const script = generateInstallScript({ distroId, selectedAppIds: mixedSelection });
                assertValidBashSyntax(script);
                expect(script).toContain('print_summary');
                expect(script).toContain('$HOME/.local/bin');
            }
        });

        it('does not leak universal script or npm fallbacks into Flatpak or Snap', () => {
            const universalOnly = new Set(['claude-code', 'codex', 'ollama']);
            for (const distroId of ['flatpak', 'snap'] as const) {
                const script = generateInstallScript({ distroId, selectedAppIds: universalOnly });
                expect(script).toContain('No packages selected');
                expect(script).not.toContain('curl -fsSL');
                expect(script).not.toContain('npm install -g');

                const cmd = generateCommandline({ distroId, selectedAppIds: universalOnly });
                expect(cmd).toBe('# No packages selected');
            }
        });

        it('caches sudo only for standalone script installers that need root and discovers user npm paths', () => {
            const ollamaOnly = generateInstallScript({
                distroId: 'ubuntu',
                selectedAppIds: new Set(['ollama']),
            });
            assertValidBashSyntax(ollamaOnly);
            expect(ollamaOnly).toContain('sudo -v || exit 1');
            expect(ollamaOnly).toContain('https://ollama.com/install.sh');

            const claudeOnly = generateInstallScript({
                distroId: 'ubuntu',
                selectedAppIds: new Set(['claude-code']),
            });
            assertValidBashSyntax(claudeOnly);
            expect(claudeOnly).not.toContain('sudo -v');
            expect(claudeOnly).toContain('$HOME/.local/bin');

            const codexOnly = generateInstallScript({
                distroId: 'ubuntu',
                selectedAppIds: new Set(['codex']),
            });
            assertValidBashSyntax(codexOnly);
            expect(codexOnly).not.toContain('sudo -v');
            expect(codexOnly).toContain('$HOME/.nvm/versions/node');
            expect(codexOnly).toContain('$HOME/.volta/bin');
            expect(codexOnly).toContain('npm install -g "@openai/codex"');
        });

        it('produces multi-line NixOS snippets without literal backslash-n sequences', () => {
            const cmd = generateCommandline({
                distroId: 'nix',
                selectedAppIds: new Set(['firefox', 'codex']),
            });
            expect(cmd).toContain('environment.systemPackages = with pkgs; [\n  codex\n  firefox\n];');
            expect(cmd).not.toContain('\\n');
        });

        it('prepends RPM Fusion setup on Fedora one-liner unless hasRpmFusionInstalled is true', () => {
            const withSetup = generateCommandline({
                distroId: 'fedora',
                selectedAppIds: new Set(['steam', 'ffmpeg']),
                hasRpmFusionInstalled: false,
            });
            expect(withSetup).toContain(RPMFUSION_SETUP_CMD);
            expect(withSetup).toContain('sudo dnf install -y --allowerasing');

            const withoutSetup = generateCommandline({
                distroId: 'fedora',
                selectedAppIds: new Set(['steam']),
                hasRpmFusionInstalled: true,
            });
            expect(withoutSetup).toBe('sudo dnf install -y steam');
        });

        it('uses pacman -Syu for official-only Arch selections and -bin bootstrap for AUR apps', () => {
            const officialCmd = generateCommandline({
                distroId: 'arch',
                selectedAppIds: new Set(['firefox']),
            });
            expect(officialCmd).toBe('sudo pacman -Syu --needed --noconfirm firefox');
            assertValidBashSyntax(officialCmd);

            const aurInstalledCmd = generateCommandline({
                distroId: 'arch',
                selectedAppIds: new Set(['firefox', 'brave']),
                helper: 'paru',
                hasAurHelperInstalled: true,
            });
            expect(aurInstalledCmd).toBe('paru -Syu --needed --noconfirm firefox brave-bin');
            assertValidBashSyntax(aurInstalledCmd);

            const aurBootstrapCmd = generateCommandline({
                distroId: 'arch',
                selectedAppIds: new Set(['firefox', 'brave']),
                helper: 'paru',
                hasAurHelperInstalled: false,
            });
            expect(aurBootstrapCmd).toContain('sudo pacman -Syu --needed --noconfirm git base-devel');
            expect(aurBootstrapCmd).toContain('https://aur.archlinux.org/paru-bin.git');
            expect(aurBootstrapCmd).toContain('mktemp -d');
            expect(aurBootstrapCmd).not.toContain('/tmp/paru');
            assertValidBashSyntax(aurBootstrapCmd);
        });

        it('generates valid bash -n scripts and one-liners for cross-distro Flatpak fallback', () => {
            const linuxDistros: DistroId[] = ['ubuntu', 'debian', 'arch', 'fedora', 'opensuse'];

            for (const distroId of linuxDistros) {
                // Discord is missing natively on ubuntu/debian; Brave is missing on ubuntu/debian/fedora/opensuse;
                // Parabolic is missing natively on ALL 5 Linux distros and has a Flathub target.
                const mixed = new Set(['firefox', 'parabolic']);
                const mixedScript = generateInstallScript({
                    distroId,
                    selectedAppIds: mixed,
                    useFlatpakFallback: true,
                });
                assertValidBashSyntax(mixedScript);
                expect(mixedScript).toContain('install_flatpak_fallback');
                expect(mixedScript).toContain('with_retry sudo flatpak remote-add --if-not-exists flathub');
                expect(mixedScript).toContain('org.nickvision.tubeconverter');

                const mixedCmd = generateCommandline({
                    distroId,
                    selectedAppIds: mixed,
                    useFlatpakFallback: true,
                });
                expect(mixedCmd).toContain('flatpak remote-add --if-not-exists flathub');
                expect(mixedCmd).toContain('flatpak install flathub -y org.nickvision.tubeconverter');

                // Fallback-only selection (no native packages)
                const fallbackOnly = new Set(['parabolic']);
                const fallbackOnlyScript = generateInstallScript({
                    distroId,
                    selectedAppIds: fallbackOnly,
                    useFlatpakFallback: true,
                });
                assertValidBashSyntax(fallbackOnlyScript);
                expect(fallbackOnlyScript).toContain('sudo -v');
                expect(fallbackOnlyScript).toContain('org.nickvision.tubeconverter');
            }

            // Selecting flatpaksupport natively avoids duplicate command -v flatpak bootstrap in one-liner
            const withFlatpakApp = generateCommandline({
                distroId: 'ubuntu',
                selectedAppIds: new Set(['flatpaksupport', 'discord']),
                useFlatpakFallback: true,
            });
            expect(withFlatpakApp).toContain('sudo apt install -y flatpak');
            expect(withFlatpakApp).not.toContain('command -v flatpak');
            expect(withFlatpakApp).toContain('flatpak install flathub -y com.discordapp.Discord');
        });
    });
});
