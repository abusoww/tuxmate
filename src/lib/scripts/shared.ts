import {
    apps,
    isFlatpakFallbackApp,
    supportsUniversalFallback,
    type DistroId,
    type AppData,
    type UniversalTargetId,
} from '../data';

export interface PackageInfo {
    app: AppData;
    pkg: string;
}

export const FLATHUB_REPO_URL = 'https://dl.flathub.org/repo/flathub.flatpakrepo';
const SCRIPT_INSTALLERS_REQUIRING_SUDO: ReadonlySet<string> = new Set(['ollama']);

export function escapeShellString(str: string): string {
    return str
        .replace(/\\/g, '\\\\')
        .replace(/"/g, '\\"')
        .replace(/\$/g, '\\$')
        .replace(/`/g, '\\`')
        .replace(/!/g, '\\!');
}

export function getSelectedPackages(selectedAppIds: Set<string>, distroId: DistroId): PackageInfo[] {
    return Array.from(selectedAppIds)
        .map(id => apps.find(a => a.id === id))
        .filter((app): app is AppData => !!app && !!app.targets[distroId])
        .map(app => ({ app, pkg: app.targets[distroId]! }));
}

export function getUniversalPackages(selectedAppIds: Set<string>, target: UniversalTargetId, distroId?: DistroId): PackageInfo[] {
    if (distroId && !supportsUniversalFallback(distroId)) {
        return [];
    }
    return Array.from(selectedAppIds)
        .map(id => apps.find(a => a.id === id))
        .filter((app): app is AppData => !!app && !!app.targets[target] && (!distroId || !app.targets[distroId]))
        .map(app => ({ app, pkg: app.targets[target]! }));
}

export function getFlatpakFallbackPackages(
    selectedAppIds: Set<string>,
    distroId: DistroId,
    useFlatpakFallback = false
): PackageInfo[] {
    if (!useFlatpakFallback) return [];
    return Array.from(selectedAppIds)
        .map(id => apps.find(a => a.id === id))
        .filter((app): app is AppData => !!app && isFlatpakFallbackApp(app, distroId, true))
        .map(app => ({ app, pkg: app.targets.flatpak! }));
}

export function getNativeFlatpakInstallCmd(distroId: DistroId): string {
    switch (distroId) {
        case 'ubuntu':
        case 'debian':
            return 'sudo apt-get update && sudo apt-get install -y flatpak';
        case 'arch':
            return 'sudo pacman -S --needed --noconfirm flatpak';
        case 'fedora':
            return 'sudo dnf install -y flatpak';
        case 'opensuse':
            return 'sudo zypper install -y flatpak';
        default:
            return 'sudo apt-get install -y flatpak';
    }
}

export function generateFlatpakFallbackScript(
    packages: PackageInfo[],
    distroId: DistroId,
    needsSudoAuth = false
): string {
    if (packages.length === 0) return '';

    const installFlatpakSteps =
        distroId === 'ubuntu' || distroId === 'debian'
            ? [
                '    with_retry sudo apt-get -o DPkg::Lock::Timeout=60 update -qq',
                '    with_retry sudo apt-get -o DPkg::Lock::Timeout=60 install -y flatpak',
            ].join('\n')
            : distroId === 'arch'
                ? '    with_retry sudo pacman -S --needed --noconfirm flatpak'
                : distroId === 'fedora'
                    ? '    with_retry sudo dnf install -y flatpak'
                    : '    with_retry sudo zypper --non-interactive install flatpak';

    const sudoBlock = needsSudoAuth
        ? `info "Caching sudo credentials..."
sudo -v || exit 1
while true; do sudo -n true; sleep 60; kill -0 "$$" || exit; done 2>/dev/null &

`
        : '';

    const installCalls = packages
        .map(({ app, pkg }) => `install_flatpak_fallback "${escapeShellString(app.name)}" "${escapeShellString(pkg)}"`)
        .join('\n');

    return `${sudoBlock}# Flatpak fallback packages
install_flatpak_fallback() {
    local name=$1 appid=$2
    CURRENT=$((CURRENT + 1))

    if flatpak list --app --columns=application 2>/dev/null | grep -Fxq "$appid"; then
        skip "$name"
        SKIPPED+=("$name")
        return 0
    fi

    local start=$(date +%s)
    with_retry flatpak install flathub -y --noninteractive "$appid" &
    local pid=$!

    if animate_progress "$name" $pid; then
        local elapsed=$(($(date +%s) - start))
        printf "\\r\\033[K" >&3
        success "$name" "\${elapsed}s"
        SUCCEEDED+=("$name")
    else
        printf "\\r\\033[K" >&3
        error "$name"
        FAILED+=("$name")
    fi
}

if ! command -v flatpak >/dev/null 2>&1; then
    info "Installing Flatpak for fallback apps..."
${installFlatpakSteps}
    success "Flatpak installed"
fi

if ! flatpak remotes --columns=name 2>/dev/null | grep -Fxq flathub; then
    info "Adding Flathub repository..."
    if with_retry sudo flatpak remote-add --if-not-exists flathub "${FLATHUB_REPO_URL}"; then
        success "Flathub added"
    else
        error "Failed to add Flathub repository"
        exit 1
    fi
fi

echo >&3
info "Installing ${packages.length} Flatpak fallback package${packages.length !== 1 ? 's' : ''}..."
echo >&3

${installCalls}
`;
}

export function generateUniversalScript(
    selectedAppIds: Set<string>,
    distroId?: DistroId,
    needsSudoAuth = false
): string {
    const npmPkgs = getUniversalPackages(selectedAppIds, 'npm', distroId);
    const scriptPkgs = getUniversalPackages(selectedAppIds, 'script', distroId);

    if (npmPkgs.length === 0 && scriptPkgs.length === 0) {
        return '';
    }

    const blocks: string[] = [];

    if (needsSudoAuth && scriptPkgs.some(({ app }) => SCRIPT_INSTALLERS_REQUIRING_SUDO.has(app.id))) {
        blocks.push(
`if [ "$EUID" -ne 0 ] && command -v sudo >/dev/null 2>&1; then
    info "Caching sudo credentials..."
    sudo -v || exit 1
    while true; do sudo -n true; sleep 60; kill -0 "$$" || exit; done 2>/dev/null &
fi`
        );
    }

    if (npmPkgs.length > 0) {
        const npmLines = npmPkgs.map(({ app, pkg }) => {
            const safeName = escapeShellString(app.name);
            const safePkg = escapeShellString(pkg);
            return [
                '    CURRENT=$((CURRENT + 1))',
                `    if with_retry npm install -g "${safePkg}"; then`,
                `        success "${safeName}"`,
                `        SUCCEEDED+=("${safeName}")`,
                '    else',
                `        error "${safeName}"`,
                `        FAILED+=("${safeName}")`,
                '    fi',
            ].join('\n');
        }).join('\n');

        const skipLines = npmPkgs.map(({ app }) => {
            const safeName = escapeShellString(app.name);
            return `    CURRENT=$((CURRENT + 1))\n    skip "${safeName}" "npm not installed"\n    SKIPPED+=("${safeName}")`;
        }).join('\n');

        blocks.push(
`if ! command -v npm >/dev/null 2>&1; then
    for node_dir in "$HOME/.volta/bin" "$HOME/.fnm/current/bin" "$HOME/.local/share/fnm/current/bin" "$HOME/.asdf/shims" "$HOME/.mise/shims"; do
        if [ -x "$node_dir/npm" ]; then
            export PATH="$PATH:$node_dir"
            break
        fi
    done
    if ! command -v npm >/dev/null 2>&1 && [ -d "$HOME/.nvm/versions/node" ]; then
        nvm_bin=""
        for candidate in "$HOME/.nvm/versions/node"/*/bin; do
            [ -x "$candidate/npm" ] && nvm_bin="$candidate"
        done
        [ -n "$nvm_bin" ] && export PATH="$PATH:$nvm_bin"
    fi
fi
if command -v npm >/dev/null 2>&1; then
    info "Installing global npm packages..."
${npmLines}
else
    warn "npm is not installed; skipping npm packages."
${skipLines}
fi`
        );
    }

    if (scriptPkgs.length > 0) {
        const scriptLines = scriptPkgs.map(({ app, pkg }) => {
            const safeName = escapeShellString(app.name);
            return [
                'CURRENT=$((CURRENT + 1))',
                `info "Running installer for ${safeName}..."`,
                `if ( ${pkg} ); then`,
                `    success "${safeName}"`,
                `    SUCCEEDED+=("${safeName}")`,
                'else',
                `    error "${safeName}"`,
                `    FAILED+=("${safeName}")`,
                'fi',
            ].join('\n');
        }).join('\n');

        blocks.push(scriptLines);
    }

    return blocks.join('\n\n') + '\n';
}

export function generateAsciiHeader(distroName: string, pkgCount: number): string {
    const date = new Date().toISOString().split('T')[0];
    return `#!/bin/bash
#
#  ████████╗██╗   ██╗██╗  ██╗███╗   ███╗ █████╗ ████████╗███████╗
#  ╚══██╔══╝██║   ██║╚██╗██╔╝████╗ ████║██╔══██╗╚══██╔══╝██╔════╝
#     ██║   ██║   ██║ ╚███╔╝ ██╔████╔██║███████║   ██║   █████╗
#     ██║   ██║   ██║ ██╔██╗ ██║╚██╔╝██║██╔══██║   ██║   ██╔══╝
#     ██║   ╚██████╔╝██╔╝ ██╗██║ ╚═╝ ██║██║  ██║   ██║   ███████╗
#     ╚═╝    ╚═════╝ ╚═╝  ╚═╝╚═╝     ╚═╝╚═╝  ╚═╝   ╚═╝   ╚══════╝
#
#  Linux App Installer
#  https://github.com/abusoww/tuxmate
#
#  Distribution: ${distroName}
#  Packages: ${pkgCount}
#  Generated: ${date}
#
# ---------------------------------------------------------------------------

set -euo pipefail

export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:$HOME/.local/bin"
export LC_ALL=C
umask 077

`;
}

export function generateSharedUtils(distroName: string, total: number): string {
    const safeTotal = Math.max(total, 1);
    return `# ---------------------------------------------------------------------------
#  Logging & Colors
# ---------------------------------------------------------------------------

LOG="/tmp/tuxmate-${distroName.toLowerCase().replace(/\s+/g, '-')}-$(date +%Y%m%d-%H%M%S).log"
exec 3>&1
exec > "$LOG" 2>&1

if [ -t 3 ]; then
    RED='\\033[0;31m' GREEN='\\033[0;32m' YELLOW='\\033[1;33m'
    BLUE='\\033[0;34m' CYAN='\\033[0;36m' BOLD='\\033[1m' DIM='\\033[2m' NC='\\033[0m'
else
    RED='' GREEN='' YELLOW='' BLUE='' CYAN='' BOLD='' DIM='' NC=''
fi

info()    { echo -e "\${BLUE}::\${NC} $1" >&3; echo ":: $1"; }
success() {
    if [ -n "\${2:-}" ]; then
        echo -e "\${GREEN}[+]\${NC} $1 \${DIM}(\$2)\${NC}" >&3
        echo "[+] $1 (\$2)"
    else
        echo -e "\${GREEN}[+]\${NC} $1" >&3
        echo "[+] $1"
    fi
}
warn()    { echo -e "\${YELLOW}[!]\${NC} $1" >&3; echo "[!] $1"; }
error()   { echo -e "\${RED}[x]\${NC} $1" >&3; echo "[x] $1" >&2; }
skip()    {
    local reason="\${2:-already installed}"
    echo -e "\${DIM}[-]\${NC} $1 \${DIM}(\$reason)\${NC}" >&3
    echo "[-] $1 (\$reason)"
}

trap 'printf "\\n" >&3; warn "Cancelled by user"; print_summary; exit 130' INT

TOTAL=${total}
SAFE_TOTAL=${safeTotal}
CURRENT=0
FAILED=()
SUCCEEDED=()
SKIPPED=()
START_TIME=$(date +%s)

animate_progress() {
    local name=$1 pid=$2
    local start=$(date +%s)
    local spinstr='|/-\\'
    local spin_idx=0

    while kill -0 $pid 2>/dev/null; do
        local elapsed=$(($(date +%s) - start))
        local percent=$((CURRENT * 100 / SAFE_TOTAL))
        local filled=$((percent / 5))
        local empty=$((20 - filled))

        local hash="####################"
        local dash="--------------------"
        local bar="\${CYAN}\${hash:0:filled}\${NC}\${dash:0:empty}"
        local spin_char="\${spinstr:$spin_idx:1}"
        spin_idx=$(( (spin_idx + 1) % 4 ))

        printf "\\r\\033[K[%b] %3d%% (%d/%d) \${BOLD}%s\${NC} [%c] %ds" "$bar" "$percent" "$CURRENT" "$TOTAL" "$name" "$spin_char" "$elapsed" >&3

        sleep 0.1
    done
    wait $pid
    return $?
}

with_retry() {
    local attempt=1 max=3 delay=5
    while [ $attempt -le $max ]; do
        echo "=== Executing (Attempt $attempt/$max): $* ==="
        if "$@"; then return 0; fi
        echo "=== Command failed ==="
        if [ $attempt -lt $max ]; then
            echo "Retrying in \${delay}s..."
            sleep $delay
            delay=$((delay * 2))
        fi
        attempt=$((attempt + 1))
    done
    return 1
}

wait_for_lock() {
    local file=$1 timeout=60 elapsed=0
    while [ -f "$file" ] || fuser "$file" >/dev/null 2>&1; do
        if [ $elapsed -ge $timeout ]; then
            error "Lock timeout after \${timeout}s: $file"
            exit 1
        fi
        warn "Waiting for lock: $file"
        sleep 2
        elapsed=$((elapsed + 2))
    done
}

print_summary() {
    local end_time=$(date +%s)
    local duration=$((end_time - START_TIME))
    local mins=$((duration / 60))
    local secs=$((duration % 60))

    echo >&3
    echo "---------------------------------------------------------------------------" >&3
    local installed=\${#SUCCEEDED[@]}
    local skipped_count=\${#SKIPPED[@]}
    local failed_count=\${#FAILED[@]}

    if [ $failed_count -eq 0 ]; then
        if [ $skipped_count -gt 0 ]; then
            echo -e "\${GREEN}[+]\${NC} Done: $installed installed, $skipped_count already present \${DIM}(\${mins}m \${secs}s)\${NC}" >&3
        else
            echo -e "\${GREEN}[+]\${NC} All $TOTAL packages installed \${DIM}(\${mins}m \${secs}s)\${NC}" >&3
        fi
    else
        echo -e "\${YELLOW}[!]\${NC} $installed installed, $skipped_count skipped, $failed_count failed \${DIM}(\${mins}m \${secs}s)\${NC}" >&3
        echo >&3
        echo -e "\${RED}Failed:\${NC}" >&3
        for pkg in "\${FAILED[@]}"; do
            echo "  - $pkg" >&3
        done
    fi
    echo "---------------------------------------------------------------------------" >&3
    echo -e "\${DIM}Log: $LOG\${NC}" >&3
}

`;
}
