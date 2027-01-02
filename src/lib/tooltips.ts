import { distros, getIconUrl, getUniversalTarget, isAppAvailable, supportsFlatpakFallback, type AppData, type DistroId } from './data';
import { isAurPackage } from './aur';
import { isRpmFusionPackage } from './rpmFusion';
import { isUnfreePackage } from './nixUnfree';
import { getNixModuleOptions, getNixCompanionModuleOptions, requiresNixOsModule } from './nixModules';
import { isChimeraUserPackage } from './chimeraUser';
import { getUnavailableGuide } from './unavailable';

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
const REPO_WORDING_RE = /\b(?:(?:official|most)(?:\s+(?:linux|distro|official))*\s+repos?(?:itories)?|distribution'?s\s+native\s+package\s+manager|distribution-specific\s+packages?)\b/i;
const DANGLING_DISTRO_RE = /\bother\s+distros?\b/i;
const NON_REPO_ECOSYSTEMS = new Set<DistroId>(['flatpak', 'snap', 'homebrew', 'nix']);
const NON_SYSTEMD_DISTROS = new Set<DistroId>(['void', 'chimera']);
const MUSL_DISTROS = new Set<DistroId>(['chimera']);

const CLI_OR_SYSTEM_CATEGORIES = new Set<AppData['category']>([
    'CLI Tools',
    'Dev: Languages',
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
        // Apps whose subject is managing Flatpaks (e.g. Flatseal, Warehouse) legitimately name Flatpak.
        const candidate = id === 'flatpak'
            ? text.replace(/\bflatpak\s+(?:permission\s+)?manager\b/gi, '')
            : text;
        // Ubuntu and Debian legitimately share apt/.deb mentions only when that distro is selected
        if (pattern.test(candidate)) {
            if (
                (selectedDistro === 'ubuntu' && id === 'debian' && !/\b(debian|bookworm|trixie|sid|contrib)\b/i.test(candidate)) ||
                (selectedDistro === 'debian' && id === 'ubuntu' && !/\b(ubuntu|ppa)\b/i.test(candidate))
            ) {
                continue;
            }
            return true;
        }
    }
    return false;
}

interface UpstreamLink {
    label: string;
    url: string;
}

function extractUpstreamLinks(text: string): UpstreamLink[] {
    const links: UpstreamLink[] = [];
    const seenUrls = new Set<string>();
    for (const match of text.matchAll(MARKDOWN_LINK_RE)) {
        const label = match[1].trim();
        const url = match[2].trim();
        if (!label || PACKAGE_HOST_RE.test(url)) continue;
        if (seenUrls.has(url)) continue;
        seenUrls.add(url);
        links.push({ label, url });
    }
    return links.slice(0, 2);
}

function buildDefaultReason(app: AppData, selectedDistro: DistroId, upstreamLinks: UpstreamLink[] = []): string {
    const distroName = getDistroName(selectedDistro);
    const isCliOrSystem =
        CLI_OR_SYSTEM_CATEGORIES.has(app.category) ||
        /\b(cli(?:\s+\w+){0,2}\s+(?:tool|wrapper|visualizer)|cli-only|system\s+(?:package|service|shell|library|overlay|security|access)|kernel modules?|root access|root filesystem)\b/i.test(
            app.unavailableReason || ''
        );

    let base: string;
    switch (selectedDistro) {
        case 'flatpak':
            base = isCliOrSystem
                ? 'CLI or system package, not distributed as a sandboxed Flatpak.'
                : 'Not published on Flathub.';
            break;
        case 'snap':
            base = isCliOrSystem
                ? 'CLI or system package, not published on the Snap Store.'
                : 'Not published on the Snap Store.';
            break;
        case 'homebrew':
            base = 'Not packaged as a Homebrew formula or cask.';
            break;
        case 'nix':
            base = 'Not packaged in Nixpkgs unstable.';
            break;
        case 'arch':
            base = 'Not packaged in official Arch repos or AUR.';
            break;
        default:
            base = `Not packaged in official ${distroName} repos.`;
            break;
    }

    if (upstreamLinks.length === 0) return base;
    const formattedLinks = upstreamLinks.map(link => `[${link.label}](${link.url})`).join(' or ');
    const hasOfficialLabel = upstreamLinks.some(link => /\bofficial\b/i.test(link.label));
    return hasOfficialLabel
        ? `${base} Check ${formattedLinks} for other install options.`
        : `${base} Check ${formattedLinks} for official builds and other install options.`;
}

function formatAlternatives(app: AppData, selectedDistro: DistroId): string | null {
    const availableDistros = distros.filter(d => d.id !== selectedDistro && isAppAvailable(app, d.id, false));
    if (availableDistros.length === 0) return null;

    if (supportsFlatpakFallback(selectedDistro)) {
        const universalMatches = UNIVERSAL_ECOSYSTEMS
            .filter(id => {
                const target = app.targets[id];
                if (!target) return false;
                if (id === 'snap' && NON_SYSTEMD_DISTROS.has(selectedDistro)) return false;
                if (id === 'homebrew' && (MUSL_DISTROS.has(selectedDistro) || target.trim().startsWith('--cask '))) return false;
                if (id === 'nix' && requiresNixOsModule(target)) return false;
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

    const exactDistroReason = getUnavailableGuide(app.id, selectedDistro);
    let reasonLine: string;

    if (exactDistroReason) {
        reasonLine = stripEmDashes(exactDistroReason);
    } else if (app.unavailableReason) {
        const raw = stripEmDashes(app.unavailableReason);
        const leaksRepoWording = DANGLING_DISTRO_RE.test(raw) || (NON_REPO_ECOSYSTEMS.has(selectedDistro) && REPO_WORDING_RE.test(raw));
        if (!mentionsOtherDistro(raw, selectedDistro) && !leaksRepoWording) {
            reasonLine = raw;
        } else {
            reasonLine = buildDefaultReason(app, selectedDistro, extractUpstreamLinks(raw));
        }
    } else {
        reasonLine = buildDefaultReason(app, selectedDistro);
    }

    lines.push(reasonLine);

    if (supportsFlatpakFallback(selectedDistro) && !options?.useFlatpakFallback && app.targets.flatpak) {
        lines.push(`Tip: Enable **Flatpak fallback** in the sidebar to install \`${app.targets.flatpak}\`.`);
    }

    const altLine = formatAlternatives(app, selectedDistro);
    if (altLine) {
        lines.push(altLine);
    }

    return lines.join('\n');
}

export interface AppHoverCardData {
    appId: string;
    name: string;
    iconUrl: string;
    description: string;
    available: boolean;
    repoLabel: string;
    repoTone: 'ok' | 'aur' | 'flatpak' | 'warn' | 'off';
    packageLabel?: string;
    packageValue?: string;
    note?: string;
    unavailableLines?: string[];
    canEnableFlatpakFallback?: boolean;
    flatpakId?: string;
}

export function buildAppHoverCardData(
    app: AppData,
    selectedDistro: DistroId,
    options: {
        isAvailable: boolean;
        isFlatpakFallback: boolean;
        useFlatpakFallback: boolean;
    }
): AppHoverCardData {
    const iconUrl = getIconUrl(app.icon, app.id);
    const description = stripEmDashes(app.description);
    const note = app.note ? stripEmDashes(app.note) : undefined;

    if (!options.isAvailable) {
        const canEnableFlatpakFallback = Boolean(
            supportsFlatpakFallback(selectedDistro) &&
            !options.useFlatpakFallback &&
            app.targets.flatpak
        );
        const unavailableLines = buildUnavailableTooltip(app, selectedDistro, {
            useFlatpakFallback: options.useFlatpakFallback,
            isAvailable: false,
        })
            .split('\n')
            .filter(Boolean)
            .slice(1)
            .filter(line => !(canEnableFlatpakFallback && line.startsWith('Tip: Enable **Flatpak fallback**')));

        return {
            appId: app.id,
            name: app.name,
            iconUrl,
            description,
            available: false,
            repoLabel: 'Unavailable',
            repoTone: 'off',
            unavailableLines,
            canEnableFlatpakFallback,
            flatpakId: app.targets.flatpak,
        };
    }

    if (options.isFlatpakFallback && app.targets.flatpak) {
        return {
            appId: app.id,
            name: app.name,
            iconUrl,
            description,
            available: true,
            repoLabel: 'Flathub fallback',
            repoTone: 'flatpak',
            packageLabel: 'Flathub ID',
            packageValue: app.targets.flatpak,
            note,
        };
    }

    const nativeTarget = app.targets[selectedDistro];
    if (nativeTarget) {
        let repoLabel = 'Official';
        let repoTone: AppHoverCardData['repoTone'] = 'ok';
        let packageLabel = 'Package';
        let packageValue = nativeTarget;

        if (selectedDistro === 'arch' && isAurPackage(nativeTarget)) {
            repoLabel = 'AUR';
            repoTone = 'aur';
        } else if (selectedDistro === 'fedora' && isRpmFusionPackage(nativeTarget)) {
            repoLabel = 'RPM Fusion';
            repoTone = 'aur';
        } else if (selectedDistro === 'chimera' && isChimeraUserPackage(nativeTarget)) {
            repoLabel = 'User repo';
            repoTone = 'aur';
        } else if (selectedDistro === 'nix') {
            const modOptions = getNixModuleOptions(nativeTarget);
            const companionOptions = getNixCompanionModuleOptions(nativeTarget);
            const unfree = isUnfreePackage(nativeTarget);
            if (modOptions && modOptions.length > 0) {
                packageLabel = 'NixOS module';
                packageValue = modOptions.join('\n');
                repoLabel = unfree ? 'Module · Unfree' : 'NixOS module';
                repoTone = unfree ? 'warn' : 'ok';
            } else if (companionOptions && companionOptions.length > 0) {
                packageLabel = 'Pkg + module';
                packageValue = `${nativeTarget}\n${companionOptions.join('\n')}`;
                repoLabel = unfree ? 'Module · Unfree' : 'NixOS module';
                repoTone = unfree ? 'warn' : 'ok';
            } else if (unfree) {
                repoLabel = 'Unfree';
                repoTone = 'warn';
            }
        } else if (selectedDistro === 'flatpak') {
            repoLabel = 'Flathub';
            repoTone = 'flatpak';
            packageLabel = 'Flathub ID';
        } else if (selectedDistro === 'snap') {
            repoLabel = 'Snap Store';
            repoTone = 'ok';
        } else if (selectedDistro === 'homebrew') {
            const isCask = nativeTarget.startsWith('--cask ');
            repoLabel = isCask ? 'Brew cask' : 'Brew formula';
            repoTone = 'ok';
            packageLabel = isCask ? 'Cask' : 'Formula';
            packageValue = isCask ? nativeTarget.replace(/^--cask\s+/, '') : nativeTarget;
        }

        return {
            appId: app.id,
            name: app.name,
            iconUrl,
            description,
            available: true,
            repoLabel,
            repoTone,
            packageLabel,
            packageValue,
            note,
        };
    }

    const universal = getUniversalTarget(app, selectedDistro);
    if (universal === 'npm' && app.targets.npm) {
        return {
            appId: app.id,
            name: app.name,
            iconUrl,
            description,
            available: true,
            repoLabel: 'npm global',
            repoTone: 'warn',
            packageLabel: 'Command',
            packageValue: `npm install -g ${app.targets.npm}`,
            note,
        };
    }
    if (universal === 'script' && app.targets.script) {
        return {
            appId: app.id,
            name: app.name,
            iconUrl,
            description,
            available: true,
            repoLabel: 'Upstream script',
            repoTone: 'warn',
            packageLabel: 'Script',
            packageValue: app.targets.script,
            note,
        };
    }

    return {
        appId: app.id,
        name: app.name,
        iconUrl,
        description,
        available: true,
        repoLabel: 'Available',
        repoTone: 'ok',
        note,
    };
}
