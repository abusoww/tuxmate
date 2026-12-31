import { distros, FLATPAK_APP_ID, supportsFlatpakFallback, type DistroId } from './data';
import { isAurPackage } from './aur';
import { isRpmFusionPackage } from './rpmFusion';
import { isChimeraUserPackage } from './chimeraUser';
import { getPostInstallNotes, generatePostInstallNotesBlock } from './postInstallNotes';
import {
    FLATHUB_REPO_URL,
    getSelectedPackages,
    getUniversalPackages,
    getFlatpakFallbackPackages,
    getNativeFlatpakInstallCmd,
    generateUniversalScript,
    generateFlatpakFallbackScript,
    generateAsciiHeader,
    generateSharedUtils,
    generateUbuntuScript,
    generateDebianScript,
    generateArchScript,
    generateFedoraScript,
    generateOpenSUSEScript,
    generateVoidScript,
    generateChimeraScript,
    generateNixConfig,
    generateNixSnippet,
    type NixOutputMode,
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
    useFlatpakFallback?: boolean;
    nixMode?: NixOutputMode;
}

export function generateInstallScript(options: GenerateOptions): string {
    const {
        distroId,
        selectedAppIds,
        helper = 'yay',
        useFlatpakFallback = false,
        nixMode = 'nixos',
    } = options;
    const distro = distros.find(d => d.id === distroId);

    if (!distro) return '#!/usr/bin/env bash\necho "Error: Unknown distribution"\nexit 1\n';

    const effectiveFlatpakFallback =
        supportsFlatpakFallback(distroId) && (useFlatpakFallback || selectedAppIds.has(FLATPAK_APP_ID));

    const packages = getSelectedPackages(selectedAppIds, distroId);

    if (distroId === 'nix') {
        return generateNixConfig(packages, nixMode);
    }

    const flatpakFallbackPkgs = getFlatpakFallbackPackages(selectedAppIds, distroId, effectiveFlatpakFallback);
    const uScript = generateUniversalScript(
        selectedAppIds,
        distroId,
        packages.length === 0
    );
    const universalCount =
        getUniversalPackages(selectedAppIds, 'npm', distroId).length +
        getUniversalPackages(selectedAppIds, 'script', distroId).length;
    const totalCount = packages.length + flatpakFallbackPkgs.length + universalCount;

    if (totalCount === 0) {
        return '#!/usr/bin/env bash\necho "No packages selected"\nexit 0\n';
    }

    const fpScript = generateFlatpakFallbackScript(flatpakFallbackPkgs, distroId, packages.length === 0);
    const trailingBlocks = [fpScript, uScript].filter(Boolean).join('\n');
    const postInstallNotes = generatePostInstallNotesBlock(getPostInstallNotes(packages, distroId));

    if (packages.length === 0) {
        return (
            generateAsciiHeader(distro.name, totalCount) +
            generateSharedUtils(distro.name.toLowerCase(), totalCount) +
            trailingBlocks +
            '\nprint_summary\n' +
            (flatpakFallbackPkgs.length > 0
                ? 'echo >&3\ninfo "Restart session for new Flatpak apps to appear in menu."\n'
                : '')
        );
    }

    const injectExtras = (script: string) => {
        let result = script;
        if (trailingBlocks) {
            result = result.replace(/\nprint_summary(?=\n|$)/, () => `\n${trailingBlocks}\nprint_summary`);
        }
        if (flatpakFallbackPkgs.length > 0) {
            result += 'echo >&3\ninfo "Restart session for new Flatpak apps to appear in menu."\n';
        }
        if (postInstallNotes) {
            if (!result.endsWith('\n')) result += '\n';
            result += postInstallNotes;
        }
        return result;
    };

    switch (distroId) {
        case 'ubuntu': return injectExtras(generateUbuntuScript(packages, totalCount));
        case 'debian': return injectExtras(generateDebianScript(packages, totalCount));
        case 'arch': return injectExtras(generateArchScript(packages, helper, totalCount));
        case 'fedora': return injectExtras(generateFedoraScript(packages, totalCount));
        case 'opensuse': return injectExtras(generateOpenSUSEScript(packages, totalCount));
        case 'void': return injectExtras(generateVoidScript(packages, totalCount));
        case 'chimera': return injectExtras(generateChimeraScript(packages, totalCount));
        case 'flatpak': return injectExtras(generateFlatpakScript(packages, totalCount));
        case 'snap': return injectExtras(generateSnapScript(packages, totalCount));
        case 'homebrew': return injectExtras(generateHomebrewScript(packages, totalCount));
        default: return '#!/usr/bin/env bash\necho "Unsupported distribution"\nexit 1\n';
    }
}

export function generateCommandline(options: GenerateOptions): string {
    const {
        selectedAppIds,
        distroId,
        helper = 'yay',
        hasAurHelperInstalled = false,
        hasRpmFusionInstalled = false,
        useFlatpakFallback = false,
        nixMode = 'nixos',
    } = options;

    if (selectedAppIds.size === 0) {
        return '# Select apps to generate install command';
    }

    const distro = distros.find(d => d.id === distroId);
    if (!distro) return '';

    const effectiveFlatpakFallback =
        supportsFlatpakFallback(distroId) && (useFlatpakFallback || selectedAppIds.has(FLATPAK_APP_ID));

    const packages = getSelectedPackages(selectedAppIds, distroId);
    const flatpakFallbackPkgs = getFlatpakFallbackPackages(selectedAppIds, distroId, effectiveFlatpakFallback);
    const npmPkgs = getUniversalPackages(selectedAppIds, 'npm', distroId);
    const scriptPkgs = getUniversalPackages(selectedAppIds, 'script', distroId);

    const npmTargetStr = npmPkgs.map(p => p.pkg).join(' ');
    const extrasStr = npmPkgs.length > 0
        ? `(if [ -w "$(npm prefix -g 2>/dev/null)" ]; then npm install -g ${npmTargetStr}; else npm install -g --prefix "$HOME/.local" ${npmTargetStr}; fi)`
        : '';

    const appendPart = (base: string, part: string) => {
        if (!part) return base;
        if (!base || base.startsWith('#')) return part;
        return `${base} && ${part}`;
    };

    if (packages.length === 0 && flatpakFallbackPkgs.length === 0 && !extrasStr && scriptPkgs.length === 0) {
        return '# No packages selected';
    }

    if (distroId === 'nix') {
        return generateNixSnippet(packages, '  ', nixMode);
    }

    let baseCmd = '';
    const pkgNames = Array.from(new Set(packages.map(p => p.pkg)));

    if (pkgNames.length > 0) {
        switch (distroId) {
            case 'arch': {
                const hasAur = pkgNames.some(p => isAurPackage(p));
                const helperFlags = helper === 'paru' ? '--needed --noconfirm --skipreview' : '--needed --noconfirm';
                if (!hasAur) {
                    baseCmd = `sudo pacman -Syu --needed --noconfirm ${pkgNames.join(' ')}`;
                } else if (!hasAurHelperInstalled) {
                    const bootstrap = `sudo pacman -Syu --needed --noconfirm git base-devel && tmp=$(mktemp -d) && git clone https://aur.archlinux.org/${helper}-bin.git "$tmp/${helper}-bin" && (cd "$tmp/${helper}-bin" && makepkg -si --noconfirm) && rm -rf "$tmp"`;
                    baseCmd = `${bootstrap} && ${helper} -S ${helperFlags} ${pkgNames.join(' ')}`;
                } else {
                    baseCmd = `${helper} -Syu ${helperFlags} ${pkgNames.join(' ')}`;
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
            case 'chimera': {
                const needsUserRepo = pkgNames.some(p => isChimeraUserPackage(p));
                const installCmd = `doas apk add ${pkgNames.join(' ')}`;
                baseCmd = needsUserRepo
                    ? `doas apk add chimera-repo-user && doas apk update && ${installCmd}`
                    : installCmd;
                break;
            }
            case 'snap': {
                const needsClassicLink = pkgNames.some(p => /(?:^|\s)--classic(?:\s|$)/.test(p));
                const classicPrefix = needsClassicLink
                    ? '([ -e /snap ] || [ ! -d /var/lib/snapd/snap ] || sudo ln -sfn /var/lib/snapd/snap /snap) && '
                    : '';
                const installCmd = pkgNames
                    .map(p => {
                        const snapName = p.split(/\s+/)[0];
                        return `{ snap list ${snapName} >/dev/null 2>&1 || sudo snap install ${p}; }`;
                    })
                    .join(' && ');
                baseCmd = `${classicPrefix}${installCmd}`;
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
                baseCmd = `${distro.installPrefix ?? ''} ${pkgNames.join(' ')}`.trim();
                break;
            }
        }
    }

    let flatpakCmd = '';
    if (flatpakFallbackPkgs.length > 0) {
        const fpIds = Array.from(new Set(flatpakFallbackPkgs.map(p => p.pkg))).join(' ');
        const installsFlatpakNatively = pkgNames.includes('flatpak');
        const ensureFlatpak = installsFlatpakNatively
            ? ''
            : `{ command -v flatpak >/dev/null 2>&1 || { ${getNativeFlatpakInstallCmd(distroId, pkgNames.length === 0)}; }; } && `;
        flatpakCmd = `${ensureFlatpak}flatpak remote-add --user --if-not-exists flathub ${FLATHUB_REPO_URL} && flatpak install --user -y flathub ${fpIds}`;
    }

    const scriptsStr = scriptPkgs.length > 0 ? scriptPkgs.map(p => p.pkg).join(' && ') : '';
    return appendPart(appendPart(appendPart(baseCmd, flatpakCmd), extrasStr), scriptsStr);
}
