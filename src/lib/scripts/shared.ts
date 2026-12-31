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
        .replace(/`/g, '\\`');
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

export function getNativeFlatpakInstallCmd(distroId: DistroId, syncSystem = true): string {
    switch (distroId) {
        case 'ubuntu':
        case 'debian':
            return 'sudo apt-get update && sudo apt-get install -y flatpak';
        case 'arch':
            return syncSystem
                ? 'sudo pacman -Syu --needed --noconfirm flatpak'
                : 'sudo pacman -S --needed --noconfirm flatpak';
        case 'fedora':
            return 'sudo dnf install -y flatpak';
        case 'opensuse':
            return 'sudo zypper install -y flatpak';
        case 'void':
            return syncSystem
                ? 'sudo xbps-install -Sy -u xbps && sudo xbps-install -Syu && sudo xbps-install -y flatpak'
                : 'sudo xbps-install -y flatpak';
        case 'chimera':
            return 'doas apk add flatpak';
        default:
            return 'sudo apt-get install -y flatpak';
    }
}

export function generateChimeraPrivHelpers(): string {
    return `ELEVATE="\${ELEVATE:-}"
DOAS_PERSIST="\${DOAS_PERSIST:-1}"

init_chimera_priv() {
    [ -n "$ELEVATE" ] && return 0
    if command -v doas >/dev/null 2>&1; then
        ELEVATE="doas"
        info "Authenticating with doas..."
        if has_tty; then
            doas true </dev/tty >&3 2>&3 || { error "doas authentication failed"; exit 1; }
        else
            doas true >&3 2>&3 || { error "doas authentication failed"; exit 1; }
        fi
        if doas -n true 2>/dev/null; then
            DOAS_PERSIST=1
            PRIV_ELEVATE="doas"
        else
            DOAS_PERSIST=0
            warn "doas persist is not enabled in /etc/doas.conf; running apk in foreground."
        fi
    elif command -v sudo >/dev/null 2>&1; then
        ELEVATE="sudo"
        DOAS_PERSIST=1
        start_sudo_keepalive
    else
        error "Neither doas nor sudo found"
        exit 1
    fi
}

# Run privileged commands from the main shell so OpenDoas getppid()-bound persist tokens stay valid.
chimera_run() {
    local label=$1
    shift
    if [ "$DOAS_PERSIST" -eq 0 ] && [ "$ELEVATE" = "doas" ]; then
        if has_tty; then
            with_retry "$@" </dev/tty >&3 2>&3
        else
            with_retry "$@" >&3 2>&3
        fi
        return $?
    fi

    local attempt=1 max=3 delay=5
    while [ $attempt -le $max ]; do
        [ "$ELEVATE" = "doas" ] && { doas -n true 2>/dev/null || true; }
        echo "=== Executing (Attempt $attempt/$max): $* ==="
        "$@" </dev/null &
        local pid=$!
        if animate_progress "$label" "$pid"; then
            printf "\\r\\033[K" >&3
            return 0
        fi
        printf "\\r\\033[K" >&3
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
`;
}

export function generateFlatpakFallbackScript(
    packages: PackageInfo[],
    distroId: DistroId,
    needsSudoAuth = false
): string {
    if (packages.length === 0) return '';

    const opensuseHelper =
        distroId === 'opensuse'
            ? `opensuse_install_flatpak() {
    ${needsSudoAuth ? 'if [ -f /run/zypp.pid ]; then wait_for_lock /run/zypp.pid; elif [ -f /var/run/zypp.pid ]; then wait_for_lock /var/run/zypp.pid; fi\n    ' : ''}local rc=0
    sudo zypper --non-interactive install --auto-agree-with-licenses flatpak </dev/null || rc=$?
    case "$rc" in
        0|102|103) return 0 ;;
        106) rpm -q --whatprovides flatpak &>/dev/null ;;
        *) return "$rc" ;;
    esac
}
`
            : '';

    const chimeraHelper = distroId === 'chimera' && needsSudoAuth ? generateChimeraPrivHelpers() : '';

    const installFlatpakCondition =
        distroId === 'ubuntu' || distroId === 'debian'
            ? 'with_retry sudo env DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=a apt-get -o DPkg::Lock::Timeout=60 update -qq </dev/null && with_retry sudo env DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=a apt-get -o DPkg::Lock::Timeout=60 -o Dpkg::Options::="--force-confdef" -o Dpkg::Options::="--force-confold" install -y flatpak </dev/null'
            : distroId === 'arch'
                ? (needsSudoAuth
                    ? 'wait_for_lock /var/lib/pacman/db.lck && with_retry sudo pacman -Syu --needed --noconfirm flatpak </dev/null'
                    : 'with_retry sudo pacman -S --needed --noconfirm flatpak </dev/null')
                : distroId === 'fedora'
                    ? 'with_retry sudo dnf install -y flatpak </dev/null'
                    : distroId === 'void'
                        ? (needsSudoAuth
                            ? 'with_retry sudo xbps-install -Sy -u xbps </dev/null && with_retry sudo xbps-install -Syu </dev/null && with_retry sudo xbps-install -y flatpak </dev/null'
                            : 'with_retry sudo xbps-install -y flatpak </dev/null')
                        : distroId === 'chimera'
                            ? '{ if [ "${DOAS_PERSIST:-1}" -eq 0 ] && [ "${ELEVATE:-doas}" = "doas" ]; then if has_tty; then with_retry "${ELEVATE:-doas}" apk add flatpak </dev/tty >&3 2>&3; else with_retry "${ELEVATE:-doas}" apk add flatpak >&3 2>&3; fi; else with_retry "${ELEVATE:-doas}" apk add flatpak </dev/null; fi; }'
                            : 'with_retry opensuse_install_flatpak';

    const rootGuardLine = needsSudoAuth
        ? '[ "$EUID" -eq 0 ] && { error "Do not run as root (Flatpak installs to your user profile)."; exit 1; }\n\n'
        : '';

    const ensureSudoLine = needsSudoAuth
        ? (distroId === 'chimera'
            ? '    init_chimera_priv\n'
            : '    start_sudo_keepalive\n')
        : '';

    const installCalls = packages
        .map(({ app, pkg }) => `install_flatpak_fallback "${escapeShellString(app.name)}" "${escapeShellString(pkg)}"`)
        .join('\n');

    return `# Flatpak fallback packages
${chimeraHelper}${opensuseHelper}install_flatpak_fallback() {
    local name=$1 appid=$2
    CURRENT=$((CURRENT + 1))

    if flatpak info "$appid" &>/dev/null; then
        skip "$name"
        SKIPPED+=("$name")
        return 0
    fi

    local start
    start=$(date +%s)
    with_retry flatpak install --user -y --noninteractive flathub "$appid" </dev/null &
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

${rootGuardLine}if ! command -v flatpak >/dev/null 2>&1; then
${ensureSudoLine}    info "Installing Flatpak for fallback apps..."
    if ${installFlatpakCondition}; then
        success "Flatpak installed"
    else
        error "Failed to install Flatpak (see $LOG)"
        exit 1
    fi
fi

if ! flatpak remotes --user --columns=name 2>/dev/null | grep -Fx flathub >/dev/null; then
    info "Adding Flathub user repository..."
    if with_retry flatpak remote-add --user --if-not-exists flathub "${FLATHUB_REPO_URL}" </dev/null; then
        success "Flathub added"
    else
        error "Failed to add Flathub repository (see $LOG)"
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
    start_sudo_keepalive
fi`
        );
    }

    if (npmPkgs.length > 0) {
        const npmLines = npmPkgs.map(({ app, pkg }) => {
            const safeName = escapeShellString(app.name);
            const safePkg = escapeShellString(pkg);
            return [
                '    CURRENT=$((CURRENT + 1))',
                `    if with_retry npm_global_install "${safePkg}"; then`,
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
    for node_dir in "$HOME/.volta/bin" "$HOME/.local/share/fnm/aliases/default/bin" "$HOME/.fnm/aliases/default/bin" "$HOME/.asdf/shims" "$HOME/.mise/shims" "/snap/bin" "/home/linuxbrew/.linuxbrew/bin" "$HOME/.linuxbrew/bin"; do
        if [ -x "$node_dir/npm" ]; then
            export PATH="$node_dir:$PATH"
            break
        fi
    done
    if ! command -v npm >/dev/null 2>&1 && [ -d "$HOME/.nvm/versions/node" ]; then
        nvm_bin=""
        if [ -r "$HOME/.nvm/alias/default" ]; then
            nvm_def=$(tr -d '[:space:]' < "$HOME/.nvm/alias/default" 2>/dev/null || true)
            if [ -n "$nvm_def" ] && [ -x "$HOME/.nvm/versions/node/$nvm_def/bin/npm" ]; then
                nvm_bin="$HOME/.nvm/versions/node/$nvm_def/bin"
            elif [ -n "$nvm_def" ] && [ -x "$HOME/.nvm/versions/node/v$nvm_def/bin/npm" ]; then
                nvm_bin="$HOME/.nvm/versions/node/v$nvm_def/bin"
            fi
        fi
        if [ -z "$nvm_bin" ]; then
            nvm_list=$(printf '%s\\n' "$HOME/.nvm/versions/node"/*/bin)
            if printf '' | LC_ALL=C sort -V >/dev/null 2>&1; then
                nvm_list=$(printf '%s\\n' "$nvm_list" | LC_ALL=C sort -V)
            fi
            while IFS= read -r candidate; do
                if [ -x "$candidate/npm" ]; then
                    nvm_bin="$candidate"
                fi
            done <<< "$nvm_list"
        fi
        [ -n "$nvm_bin" ] && export PATH="$nvm_bin:$PATH"
    fi
fi
if command -v npm >/dev/null 2>&1; then
    npm_prefix=$(npm prefix -g 2>/dev/null || true)
    if [ -n "$npm_prefix" ] && [ -w "$npm_prefix" ]; then
        npm_global_install() { npm install -g "$1" </dev/null; }
    else
        mkdir -p "$HOME/.local"
        npm_global_install() { npm install -g --prefix "$HOME/.local" "$1" </dev/null; }
    fi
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
    const isChimera = distroName.toLowerCase().includes('chimera');
    const shebangAndBootstrap = isChimera
        ? `#!/bin/sh
# Chimera Linux ships FreeBSD ash (/bin/sh) without bash by default; re-exec under bash if present.
if [ -z "\${BASH_VERSION:-}" ]; then
    if command -v bash >/dev/null 2>&1 && [ -f "$0" ]; then
        exec bash "$0" "$@"
    fi
    printf 'Error: bash is required to run this script on Chimera Linux.\\nInstall it first with: doas apk add bash\\n' >&2
    exit 1
fi`
        : '#!/usr/bin/env bash';
    return `${shebangAndBootstrap}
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
unset LC_ALL
export LANG="\${LANG:-C.UTF-8}"
export LC_MESSAGES=C
umask 022

`;
}

export function generateSharedUtils(distroName: string, total: number): string {
    const safeTotal = Math.max(total, 1);
    const distroSlug = distroName.toLowerCase().replace(/\s+/g, '-');
    return `# ---------------------------------------------------------------------------
#  Logging & Colors
# ---------------------------------------------------------------------------

LOG=$(mktemp "/tmp/tuxmate-${distroSlug}.XXXXXX")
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

TOTAL=${total}
SAFE_TOTAL=${safeTotal}
CURRENT=0
FAILED=()
SUCCEEDED=()
SKIPPED=()
CLEANUP_PATHS=()
SUDO_KEEPALIVE_PID=""
PRIV_ELEVATE=""
ACTIVE_BG_PID=""
CANCELLED=0
START_TIME=$(date +%s)

has_tty() {
    ( : </dev/tty ) 2>/dev/null
}

start_sudo_keepalive() {
    [ -n "$SUDO_KEEPALIVE_PID" ] && return 0
    command -v sudo >/dev/null 2>&1 || { error "sudo not found. Install sudo first."; exit 1; }
    info "Caching sudo credentials..."
    if has_tty; then
        sudo -v </dev/tty >&3 2>&3 || { error "sudo authentication failed"; exit 1; }
    else
        sudo -v >&3 2>&3 || { error "sudo authentication failed"; exit 1; }
    fi
    PRIV_ELEVATE="sudo"
    # Close FD 3 in keepalive subshell so pipelines/SSH never block on exit
    (
        while true; do
            sudo -n true 2>/dev/null || exit 0
            sleep 60 &
            wait $! || exit 0
            kill -0 "$$" 2>/dev/null || exit 0
        done
    ) >/dev/null 2>&1 3>&- &
    SUDO_KEEPALIVE_PID=$!
}

cleanup() {
    if [ -n "$ACTIVE_BG_PID" ] && kill -0 "$ACTIVE_BG_PID" 2>/dev/null; then
        if [ "$PRIV_ELEVATE" = "sudo" ]; then
            sudo -n pkill -TERM -P "$ACTIVE_BG_PID" 2>/dev/null || true
        elif [ "$PRIV_ELEVATE" = "doas" ]; then
            doas -n pkill -TERM -P "$ACTIVE_BG_PID" 2>/dev/null || true
        fi
        pkill -TERM -P "$ACTIVE_BG_PID" 2>/dev/null || true
        kill -TERM "$ACTIVE_BG_PID" 2>/dev/null || true
        wait "$ACTIVE_BG_PID" 2>/dev/null || true
    fi
    ACTIVE_BG_PID=""

    if [ -n "$SUDO_KEEPALIVE_PID" ] && kill -0 "$SUDO_KEEPALIVE_PID" 2>/dev/null; then
        pkill -TERM -P "$SUDO_KEEPALIVE_PID" 2>/dev/null || true
        kill -TERM "$SUDO_KEEPALIVE_PID" 2>/dev/null || true
        wait "$SUDO_KEEPALIVE_PID" 2>/dev/null || true
    fi
    SUDO_KEEPALIVE_PID=""

    if [ "\${#CLEANUP_PATHS[@]}" -gt 0 ]; then
        local path
        for path in "\${CLEANUP_PATHS[@]}"; do
            [ -n "$path" ] && rm -rf "$path"
        done
        CLEANUP_PATHS=()
    fi
}

on_interrupt() {
    CANCELLED=1
    printf "\\n" >&3
    warn "Cancelled by user"
    cleanup
    print_summary
    exit 130
}

on_error() {
    local line=$1
    [ "$CANCELLED" -eq 1 ] && return 0
    printf "\\r\\033[K" >&3
    error "Unexpected error at line $line (see $LOG)"
}

trap cleanup EXIT
trap on_interrupt INT TERM
trap 'on_error $LINENO' ERR

animate_progress() {
    local name=$1 pid=$2
    ACTIVE_BG_PID=$pid
    local start
    start=$(date +%s)
    local spinstr='|/-\\'
    local spin_idx=0

    while kill -0 "$pid" 2>/dev/null; do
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
    local rc=0
    wait "$pid" || rc=$?
    ACTIVE_BG_PID=""
    return "$rc"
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
    while true; do
        local locked=0
        if [[ "$file" == *.pid ]]; then
            if [ -f "$file" ]; then
                local lock_pid
                lock_pid=$(tr -d '[:space:]' < "$file" 2>/dev/null || true)
                if [[ "$lock_pid" =~ ^[0-9]+$ ]] && { [ -d "/proc/$lock_pid" ] || kill -0 "$lock_pid" 2>/dev/null || { [ "$PRIV_ELEVATE" = "sudo" ] && sudo -n kill -0 "$lock_pid" 2>/dev/null; }; }; then
                    locked=1
                fi
            fi
        elif [ -f "$file" ] || fuser "$file" >/dev/null 2>&1; then
            locked=1
        fi
        [ "$locked" -eq 0 ] && break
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
    local end_time
    end_time=$(date +%s)
    local duration=$((end_time - START_TIME))
    local mins=$((duration / 60))
    local secs=$((duration % 60))

    echo >&3
    echo "---------------------------------------------------------------------------" >&3
    local installed=\${#SUCCEEDED[@]}
    local skipped_count=\${#SKIPPED[@]}
    local failed_count=\${#FAILED[@]}

    if [ "$CANCELLED" -eq 1 ]; then
        echo -e "\${YELLOW}[!]\${NC} Cancelled: $installed installed, $skipped_count skipped, $failed_count failed \${DIM}(\${mins}m \${secs}s)\${NC}" >&3
    elif [ $failed_count -eq 0 ]; then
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
