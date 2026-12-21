import { distros, supportsFlatpakFallback, type AppData, type DistroId } from './data';

const UNIVERSAL_ECOSYSTEMS: DistroId[] = ['flatpak', 'snap', 'homebrew', 'nix'];

const DISTRO_PATTERNS: Record<DistroId, RegExp> = {
    ubuntu: /\b(ubuntu|ppa|apt(?:-get)?)\b|(?:^|[\s(/])\.deb\b/i,
    debian: /\b(debian|bookworm|trixie|sid|contrib|apt(?:-get)?)\b|(?:^|[\s(/])\.deb\b/i,
    arch: /\b(arch|aur|pacman|yay|paru|pkgbuild|multilib)\b/i,
    fedora: /\b(fedora|copr|rpm\s*fusion|dnf)\b|(?:^|[\s(/])\.rpm\b/i,
    opensuse: /\b(opensuse|suse|zypper)\b/i,
    void: /\b(void(?:\s+linux)?|xbps(?:-install|-query)?)\b/i,
    chimera: /\b(chimera(?:\s+linux)?|apk|cports)\b/i,
    nix: /\b(nix|nixos|nixpkgs)\b/i,
    flatpak: /\b(flatpak|flathub)\b/i,
    snap: /\b(snap|snapcraft)\b/i,
    homebrew: /\b(homebrew|brew)\b/i,
};

const PACKAGE_HOST_RE = /(flathub\.org|snapcraft\.io|aur\.archlinux\.org|rpmfusion\.org|copr\.fedorainfracloud\.org|wiki\.archlinux\.org|wiki\.debian\.org)/i;
const MARKDOWN_LINK_RE = /\[([^\]]+)\]\((https?:\/\/(?:[^()\s]|\([^()\s]*\))+)\)/g;
const REPO_WORDING_RE = /\b(?:(?:official|most)(?:\s+(?:linux|distro|official))*\s+repos?(?:itories)?|distribution'?s\s+native\s+package\s+manager|distribution-specific\s+packages?|other\s+distros?)\b/i;
const NON_REPO_ECOSYSTEMS = new Set<DistroId>(['flatpak', 'snap', 'homebrew']);

const CLI_OR_SYSTEM_CATEGORIES = new Set<AppData['category']>([
    'CLI Tools',
    'Dev: Languages',
    'Terminal',
]);

function getDistroName(distroId: DistroId): string {
    return distros.find(d => d.id === distroId)?.name ?? distroId;
}

function stripEmDashes(text: string): string {
    return text.replace(/\s*[\u2014\u2013]\s*/g, ' - ').trim();
}

function mentionsOtherDistro(text: string, selectedDistro: DistroId): boolean {
    for (const [id, pattern] of Object.entries(DISTRO_PATTERNS) as Array<[DistroId, RegExp]>) {
        if (id === selectedDistro) continue;
        // Ubuntu and Debian legitimately share apt/.deb mentions only when that distro is selected
        if (pattern.test(text)) {
            if (
                (selectedDistro === 'ubuntu' && id === 'debian' && !/\b(debian|bookworm|trixie|sid|contrib)\b/i.test(text)) ||
                (selectedDistro === 'debian' && id === 'ubuntu' && !/\b(ubuntu|ppa)\b/i.test(text))
            ) {
                continue;
            }
            return true;
        }
    }
    return false;
}

function extractUpstreamLinks(text: string): string[] {
    const links: string[] = [];
    const seenUrls = new Set<string>();
    for (const match of text.matchAll(MARKDOWN_LINK_RE)) {
        const label = match[1].trim();
        const url = match[2].trim();
        if (PACKAGE_HOST_RE.test(url)) continue;
        if (seenUrls.has(url)) continue;
        seenUrls.add(url);
        links.push(`[${label}](${url})`);
    }
    return links.slice(0, 2);
}

function buildDefaultReason(app: AppData, selectedDistro: DistroId): string {
    const distroName = getDistroName(selectedDistro);
    const isCliOrSystem =
        CLI_OR_SYSTEM_CATEGORIES.has(app.category) ||
        /\b(cli tool|cli-only|system package|system service|system shell|kernel modules?|root access|root filesystem)\b/i.test(
            app.unavailableReason || ''
        );

    switch (selectedDistro) {
        case 'flatpak':
            return isCliOrSystem
                ? 'CLI or system package, not distributed as a sandboxed Flatpak.'
                : 'Not published on Flathub.';
        case 'snap':
            return isCliOrSystem
                ? 'CLI or system package, not published on the Snap Store.'
                : 'Not published on the Snap Store.';
        case 'homebrew':
            return 'Not packaged as a Homebrew formula or cask.';
        case 'nix':
            return 'Not packaged in Nixpkgs unstable.';
        case 'arch':
            return 'Not available in official Arch repositories or AUR.';
        default:
            return `Not available in official ${distroName} repositories.`;
    }
}

function formatAlternatives(app: AppData, selectedDistro: DistroId): string | null {
    const availableDistros = distros.filter(d => d.id !== selectedDistro && Boolean(app.targets[d.id]));
    if (availableDistros.length === 0) return null;

    if (supportsFlatpakFallback(selectedDistro)) {
        const universalMatches = UNIVERSAL_ECOSYSTEMS
            .filter(id => {
                const target = app.targets[id];
                if (!target) return false;
                if (id === 'homebrew' && target.trim().startsWith('--cask ')) return false;
                return true;
            })
            .map(id => getDistroName(id));

        if (universalMatches.length > 0) {
            return `Works via: **${universalMatches.join(', ')}**`;
        }
    }

    const prioritized = [
        ...availableDistros.filter(d => UNIVERSAL_ECOSYSTEMS.includes(d.id)),
        ...availableDistros.filter(d => !UNIVERSAL_ECOSYSTEMS.includes(d.id)),
    ];

    const names = prioritized.slice(0, 4).map(d => d.name);
    const extra = prioritized.length > 4 ? ` (+${prioritized.length - 4} more)` : '';
    return `On TuxMate: **${names.join(', ')}**${extra}`;
}

export function buildAppDescriptionTooltip(app: AppData): string {
    const desc = stripEmDashes(app.description);
    if (!app.note) return desc;
    return `${desc} (${stripEmDashes(app.note)})`;
}

export function buildUnavailableTooltip(
    app: AppData,
    selectedDistro: DistroId,
    options?: { useFlatpakFallback?: boolean; isAvailable?: boolean }
): string {
    const isAvailable = options?.isAvailable ?? false;

    if (isAvailable) {
        return app.note ? stripEmDashes(app.note) : '';
    }

    const distroName = getDistroName(selectedDistro);
    const lines: string[] = [`**${app.name}** is unavailable on **${distroName}**`];

    const exactDistroReason = app.unavailableReasons?.[selectedDistro];
    let reasonLine: string;
    let upstreamLinks: string[] = [];

    if (exactDistroReason) {
        reasonLine = stripEmDashes(exactDistroReason);
    } else if (app.unavailableReason) {
        const raw = stripEmDashes(app.unavailableReason);
        const leaksRepoWording = NON_REPO_ECOSYSTEMS.has(selectedDistro) && REPO_WORDING_RE.test(raw);
        if (!mentionsOtherDistro(raw, selectedDistro) && !leaksRepoWording) {
            reasonLine = raw;
        } else {
            reasonLine = buildDefaultReason(app, selectedDistro);
            upstreamLinks = extractUpstreamLinks(raw);
        }
    } else {
        reasonLine = buildDefaultReason(app, selectedDistro);
    }

    lines.push(reasonLine);

    if (supportsFlatpakFallback(selectedDistro) && !options?.useFlatpakFallback && app.targets.flatpak) {
        lines.push(`Tip: Enable **Flatpak fallback** in the sidebar to install \`${app.targets.flatpak}\`.`);
    }

    const footerParts: string[] = [];
    const altLine = formatAlternatives(app, selectedDistro);
    if (altLine) footerParts.push(altLine);
    if (upstreamLinks.length > 0 && !reasonLine.includes('http')) {
        footerParts.push(`Official: ${upstreamLinks.join(', ')}`);
    }

    if (footerParts.length > 0) {
        lines.push(footerParts.join('\n'));
    }

    return lines.join('\n');
}
