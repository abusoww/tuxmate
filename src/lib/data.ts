import webBrowsers from './apps/web-browsers.json';
import communication from './apps/communication.json';
import devLanguages from './apps/dev-languages.json';
import devEditors from './apps/dev-editors.json';
import devTools from './apps/dev-tools.json';
import terminal from './apps/terminal.json';
import cliTools from './apps/cli-tools.json';
import media from './apps/media.json';
import creative from './apps/creative.json';
import gaming from './apps/gaming.json';
import office from './apps/office.json';
import vpnNetwork from './apps/vpn-network.json';
import security from './apps/security.json';
import fileSharing from './apps/file-sharing.json';
import system from './apps/system.json';
import ricing from './apps/ricing.json';
import aiTools from './apps/ai-tools.json';
import iconManifest from './icon-manifest.json';

export type DistroId = 'ubuntu' | 'debian' | 'arch' | 'fedora' | 'opensuse' | 'void' | 'chimera' | 'nix' | 'flatpak' | 'snap' | 'homebrew';
export type UniversalTargetId = 'npm' | 'script';

export const FLATPAK_FALLBACK_DISTROS: ReadonlySet<DistroId> = new Set([
    'ubuntu',
    'debian',
    'arch',
    'fedora',
    'opensuse',
    'void',
    'chimera',
]);

export const UNIVERSAL_FALLBACK_DISTROS: ReadonlySet<DistroId> = new Set([
    'ubuntu',
    'debian',
    'arch',
    'fedora',
    'opensuse',
    'void',
    'chimera',
    'homebrew',
]);

export const FLATPAK_APP_ID = 'flatpaksupport';

export type Category =
    | 'Web Browsers'
    | 'Communication'
    | 'Dev: Languages'
    | 'Dev: Editors'
    | 'Dev: Tools'
    | 'Terminal'
    | 'CLI Tools'
    | 'Media'
    | 'Creative'
    | 'Gaming'
    | 'Office'
    | 'VPN & Network'
    | 'Security'
    | 'File Sharing'
    | 'System'
    | 'Ricing'
    | 'AI Tools';

export type IconDef =
    | { type: 'iconify'; set: string; name: string; color?: string }
    | { type: 'url'; url: string };

export interface Distro {
    id: DistroId;
    name: string;
    iconUrl: string;
    color: string;
    onColor: string;
    installPrefix?: string;
}

export interface AppData {
    id: string;
    name: string;
    description: string;
    category: Category;
    icon: IconDef;
    targets: Partial<Record<DistroId | UniversalTargetId, string>>;
    unavailableReason?: string;
    note?: string;
}

const manifestDistros = iconManifest.distros as Record<string, string>;
const manifestApps = iconManifest.apps as Record<string, string>;

export const getIconUrl = (icon: IconDef, appId?: string): string => {
    if (appId && manifestApps[appId]) {
        return manifestApps[appId];
    }
    if (icon.type === 'url') return icon.url;
    let url = `https://api.iconify.design/${icon.set}/${icon.name}.svg`;
    if (icon.color) {
        url += `?color=${encodeURIComponent(icon.color)}`;
    }
    return url;
};

export const distros: Distro[] = [
    { id: 'ubuntu', name: 'Ubuntu', iconUrl: manifestDistros.ubuntu ?? '/icons/distros/ubuntu.svg', color: '#CC4114', onColor: '#ffffff', installPrefix: 'sudo apt update && sudo apt install -y' },
    { id: 'debian', name: 'Debian', iconUrl: manifestDistros.debian ?? '/icons/distros/debian.svg', color: '#A81D33', onColor: '#ffffff', installPrefix: 'sudo apt update && sudo apt install -y' },
    { id: 'arch', name: 'Arch', iconUrl: manifestDistros.arch ?? '/icons/distros/arch.svg', color: '#1178AD', onColor: '#ffffff', installPrefix: 'sudo pacman -Syu --needed --noconfirm' },
    { id: 'fedora', name: 'Fedora', iconUrl: manifestDistros.fedora ?? '/icons/distros/fedora.svg', color: '#2B7BB9', onColor: '#ffffff', installPrefix: 'sudo dnf install -y' },
    { id: 'opensuse', name: 'openSUSE', iconUrl: manifestDistros.opensuse ?? '/icons/distros/opensuse.svg', color: '#73BA25', onColor: '#1c1917', installPrefix: 'sudo zypper install -y --auto-agree-with-licenses' },
    { id: 'void', name: 'Void', iconUrl: manifestDistros.void ?? '/icons/distros/void.svg', color: '#478061', onColor: '#ffffff', installPrefix: 'sudo xbps-install -Sy -u xbps && sudo xbps-install -Syu && sudo xbps-install -y' },
    { id: 'chimera', name: 'Chimera', iconUrl: manifestDistros.chimera ?? '/icons/distros/chimera.svg', color: '#C74060', onColor: '#ffffff', installPrefix: 'doas apk add' },
    { id: 'nix', name: 'Nix', iconUrl: manifestDistros.nix ?? '/icons/distros/nix.svg', color: '#4A6DB8', onColor: '#ffffff' },
    { id: 'flatpak', name: 'Flatpak', iconUrl: manifestDistros.flatpak ?? '/icons/distros/flatpak.svg', color: '#3678BF', onColor: '#ffffff', installPrefix: 'flatpak remote-add --user --if-not-exists flathub https://dl.flathub.org/repo/flathub.flatpakrepo && flatpak install --user -y flathub' },
    { id: 'snap', name: 'Snap', iconUrl: manifestDistros.snap ?? '/icons/distros/snap.svg', color: '#82BEA0', onColor: '#1c1917', installPrefix: 'sudo snap install' },
    { id: 'homebrew', name: 'Homebrew', iconUrl: manifestDistros.homebrew ?? '/icons/distros/homebrew.svg', color: '#FBB040', onColor: '#1c1917', installPrefix: 'brew install' },
];

export const apps: AppData[] = [
    ...(webBrowsers as AppData[]),
    ...(communication as AppData[]),
    ...(devLanguages as AppData[]),
    ...(devEditors as AppData[]),
    ...(devTools as AppData[]),
    ...(terminal as AppData[]),
    ...(cliTools as AppData[]),
    ...(media as AppData[]),
    ...(creative as AppData[]),
    ...(gaming as AppData[]),
    ...(office as AppData[]),
    ...(vpnNetwork as AppData[]),
    ...(security as AppData[]),
    ...(fileSharing as AppData[]),
    ...(system as AppData[]),
    ...(ricing as AppData[]),
    ...(aiTools as AppData[])
];

export const categories: Category[] = [
    'Web Browsers',
    'Communication',
    'Media',
    'Gaming',
    'Office',
    'Creative',
    'System',
    'File Sharing',
    'Security',
    'VPN & Network',
    'Dev: Editors',
    'Dev: Languages',
    'Dev: Tools',
    'Terminal',
    'CLI Tools',
    'Ricing',
    'AI Tools',
];

export const getAppsByCategory = (category: Category): AppData[] => {
    return apps.filter(app => app.category === category);
};

export const supportsFlatpakFallback = (distro: DistroId): boolean => {
    return FLATPAK_FALLBACK_DISTROS.has(distro);
};

export const supportsUniversalFallback = (distro: DistroId): boolean => {
    return UNIVERSAL_FALLBACK_DISTROS.has(distro);
};

const hasTarget = (
    app: AppData,
    key: DistroId | UniversalTargetId
): boolean => {
    return Object.prototype.hasOwnProperty.call(app.targets, key)
        && typeof app.targets[key] === 'string'
        && app.targets[key]!.trim().length > 0;
};

export const getUniversalTarget = (
    app: AppData,
    distro: DistroId
): UniversalTargetId | null => {
    if (hasTarget(app, distro) || !supportsUniversalFallback(distro)) return null;
    if (hasTarget(app, 'npm')) return 'npm';
    if (hasTarget(app, 'script')) return 'script';
    return null;
};

export const isFlatpakFallbackApp = (
    app: AppData,
    distro: DistroId,
    useFlatpakFallback = false
): boolean => {
    if (!useFlatpakFallback || !supportsFlatpakFallback(distro)) return false;
    return !hasTarget(app, distro)
        && getUniversalTarget(app, distro) === null
        && hasTarget(app, 'flatpak');
};

export const isAppAvailable = (
    app: AppData,
    distro: DistroId,
    useFlatpakFallback = false
): boolean => {
    return hasTarget(app, distro)
        || getUniversalTarget(app, distro) !== null
        || isFlatpakFallbackApp(app, distro, useFlatpakFallback);
};
