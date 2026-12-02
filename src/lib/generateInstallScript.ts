import { distros, type DistroId } from './data';
import { isAurPackage } from './aur';
import { isRpmFusionPackage } from './rpmFusion';
import {
    getSelectedPackages,
    getUniversalPackages,
    generateUniversalScript,
    generateAsciiHeader,
    generateSharedUtils,
    generateUbuntuScript,
    generateDebianScript,
    generateArchScript,
    generateFedoraScript,
    generateOpenSUSEScript,
    generateNixConfig,
    generateFlatpakScript,
    generateSnapScript,
    generateHomebrewScript,
} from './scripts';

export const RPMFUSION_SETUP_CMD =
    'sudo dnf install -y https://mirrors.rpmfusion.org/free/fedora/rpmfusion-free-release-$(rpm -E %fedora).noarch.rpm https://mirrors.rpmfusion.org/nonfree/fedora/rpmfusion-nonfree-release-$(rpm -E %fedora).noarch.rpm';

export interface GenerateOptions {
    distroId: DistroId;
    selectedAppIds: Set<string>;
    helper?: 'yay' | 'paru';
    hasAurHelperInstalled?: boolean;
    hasRpmFusionInstalled?: boolean;
}

export function generateInstallScript(options: GenerateOptions): string {
    const { distroId, selectedAppIds, helper = 'yay' } = options;
    const distro = distros.find(d => d.id === distroId);

    if (!distro) return '#!/bin/bash\necho "Error: Unknown distribution"\nexit 1\n';

    const uScript = generateUniversalScript(selectedAppIds, distroId);
    const packages = getSelectedPackages(selectedAppIds, distroId);
    const universalCount =
        getUniversalPackages(selectedAppIds, 'npm', distroId).length +
        getUniversalPackages(selectedAppIds, 'script', distroId).length;
    const totalCount = packages.length + universalCount;

    if (packages.length === 0 && !uScript) {
        return '#!/bin/bash\necho "No packages selected"\nexit 0\n';
    }

    if (distroId === 'nix') {
        if (packages.length === 0) {
            return `# NixOS Note: Universal installers must be run in a shell outside configuration.nix:\n#\n${uScript.split('\n').map(l => `# ${l}`).join('\n')}\n`;
        }
        const nixCfg = generateNixConfig(packages);
        if (!uScript) return nixCfg;
        return `${nixCfg}\n\n/*\nUniversal packages (run manually outside configuration.nix):\n${uScript}*/\n`;
    }

    if (packages.length === 0) {
        return (
            generateAsciiHeader(distro.name, universalCount) +
            generateSharedUtils(distro.name.toLowerCase(), universalCount) +
            uScript +
            '\nprint_summary\n'
        );
    }

    const injectUniversal = (script: string) => {
        if (!uScript) return script;
        return script.replace('\nprint_summary', `\n${uScript}\nprint_summary`);
    };

    switch (distroId) {
        case 'ubuntu': return injectUniversal(generateUbuntuScript(packages, totalCount));
        case 'debian': return injectUniversal(generateDebianScript(packages, totalCount));
        case 'arch': return injectUniversal(generateArchScript(packages, helper, totalCount));
        case 'fedora': return injectUniversal(generateFedoraScript(packages, totalCount));
        case 'opensuse': return injectUniversal(generateOpenSUSEScript(packages, totalCount));
        case 'flatpak': return injectUniversal(generateFlatpakScript(packages, totalCount));
        case 'snap': return injectUniversal(generateSnapScript(packages, totalCount));
        case 'homebrew': return injectUniversal(generateHomebrewScript(packages, totalCount));
        default: return '#!/bin/bash\necho "Unsupported distribution"\nexit 1\n';
    }
}

export function generateCommandline(options: GenerateOptions): string {
    const {
        selectedAppIds,
        distroId,
        helper = 'yay',
        hasAurHelperInstalled = false,
        hasRpmFusionInstalled = false,
    } = options;

    if (selectedAppIds.size === 0) {
        return '# Select apps to generate install command';
    }

    const distro = distros.find(d => d.id === distroId);
    if (!distro) return '';

    const packages = getSelectedPackages(selectedAppIds, distroId);
    const npmPkgs = getUniversalPackages(selectedAppIds, 'npm', distroId);
    const scriptPkgs = getUniversalPackages(selectedAppIds, 'script', distroId);

    const extrasStr = npmPkgs.length > 0
        ? `npm install -g ${npmPkgs.map(p => p.pkg).join(' ')}`
        : '';

    const appendExtras = (cmd: string) => {
        if (!cmd || cmd.startsWith('#')) return extrasStr || cmd;
        return extrasStr ? `${cmd} && ${extrasStr}` : cmd;
    };

    const appendScripts = (cmd: string) => {
        if (scriptPkgs.length === 0) return cmd;
        const scriptsStr = scriptPkgs.map(p => p.pkg).join(' && ');
        if (!cmd || cmd.startsWith('#')) return scriptsStr;
        return `${cmd} && ${scriptsStr}`;
    };

    if (packages.length === 0 && !extrasStr && scriptPkgs.length === 0) {
        return '# No packages selected';
    }

    if (distroId === 'nix') {
        const sortedPkgs = packages.map(p => p.pkg.trim()).filter(Boolean).sort();
        let combined = sortedPkgs.length > 0
            ? `environment.systemPackages = with pkgs; [\n${sortedPkgs.map(p => `  ${p}`).join('\n')}\n];`
            : '';
        if (extrasStr) {
            combined += `${combined ? '\n' : ''}# Global npm packages:\n# ${extrasStr}`;
        }
        if (scriptPkgs.length > 0) {
            combined += `${combined ? '\n' : ''}# Custom install scripts:\n# ${scriptPkgs.map(p => p.pkg).join('\n# ')}`;
        }
        return combined;
    }

    let baseCmd = '';
    const pkgNames = packages.map(p => p.pkg);

    if (pkgNames.length > 0) {
        switch (distroId) {
            case 'arch': {
                const hasAur = pkgNames.some(p => isAurPackage(p));
                if (!hasAur) {
                    baseCmd = `sudo pacman -S --needed --noconfirm ${pkgNames.join(' ')}`;
                } else if (!hasAurHelperInstalled) {
                    const bootstrap = `sudo pacman -S --needed git base-devel && git clone https://aur.archlinux.org/${helper}.git /tmp/${helper} && cd /tmp/${helper} && makepkg -si --noconfirm && cd - && rm -rf /tmp/${helper}`;
                    baseCmd = `${bootstrap} && ${helper} -S --needed --noconfirm ${pkgNames.join(' ')}`;
                } else {
                    baseCmd = `${helper} -S --needed --noconfirm ${pkgNames.join(' ')}`;
                }
                break;
            }
            case 'fedora': {
                const hasRpmFusion = pkgNames.some(p => isRpmFusionPackage(p));
                const flags = pkgNames.includes('ffmpeg') ? '-y --allowerasing' : '-y';
                const installCmd = `sudo dnf install ${flags} ${pkgNames.join(' ')}`;
                baseCmd = hasRpmFusion && !hasRpmFusionInstalled
                    ? `${RPMFUSION_SETUP_CMD} && ${installCmd}`
                    : installCmd;
                break;
            }
            case 'snap': {
                baseCmd = pkgNames.length === 1
                    ? `${distro.installPrefix} ${pkgNames[0]}`
                    : pkgNames.map(p => `sudo snap install ${p}`).join(' && ');
                break;
            }
            case 'homebrew': {
                const formulae = pkgNames.filter(p => !p.startsWith('--cask '));
                const casks = pkgNames.filter(p => p.startsWith('--cask ')).map(p => p.replace('--cask ', ''));
                const parts: string[] = [];
                if (formulae.length > 0) parts.push(`brew install ${formulae.join(' ')}`);
                if (casks.length > 0) parts.push(`brew install --cask ${casks.join(' ')}`);
                baseCmd = parts.join(' && ');
                break;
            }
            default: {
                baseCmd = `${distro.installPrefix} ${pkgNames.join(' ')}`;
                break;
            }
        }
    }

    return appendScripts(appendExtras(baseCmd));
}
