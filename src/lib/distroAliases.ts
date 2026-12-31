import { distros, type DistroId } from './data';

export interface DistroAliasEntry {
    readonly keywords: readonly string[];
    readonly target: DistroId;
    readonly label: string;
    readonly reason: string;
    readonly popular?: boolean;
    /** Minimum query length before global app search suggests this alias. */
    readonly minGlobalQueryLength?: number;
}

export interface DistroAliasMatch {
    target: DistroId;
    targetName: string;
    targetIconUrl: string;
    targetColor: string;
    label: string;
    reason: string;
}

const DISTRO_MAP = new Map(distros.map(d => [d.id, d]));

const DISTRO_ALIASES: readonly DistroAliasEntry[] = [
    { keywords: ['linux mint', 'mint'], target: 'ubuntu', label: 'Linux Mint', reason: 'Uses Ubuntu packages (apt)', popular: true },
    { keywords: ['cachyos', 'cachy'], target: 'arch', label: 'CachyOS', reason: 'Arch-based (pacman + AUR)', popular: true },
    { keywords: ['bazzite'], target: 'flatpak', label: 'Bazzite', reason: 'Immutable atomic OS; Flathub is primary', popular: true },
    { keywords: ['pop!_os', 'pop os', 'popos'], target: 'ubuntu', label: 'Pop!_OS', reason: 'Ubuntu-based (apt)', popular: true },
    { keywords: ['lmde', 'linux mint debian', 'mint debian'], target: 'debian', label: 'LMDE (Mint Debian)', reason: 'Debian-based Linux Mint (apt)' },
    { keywords: ['endeavouros', 'endeavour'], target: 'arch', label: 'EndeavourOS', reason: 'Arch-based (pacman + AUR)' },
    { keywords: ['manjaro'], target: 'arch', label: 'Manjaro', reason: 'Arch-based (pacman + AUR)' },
    { keywords: ['nobara'], target: 'fedora', label: 'Nobara', reason: 'Fedora-based (dnf + RPM Fusion)' },
    { keywords: ['zorin', 'zorin os'], target: 'ubuntu', label: 'Zorin OS', reason: 'Ubuntu-based (apt)' },
    { keywords: ['steamos', 'steam deck', 'steamdeck'], target: 'flatpak', label: 'SteamOS / Steam Deck', reason: 'Immutable root; uses Flathub Flatpaks', minGlobalQueryLength: 6 },
    { keywords: ['elementary', 'elementary os'], target: 'ubuntu', label: 'elementary OS', reason: 'Ubuntu-based (apt)', minGlobalQueryLength: 8 },
    { keywords: ['kubuntu', 'xubuntu', 'lubuntu', 'ubuntu mate', 'tuxedo os', 'kde neon'], target: 'ubuntu', label: 'Ubuntu flavor', reason: 'Uses Ubuntu repositories (apt)', minGlobalQueryLength: 4 },
    { keywords: ['mx linux', 'mxlinux'], target: 'debian', label: 'MX Linux', reason: 'Debian-based (apt)' },
    { keywords: ['kali', 'kali linux'], target: 'debian', label: 'Kali Linux', reason: 'Debian-based (apt)' },
    { keywords: ['antix', 'devuan', 'sparky', 'parrot os', 'raspberry pi os', 'raspbian'], target: 'debian', label: 'Debian derivative', reason: 'Debian-based (apt)', minGlobalQueryLength: 4 },
    { keywords: ['garuda', 'omarchy', 'artix', 'arcolinux', 'archcraft', 'rebornos', 'crystal linux'], target: 'arch', label: 'Arch derivative', reason: 'Arch-based (pacman + AUR)', minGlobalQueryLength: 4 },
    { keywords: ['ultramarine', 'asahi fedora'], target: 'fedora', label: 'Ultramarine', reason: 'Fedora-based (dnf)' },
    { keywords: ['silverblue', 'kinoite', 'bluefin', 'aurora', 'fedora atomic'], target: 'flatpak', label: 'Fedora Atomic', reason: 'Immutable desktop; uses Flathub Flatpaks', minGlobalQueryLength: 4 },
    { keywords: ['tumbleweed', 'slowroll', 'opensuse', 'suse', 'aeon'], target: 'opensuse', label: 'openSUSE Tumbleweed', reason: 'Official zypper repositories', minGlobalQueryLength: 4 },
    { keywords: ['void linux', 'void', 'xbps'], target: 'void', label: 'Void Linux', reason: 'Official xbps current repository', minGlobalQueryLength: 4 },
    { keywords: ['chimera linux', 'chimera', 'cports'], target: 'chimera', label: 'Chimera Linux', reason: 'Official apk main and user repos', minGlobalQueryLength: 4 },
    { keywords: ['nixos', 'home manager', 'home-manager', 'nixpkgs'], target: 'nix', label: 'NixOS / Home Manager', reason: 'NixOS, Home Manager, and nix shell' },
    { keywords: ['macos', 'mac os', 'osx', 'linuxbrew', 'homebrew'], target: 'homebrew', label: 'macOS / Linuxbrew', reason: 'Homebrew formulae and casks', minGlobalQueryLength: 4 },
    { keywords: ['chromeos', 'chromebook', 'crostini'], target: 'debian', label: 'ChromeOS (Linux container)', reason: 'Crostini runs Debian (apt)', minGlobalQueryLength: 5 },
    { keywords: ['wsl', 'wsl2', 'windows subsystem'], target: 'ubuntu', label: 'WSL (Ubuntu)', reason: 'Default WSL distro uses Ubuntu apt', minGlobalQueryLength: 4 },
    { keywords: ['flathub', 'flatpak'], target: 'flatpak', label: 'Flathub', reason: 'Universal sandboxed Linux apps', minGlobalQueryLength: 4 },
    { keywords: ['snapcraft', 'snap store'], target: 'snap', label: 'Snap Store', reason: 'Universal Snap packages', minGlobalQueryLength: 5 },
    { keywords: ['ubuntu'], target: 'ubuntu', label: 'Ubuntu', reason: 'Official Ubuntu LTS repos (apt)', minGlobalQueryLength: 4 },
    { keywords: ['debian'], target: 'debian', label: 'Debian', reason: 'Official Debian Stable repos (apt)', minGlobalQueryLength: 4 },
    { keywords: ['arch linux', 'arch'], target: 'arch', label: 'Arch Linux', reason: 'Official Arch repos + AUR', minGlobalQueryLength: 4 },
    { keywords: ['fedora'], target: 'fedora', label: 'Fedora', reason: 'Official Fedora repos + RPM Fusion', minGlobalQueryLength: 4 },
];

function toMatch(entry: DistroAliasEntry): DistroAliasMatch | null {
    const targetDistro = DISTRO_MAP.get(entry.target);
    if (!targetDistro) return null;
    return {
        target: entry.target,
        targetName: targetDistro.name,
        targetIconUrl: targetDistro.iconUrl,
        targetColor: targetDistro.color,
        label: entry.label,
        reason: entry.reason,
    };
}

/**
 * Live multi-result search for the dedicated "Find your distro" panel.
 * Returns popular defaults when empty, and starts matching from the very first character.
 */
export function searchDistroAliases(query: string, limit = 4): DistroAliasMatch[] {
    const q = query.trim().toLowerCase();

    if (!q) {
        return DISTRO_ALIASES
            .filter(e => e.popular)
            .slice(0, limit)
            .map(toMatch)
            .filter((m): m is DistroAliasMatch => m !== null);
    }

    const scored: Array<{ entry: DistroAliasEntry; score: number; order: number }> = [];

    DISTRO_ALIASES.forEach((entry, order) => {
        const labelLower = entry.label.toLowerCase();
        const reasonLower = entry.reason.toLowerCase();
        const targetLower = (DISTRO_MAP.get(entry.target)?.name ?? entry.target).toLowerCase();
        let score = 0;

        if (labelLower === q || entry.keywords.some(kw => kw === q)) {
            score = 100;
        } else if (labelLower.startsWith(q) || entry.keywords.some(kw => kw.startsWith(q))) {
            score = 84;
        } else if (
            labelLower.split(/[\s/()-]+/).some(word => word.startsWith(q)) ||
            entry.keywords.some(kw => kw.split(/[\s/()-]+/).some(word => word.startsWith(q)))
        ) {
            score = 72;
        } else if (q.length >= 2 && (targetLower.startsWith(q) || labelLower.includes(q) || entry.keywords.some(kw => kw.includes(q)))) {
            score = 52;
        } else if (q.length >= 3 && reasonLower.includes(q)) {
            score = 32;
        }

        if (score > 0) {
            scored.push({ entry, score, order });
        }
    });

    scored.sort((a, b) => b.score - a.score || a.order - b.order);

    const results: DistroAliasMatch[] = [];
    const seenLabels = new Set<string>();
    for (const { entry } of scored) {
        if (seenLabels.has(entry.label)) continue;
        const match = toMatch(entry);
        if (!match) continue;
        seenLabels.add(entry.label);
        results.push(match);
        if (results.length >= limit) break;
    }

    return results;
}

/**
 * High-confidence single match used by the global app search bar so ordinary app searches
 * never falsely trigger a distro switch banner.
 */
export function findDistroAlias(
    query: string,
    currentDistro?: DistroId
): DistroAliasMatch | null {
    const q = query.trim().toLowerCase();
    if (q.length < 3) return null;

    for (const entry of DISTRO_ALIASES) {
        const minLen = entry.minGlobalQueryLength ?? 3;
        const matched = entry.keywords.some(kw =>
            kw === q ||
            (q.length >= minLen && (kw.startsWith(q) || (kw.length >= 4 && q.startsWith(kw))))
        );
        if (!matched) continue;
        if (currentDistro && entry.target === currentDistro) return null;
        return toMatch(entry);
    }

    return null;
}
