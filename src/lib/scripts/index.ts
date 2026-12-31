export {
    FLATHUB_REPO_URL,
    escapeShellString,
    getSelectedPackages,
    getUniversalPackages,
    getFlatpakFallbackPackages,
    getNativeFlatpakInstallCmd,
    generateUniversalScript,
    generateFlatpakFallbackScript,
    generateAsciiHeader,
    generateSharedUtils,
    type PackageInfo,
} from './shared';
export { generateUbuntuScript } from './ubuntu';
export { generateDebianScript } from './debian';
export { generateArchScript } from './arch';
export { generateFedoraScript } from './fedora';
export { generateOpenSUSEScript } from './opensuse';
export { generateVoidScript } from './void';
export { generateChimeraScript } from './chimera';
export { generateNixConfig, generateNixSnippet, type NixOutputMode } from './nix';
export { generateFlatpakScript } from './flatpak';
export { generateSnapScript } from './snap';
export { generateHomebrewScript } from './homebrew';
