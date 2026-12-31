import { distros, type DistroId } from './data';

export interface DistroAliasEntry {
    readonly keywords: readonly string[];
    readonly target: DistroId;
    readonly label: string;
    readonly reason: string;
}

export interface DistroAliasMatch {
    target: DistroId;
    targetName: string;
    label: string;
    reason: string;
}

const DISTRO_ALIASES: readonly DistroAliasEntry[] = [
    { keywords: ['linux mint', 'mint'], target: 'ubuntu', label: 'Linux Mint', reason: 'Uses Ubuntu packages (apt)' },
    { keywords: ['pop!_os', 'pop os', 'popos'], target: 'ubuntu', label: 'Pop!_OS', reason: 'Ubuntu-based (apt)' },
    { keywords: ['zorin', 'zorin os'], target: 'ubuntu', label: 'Zorin OS', reason: 'Ubuntu-based (apt)' },
    { keywords: ['elementary', 'elementary os'], target: 'ubuntu', label: 'elementary OS', reason: 'Ubuntu-based (apt)' },
    { keywords: ['kubuntu', 'xubuntu', 'lubuntu', 'ubuntu mate', 'tuxedo os'], target: 'ubuntu', label: 'Ubuntu flavor', reason: 'Uses Ubuntu repositories (apt)' },
    { keywords: ['lmde', 'mint debian'], target: 'debian', label: 'LMDE', reason: 'Debian-based (apt)' },
    { keywords: ['mx linux', 'antix', 'devuan', 'sparky', 'kali', 'kali linux', 'parrot os'], target: 'debian', label: 'Debian derivative', reason: 'Debian-based (apt)' },
    { keywords: ['cachyos', 'cachy'], target: 'arch', label: 'CachyOS', reason: 'Arch-based (pacman + AUR)' },
    { keywords: ['endeavouros', 'endeavour'], target: 'arch', label: 'EndeavourOS', reason: 'Arch-based (pacman + AUR)' },
    { keywords: ['manjaro'], target: 'arch', label: 'Manjaro', reason: 'Arch-based (pacman + AUR)' },
    { keywords: ['garuda', 'omarchy', 'artix', 'arcolinux', 'archcraft', 'rebornos'], target: 'arch', label: 'Arch derivative', reason: 'Arch-based (pacman + AUR)' },
    { keywords: ['nobara'], target: 'fedora', label: 'Nobara', reason: 'Fedora-based (dnf + RPM Fusion)' },
    { keywords: ['ultramarine'], target: 'fedora', label: 'Ultramarine', reason: 'Fedora-based (dnf)' },
    { keywords: ['bazzite'], target: 'flatpak', label: 'Bazzite', reason: 'Immutable atomic OS; Flathub is primary' },
    { keywords: ['steamos', 'steam deck', 'steamdeck'], target: 'flatpak', label: 'SteamOS', reason: 'Immutable root; uses Flathub Flatpaks' },
    { keywords: ['silverblue', 'kinoite', 'bluefin', 'aurora'], target: 'flatpak', label: 'Fedora Atomic', reason: 'Immutable desktop; uses Flathub Flatpaks' },
    { keywords: ['tumbleweed', 'slowroll', 'opensuse', 'suse'], target: 'opensuse', label: 'openSUSE Tumbleweed', reason: 'Official zypper repositories' },
    { keywords: ['void linux', 'void', 'xbps'], target: 'void', label: 'Void Linux', reason: 'Official xbps current repository' },
    { keywords: ['chimera linux', 'chimera', 'cports'], target: 'chimera', label: 'Chimera Linux', reason: 'Official apk main and user repos' },
    { keywords: ['nixos', 'home manager', 'home-manager', 'nixpkgs'], target: 'nix', label: 'NixOS / Nix', reason: 'NixOS, Home Manager, and nix shell' },
    { keywords: ['macos', 'mac os', 'linuxbrew', 'homebrew'], target: 'homebrew', label: 'macOS / Linuxbrew', reason: 'Homebrew formulae and casks' },
    { keywords: ['flathub', 'flatpak'], target: 'flatpak', label: 'Flathub', reason: 'Universal sandboxed Linux apps' },
    { keywords: ['snapcraft', 'snap store'], target: 'snap', label: 'Snap Store', reason: 'Universal Snap packages' },
    { keywords: ['ubuntu'], target: 'ubuntu', label: 'Ubuntu', reason: 'Official Ubuntu LTS repos (apt)' },
    { keywords: ['debian'], target: 'debian', label: 'Debian', reason: 'Official Debian Stable repos (apt)' },
    { keywords: ['arch linux', 'arch'], target: 'arch', label: 'Arch Linux', reason: 'Official Arch repos + AUR' },
    { keywords: ['fedora'], target: 'fedora', label: 'Fedora', reason: 'Official Fedora repos + RPM Fusion' },
];

export function findDistroAlias(
    query: string,
    currentDistro?: DistroId
): DistroAliasMatch | null {
    const q = query.trim().toLowerCase();
    if (q.length < 3) return null;

    for (const entry of DISTRO_ALIASES) {
        const matched = entry.keywords.some(kw =>
            kw === q ||
            (q.length >= 4 && (kw.startsWith(q) || q.startsWith(kw)))
        );
        if (!matched) continue;
        if (currentDistro && entry.target === currentDistro) return null;
        const targetDistro = distros.find(d => d.id === entry.target);
        if (!targetDistro) return null;
        return {
            target: entry.target,
            targetName: targetDistro.name,
            label: entry.label,
            reason: entry.reason,
        };
    }

    return null;
}
