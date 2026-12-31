import { execFileSync } from 'node:child_process';
import { describe, it, expect } from 'vitest';
import { generateArchScript } from '@/lib/scripts/arch';
import { generateUbuntuScript } from '@/lib/scripts/ubuntu';
import { generateDebianScript } from '@/lib/scripts/debian';
import { generateFedoraScript } from '@/lib/scripts/fedora';
import { generateOpenSUSEScript } from '@/lib/scripts/opensuse';
import { generateVoidScript } from '@/lib/scripts/void';
import { generateChimeraScript } from '@/lib/scripts/chimera';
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

        it('auto-detects installed AUR helpers, registers temp dir in CLEANUP_PATHS, and bootstraps -bin package', () => {
            const scriptWithYay = generateArchScript([officialPkg, aurPkg], 'yay');
            assertValidBashSyntax(scriptWithYay);
            expect(scriptWithYay).toContain('AUR_HELPER="yay"');
            expect(scriptWithYay).toContain('for candidate in paru yay; do');
            expect(scriptWithYay).toContain('https://aur.archlinux.org/${AUR_HELPER}-bin.git');
            expect(scriptWithYay).toContain('CLEANUP_PATHS+=("$tmp")');
            expect(scriptWithYay).not.toContain("trap 'rm -rf");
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

        it('passes DEBIAN_FRONTEND through sudo, detaches stdin, preserves conffiles, and enables universe/multiverse on Ubuntu', () => {
            const script = generateUbuntuScript([pkg]);
            assertValidBashSyntax(script);
            expect(script).toContain('sudo env DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=a apt-get -o DPkg::Lock::Timeout=60 -o Dpkg::Options::="--force-confdef" -o Dpkg::Options::="--force-confold" "$@" </dev/null');
            expect(script).toContain('sudo env DEBIAN_FRONTEND=noninteractive dpkg --configure -a --force-confdef --force-confold </dev/null');
            expect(script).toContain('dpkg-query -W -f=');
            expect(script).toContain('add-apt-repository -y universe');
            expect(script).toContain('add-apt-repository -y multiverse');
        });

        it('passes DEBIAN_FRONTEND through sudo, preserves conffiles, and detaches stdin on Debian', () => {
            const script = generateDebianScript([pkg]);
            assertValidBashSyntax(script);
            expect(script).toContain('sudo env DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=a apt-get -o DPkg::Lock::Timeout=60 -o Dpkg::Options::="--force-confdef" -o Dpkg::Options::="--force-confold" "$@" </dev/null');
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
        const caskPkg: PackageInfo = { app: mockAppOfficial, pkg: '--cask virtualbox' };

        it('generates hardened bash across openSUSE, Flatpak, Snap, and Homebrew', () => {
            const suseScript = generateOpenSUSEScript([pkg]);
            assertValidBashSyntax(suseScript);
            expect(suseScript).toContain('zypper_install()');
            expect(suseScript).toContain('0|102|103) return 0 ;;');
            expect(suseScript).toContain('106) is_installed "$pkg" ;;');
            expect(suseScript).toContain('if [[ "$file" == *.pid ]]; then');

            const flatpakScript = generateFlatpakScript([{ app: mockAppOfficial, pkg: 'org.mock.App' }]);
            assertValidBashSyntax(flatpakScript);
            expect(flatpakScript).toContain('flatpak info "$1" &>/dev/null');
            expect(flatpakScript).toContain('flatpak install --user -y --noninteractive flathub "$appid"');
            expect(flatpakScript).toContain('flatpak remotes --user --columns=name 2>/dev/null | grep -Fx flathub >/dev/null');
            expect(flatpakScript).toContain('with_retry flatpak remote-add --user --if-not-exists flathub');
            expect(flatpakScript).not.toContain('sudo flatpak');

            const snapScript = generateSnapScript([{ app: mockAppOfficial, pkg: 'code --classic' }]);
            assertValidBashSyntax(snapScript);
            expect(snapScript).toContain('snap list "$snap_name" &>/dev/null');
            expect(snapScript).toContain('sudo snap wait system seed.loaded');
            expect(snapScript).toContain('sudo ln -sfn /var/lib/snapd/snap /snap');

            const strictSnapScript = generateSnapScript([{ app: mockAppOfficial, pkg: 'firefox' }]);
            assertValidBashSyntax(strictSnapScript);
            expect(strictSnapScript).not.toContain('sudo ln -sfn /var/lib/snapd/snap /snap');

            const brewFormulaScript = generateHomebrewScript([pkg]);
            assertValidBashSyntax(brewFormulaScript);
            for (const prefix of ['/opt/homebrew', '/usr/local', '/home/linuxbrew/.linuxbrew']) {
                expect(brewFormulaScript).toContain(`${prefix}/bin/brew`);
            }
            expect(brewFormulaScript).toContain('shellenv bash');
            expect(brewFormulaScript).toContain('brew list --formula "$pkg" &>/dev/null');
            expect(brewFormulaScript.indexOf('shellenv')).toBeLessThan(brewFormulaScript.indexOf('command -v brew'));
            expect(brewFormulaScript).not.toContain('    start_sudo_keepalive');

            const brewCaskScript = generateHomebrewScript([caskPkg]);
            assertValidBashSyntax(brewCaskScript);
            expect(brewCaskScript).toContain('    start_sudo_keepalive');

            const voidScript = generateVoidScript([pkg]);
            assertValidBashSyntax(voidScript);
            expect(voidScript).toContain('xbps-query "$1" &>/dev/null');
            expect(voidScript).toContain('sudo xbps-install -Sy -u xbps');
            expect(voidScript).toContain('sudo xbps-install -Syu');
            expect(voidScript).toContain('sudo xbps-install -y "$pkg"');

            const chimeraScript = generateChimeraScript([pkg]);
            assertValidBashSyntax(chimeraScript);
            expect(chimeraScript).toContain('apk info -e "$1" &>/dev/null');
            expect(chimeraScript).toContain('ELEVATE="doas"');
            expect(chimeraScript).toContain('"$ELEVATE" apk add "$pkg"');

            const chimeraMainCmd = generateCommandline({ distroId: 'chimera', selectedAppIds: new Set(['firefox']) });
            expect(chimeraMainCmd).toBe('doas apk add firefox');
            const chimeraUserCmd = generateCommandline({ distroId: 'chimera', selectedAppIds: new Set(['neovim']) });
            expect(chimeraUserCmd).toBe('doas apk add chimera-repo-user && doas apk update && doas apk add neovim');
            const chimeraUserScript = generateInstallScript({ distroId: 'chimera', selectedAppIds: new Set(['neovim']) });
            assertValidBashSyntax(chimeraUserScript);
            expect(chimeraUserScript).toContain('apk add chimera-repo-user');
        }, 15_000);
    });

    describe('Full Integration: Shared Safety, Universal Packages & Commandline Engine', () => {
        const bashDistros: DistroId[] = ['ubuntu', 'debian', 'arch', 'fedora', 'opensuse', 'void', 'chimera', 'flatpak', 'snap', 'homebrew'];

        it('enforces umask 022, atomic mktemp log, FD-3 keepalive hygiene, and ERR/EXIT/INT traps across all Bash distros', () => {
            const mixedSelection = new Set(['firefox', 'codex', 'claude-code']);
            for (const distroId of bashDistros) {
                const script = generateInstallScript({ distroId, selectedAppIds: mixedSelection });
                assertValidBashSyntax(script);
                expect(script).toContain('umask 022');
                expect(script).not.toContain('umask 077');
                expect(script).toContain('LOG=$(mktemp "/tmp/tuxmate-');
                expect(script).toContain('3>&- &');
                expect(script).toContain('trap cleanup EXIT');
                expect(script).toContain('trap on_interrupt INT TERM');
                expect(script).toContain("trap 'on_error $LINENO' ERR");
                expect(script).toContain('$HOME/.local/bin');
            }
        }, 15_000);

        it('injects Flatpak fallback and universal blocks AFTER native installs and BEFORE the final print_summary call', () => {
            const archMixed = generateInstallScript({
                distroId: 'arch',
                selectedAppIds: new Set(['firefox', 'parabolic']),
                useFlatpakFallback: true,
            });
            assertValidBashSyntax(archMixed);
            const fnDefIdx = archMixed.indexOf('print_summary() {');
            const sudoIdx = archMixed.indexOf('start_sudo_keepalive\n');
            const syuIdx = archMixed.indexOf('sudo pacman -Syu --noconfirm');
            const nativeInstallIdx = archMixed.indexOf('install_pkg "Firefox"');
            const fallbackInstallIdx = archMixed.indexOf('install_flatpak_fallback "Parabolic"');
            const finalSummaryIdx = archMixed.indexOf('\nprint_summary\n');

            expect(fnDefIdx).toBeGreaterThan(0);
            expect(sudoIdx).toBeGreaterThan(fnDefIdx);
            expect(syuIdx).toBeGreaterThan(sudoIdx);
            expect(nativeInstallIdx).toBeGreaterThan(syuIdx);
            expect(fallbackInstallIdx).toBeGreaterThan(nativeInstallIdx);
            expect(finalSummaryIdx).toBeGreaterThan(fallbackInstallIdx);

            // Native npm must install before universal npm packages like codex
            const ubuntuNpmMixed = generateInstallScript({
                distroId: 'ubuntu',
                selectedAppIds: new Set(['firefox', 'codex', 'ollama']),
            });
            assertValidBashSyntax(ubuntuNpmMixed);
            expect(ubuntuNpmMixed.indexOf('install_pkg "Firefox"')).toBeLessThan(
                ubuntuNpmMixed.indexOf('npm_global_install "@openai/codex"')
            );
            expect(ubuntuNpmMixed.indexOf('https://ollama.com/install.sh')).toBeLessThan(
                ubuntuNpmMixed.indexOf('\nprint_summary\n')
            );
            // Replacer callback must never corrupt $$ inside kill -0 "$$"
            expect(ubuntuNpmMixed).toContain('kill -0 "$$"');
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

        it('caches sudo only for standalone script installers needing root and handles unwritable npm global prefix', () => {
            const ollamaOnly = generateInstallScript({
                distroId: 'ubuntu',
                selectedAppIds: new Set(['ollama']),
            });
            assertValidBashSyntax(ollamaOnly);
            expect(ollamaOnly).toContain('    start_sudo_keepalive');
            expect(ollamaOnly).toContain('https://ollama.com/install.sh');

            const claudeOnly = generateInstallScript({
                distroId: 'ubuntu',
                selectedAppIds: new Set(['claude-code']),
            });
            assertValidBashSyntax(claudeOnly);
            expect(claudeOnly).not.toContain('    start_sudo_keepalive');
            expect(claudeOnly).toContain('$HOME/.local/bin');

            const codexOnly = generateInstallScript({
                distroId: 'ubuntu',
                selectedAppIds: new Set(['codex']),
            });
            assertValidBashSyntax(codexOnly);
            expect(codexOnly).not.toContain('    start_sudo_keepalive');
            expect(codexOnly).toContain('$HOME/.nvm/versions/node');
            expect(codexOnly).toContain('$HOME/.volta/bin');
            expect(codexOnly).toContain('--prefix "$HOME/.local"');
            expect(codexOnly).toContain('npm_global_install "@openai/codex"');

            const codexCmd = generateCommandline({
                distroId: 'ubuntu',
                selectedAppIds: new Set(['codex']),
            });
            expect(codexCmd).toContain('--prefix "$HOME/.local" @openai/codex');
            assertValidBashSyntax(codexCmd);
        });

        it('produces multi-line NixOS snippets with allowUnfree warnings when unfree apps are selected', () => {
            const freeCmd = generateCommandline({
                distroId: 'nix',
                selectedAppIds: new Set(['firefox', 'codex']),
            });
            expect(freeCmd).toContain('environment.systemPackages = with pkgs; [\n  codex\n  firefox\n];');
            expect(freeCmd).not.toContain('allowUnfree');
            expect(freeCmd).not.toContain('\\n');

            const unfreeCmd = generateCommandline({
                distroId: 'nix',
                selectedAppIds: new Set(['firefox', 'steam', 'spotify']),
            });
            expect(unfreeCmd).toContain('# Unfree: spotify, steam');
            expect(unfreeCmd).toContain('# Requires: nixpkgs.config.allowUnfree = true;');
            expect(unfreeCmd).toContain('programs.steam.enable = true;');
            expect(unfreeCmd).toContain('environment.systemPackages = with pkgs; [\n  firefox\n  spotify\n];');
        });

        it('includes apt update on Ubuntu/Debian and --auto-agree-with-licenses on openSUSE one-liners', () => {
            expect(generateCommandline({ distroId: 'ubuntu', selectedAppIds: new Set(['firefox']) }))
                .toBe('sudo apt update && sudo apt install -y firefox');
            expect(generateCommandline({ distroId: 'debian', selectedAppIds: new Set(['firefox']) }))
                .toBe('sudo apt update && sudo apt install -y firefox-esr');
            expect(generateCommandline({ distroId: 'opensuse', selectedAppIds: new Set(['steam']) }))
                .toBe('sudo zypper install -y --auto-agree-with-licenses steam');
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
            expect(aurInstalledCmd).toBe('paru -Syu --needed --noconfirm --skipreview firefox brave-bin');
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
            const linuxDistros: DistroId[] = ['ubuntu', 'debian', 'arch', 'fedora', 'opensuse', 'void', 'chimera'];

            for (const distroId of linuxDistros) {
                const mixed = new Set(['firefox', 'parabolic']);
                const mixedScript = generateInstallScript({
                    distroId,
                    selectedAppIds: mixed,
                    useFlatpakFallback: true,
                });
                assertValidBashSyntax(mixedScript);
                expect(mixedScript).toContain('install_flatpak_fallback');
                expect(mixedScript).toContain('with_retry flatpak remote-add --user --if-not-exists flathub');
                expect(mixedScript).toContain('flatpak install --user -y --noninteractive flathub "$appid"');
                expect(mixedScript).toContain('org.nickvision.tubeconverter');

                const mixedCmd = generateCommandline({
                    distroId,
                    selectedAppIds: mixed,
                    useFlatpakFallback: true,
                });
                expect(mixedCmd).toContain('flatpak remote-add --user --if-not-exists flathub');
                expect(mixedCmd).toContain('flatpak install --user -y flathub org.nickvision.tubeconverter');

                // Fallback-only selection (no native packages)
                const fallbackOnly = new Set(['parabolic']);
                const fallbackOnlyScript = generateInstallScript({
                    distroId,
                    selectedAppIds: fallbackOnly,
                    useFlatpakFallback: true,
                });
                assertValidBashSyntax(fallbackOnlyScript);
                expect(fallbackOnlyScript).toContain('start_sudo_keepalive');
                expect(fallbackOnlyScript).toContain('org.nickvision.tubeconverter');
                if (distroId === 'arch') {
                    expect(fallbackOnlyScript).toContain('wait_for_lock /var/lib/pacman/db.lck');
                    expect(fallbackOnlyScript).toContain('sudo pacman -Syu --needed --noconfirm flatpak');
                }
            }

            // Arch fallback-only one-liner uses pacman -Syu
            const archFallbackOnlyCmd = generateCommandline({
                distroId: 'arch',
                selectedAppIds: new Set(['parabolic']),
                useFlatpakFallback: true,
            });
            expect(archFallbackOnlyCmd).toContain('sudo pacman -Syu --needed --noconfirm flatpak');

            // Selecting flatpaksupport natively avoids duplicate command -v flatpak bootstrap in one-liner
            const withFlatpakApp = generateCommandline({
                distroId: 'ubuntu',
                selectedAppIds: new Set(['flatpaksupport', 'discord']),
                useFlatpakFallback: true,
            });
            expect(withFlatpakApp).toContain('sudo apt update && sudo apt install -y flatpak');
            expect(withFlatpakApp).not.toContain('command -v flatpak');
            expect(withFlatpakApp).toContain('flatpak install --user -y flathub com.discordapp.Discord');
        }, 15_000);

        it('emits NixOS module options for daemon/driver packages and omits them from systemPackages', () => {
            const mixedCmd = generateCommandline({
                distroId: 'nix',
                selectedAppIds: new Set(['steam', 'docker', 'virtmanager', 'wireshark', 'firefox']),
            });
            expect(mixedCmd).toContain('# Unfree: steam');
            expect(mixedCmd).toContain('# Requires: nixpkgs.config.allowUnfree = true;');
            expect(mixedCmd).toContain('programs.steam.enable = true;');
            expect(mixedCmd).toContain('programs.virt-manager.enable = true;');
            expect(mixedCmd).toContain('virtualisation.libvirtd.enable = true;');
            expect(mixedCmd).toContain('virtualisation.docker.enable = true;');
            expect(mixedCmd).toContain('programs.wireshark.enable = true;');
            expect(mixedCmd).toContain('programs.wireshark.package = pkgs.wireshark;');
            expect(mixedCmd).toContain('environment.systemPackages = with pkgs; [\n  firefox\n];');

            // Module-only selection should not emit an empty systemPackages block
            const modulesOnlyCfg = generateInstallScript({
                distroId: 'nix',
                selectedAppIds: new Set(['docker', 'tailscale']),
            });
            expect(modulesOnlyCfg).toContain('# https://tuxmate.com');
            expect(modulesOnlyCfg).toContain('services.tailscale.enable = true;');
            expect(modulesOnlyCfg).toContain('virtualisation.docker.enable = true;');
            expect(modulesOnlyCfg).not.toContain('environment.systemPackages');
        });

        it('prints optional post-install setup hints after print_summary on Linux OS distros only', () => {
            const ubuntuScript = generateInstallScript({
                distroId: 'ubuntu',
                selectedAppIds: new Set(['docker', 'virtmanager', 'ollama']),
            });
            assertValidBashSyntax(ubuntuScript);
            const summaryIdx = ubuntuScript.lastIndexOf('\nprint_summary');
            const hintIdx = ubuntuScript.indexOf('Optional post-install setup:');
            expect(hintIdx).toBeGreaterThan(summaryIdx);
            expect(ubuntuScript).toContain('sudo systemctl enable --now docker');
            expect(ubuntuScript).toContain('sudo systemctl enable --now libvirtd');
            // Ollama on Ubuntu uses its official install script which already configures systemd
            expect(ubuntuScript).not.toContain('sudo systemctl enable --now ollama');

            const archOllamaScript = generateInstallScript({
                distroId: 'arch',
                selectedAppIds: new Set(['ollama', 'tailscale']),
            });
            assertValidBashSyntax(archOllamaScript);
            expect(archOllamaScript).toContain('sudo systemctl enable --now ollama');
            expect(archOllamaScript).toContain('sudo systemctl enable --now tailscaled');

            // Homebrew should not get Linux systemd hints
            const brewScript = generateInstallScript({
                distroId: 'homebrew',
                selectedAppIds: new Set(['docker', 'tailscale']),
            });
            assertValidBashSyntax(brewScript);
            expect(brewScript).not.toContain('Optional post-install setup:');
            expect(brewScript).not.toContain('systemctl');
        });

        it('preserves UTF-8 locale, non-interactive AUR flags, Void full upgrade, Chimera doas persist, and classic Snap link', () => {
            const archAurScript = generateInstallScript({
                distroId: 'arch',
                selectedAppIds: new Set(['brave']),
                helper: 'paru',
            });
            assertValidBashSyntax(archAurScript);
            expect(archAurScript).toContain('unset LC_ALL');
            expect(archAurScript).toContain('export LC_MESSAGES=C');
            expect(archAurScript).not.toContain('export LC_ALL=C');
            expect(archAurScript).toContain('paru -S --needed --noconfirm --skipreview "$pkg" </dev/null');
            expect(archAurScript).toContain('yay -S --needed --noconfirm --answerdiff=None --answerclean=None --answeredit=None "$pkg" </dev/null');
            expect(archAurScript).toContain('sudo -n pkill -TERM -P "$ACTIVE_BG_PID"');
            expect(archAurScript).toContain('[ -d "/proc/$lock_pid" ]');

            const voidOneLiner = generateCommandline({ distroId: 'void', selectedAppIds: new Set(['firefox']) });
            expect(voidOneLiner).toBe('sudo xbps-install -Sy -u xbps && sudo xbps-install -Syu && sudo xbps-install -y firefox');
            assertValidBashSyntax(voidOneLiner);

            const voidFallbackScript = generateInstallScript({
                distroId: 'void',
                selectedAppIds: new Set(['parabolic']),
                useFlatpakFallback: true,
            });
            assertValidBashSyntax(voidFallbackScript);
            expect(voidFallbackScript).toContain('xbps-install -Sy -u xbps');
            expect(voidFallbackScript).toContain('xbps-install -Syu');

            const suseFallbackScript = generateInstallScript({
                distroId: 'opensuse',
                selectedAppIds: new Set(['parabolic']),
                useFlatpakFallback: true,
            });
            assertValidBashSyntax(suseFallbackScript);
            expect(suseFallbackScript).toContain('opensuse_install_flatpak()');
            expect(suseFallbackScript).toContain('0|102|103) return 0 ;;');

            const ollamaWithFallback = generateInstallScript({
                distroId: 'ubuntu',
                selectedAppIds: new Set(['parabolic', 'ollama']),
                useFlatpakFallback: true,
            });
            assertValidBashSyntax(ollamaWithFallback);
            const fallbackEnd = ollamaWithFallback.indexOf('https://ollama.com/install.sh');
            const universalSudo = ollamaWithFallback.lastIndexOf('start_sudo_keepalive', fallbackEnd);
            expect(universalSudo).toBeGreaterThan(ollamaWithFallback.indexOf('install_flatpak_fallback "Parabolic"'));

            const codexCmd = generateCommandline({ distroId: 'ubuntu', selectedAppIds: new Set(['codex']) });
            expect(codexCmd).toContain('if [ -w "$(npm prefix -g 2>/dev/null)" ]; then npm install -g @openai/codex; else npm install -g --prefix "$HOME/.local" @openai/codex; fi');
            assertValidBashSyntax(codexCmd);

            const classicSnapCmd = generateCommandline({ distroId: 'snap', selectedAppIds: new Set(['vscode']) });
            expect(classicSnapCmd).toContain('sudo ln -sfn /var/lib/snapd/snap /snap');
            expect(classicSnapCmd).toContain('sudo snap install code --classic');
            assertValidBashSyntax(classicSnapCmd);

            const chimeraScript = generateInstallScript({ distroId: 'chimera', selectedAppIds: new Set(['firefox']) });
            assertValidBashSyntax(chimeraScript);
            expect(chimeraScript).toContain('if doas -n true 2>/dev/null; then');
            expect(chimeraScript).toContain('DOAS_PERSIST=0');
            expect(chimeraScript).toContain('doas -n pkill -TERM -P "$ACTIVE_BG_PID"');
        });
    });
});
