import { generateAsciiHeader, generateSharedUtils, escapeShellString, type PackageInfo } from './shared';
import { isAurPackage } from '../aur';

export function generateArchScript(packages: PackageInfo[], helper: 'yay' | 'paru' = 'yay', totalCount = packages.length): string {
    const aurPackages = packages.filter(p => isAurPackage(p.pkg));
    const officialPackages = packages.filter(p => !isAurPackage(p.pkg));

    return generateAsciiHeader('Arch Linux', totalCount) + generateSharedUtils('arch', totalCount) + `
is_installed() { pacman -Qi "$1" &>/dev/null; }

install_pkg() {
    local name=$1 pkg=$2 cmd=$3
    CURRENT=$((CURRENT + 1))

    if is_installed "$pkg"; then
        skip "$name"
        SKIPPED+=("$name")
        return 0
    fi

    local start
    start=$(date +%s)

${aurPackages.length > 0 ? `    if [ "$cmd" = "paru" ]; then
        with_retry paru -S --needed --noconfirm --skipreview "$pkg" </dev/null &
    elif [ "$cmd" = "yay" ]; then
        with_retry yay -S --needed --noconfirm --answerdiff=None --answerclean=None --answeredit=None "$pkg" </dev/null &
    else
        with_retry $cmd -S --needed --noconfirm "$pkg" </dev/null &
    fi` : `    with_retry $cmd -S --needed --noconfirm "$pkg" </dev/null &`}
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

# ---------------------------------------------------------------------------

[ "$EUID" -eq 0 ] && { error "Do not run as root."; exit 1; }

start_sudo_keepalive

wait_for_lock /var/lib/pacman/db.lck

info "Syncing databases and upgrading system..."
with_retry sudo pacman -Syu --noconfirm </dev/null &
if animate_progress "Upgrading..." $!; then
    printf "\\r\\033[K" >&3
    success "System up to date"
else
    printf "\\r\\033[K" >&3
    error "System upgrade failed; aborting to avoid a partial upgrade."
    exit 1
fi

${aurPackages.length > 0 ? `
AUR_HELPER="${helper}"
if ! command -v "$AUR_HELPER" &>/dev/null; then
    for candidate in paru yay; do
        if command -v "$candidate" &>/dev/null; then
            AUR_HELPER="$candidate"
            info "Using installed AUR helper: $AUR_HELPER"
            break
        fi
    done
fi

if ! command -v "$AUR_HELPER" &>/dev/null; then
    warn "$AUR_HELPER not found, installing \${AUR_HELPER}-bin for AUR packages..."
    if ! with_retry sudo pacman -S --needed --noconfirm git base-devel </dev/null; then
        error "Failed to install git/base-devel for $AUR_HELPER (see $LOG)"
        exit 1
    fi
    tmp=$(mktemp -d)
    CLEANUP_PATHS+=("$tmp")
    if ! with_retry git clone "https://aur.archlinux.org/\${AUR_HELPER}-bin.git" "$tmp/\${AUR_HELPER}-bin"; then
        error "Failed to clone \${AUR_HELPER}-bin from AUR (see $LOG)"
        exit 1
    fi
    if ! (cd "$tmp/\${AUR_HELPER}-bin" && makepkg -si --noconfirm </dev/null); then
        error "Failed to build/install \${AUR_HELPER}-bin (see $LOG)"
        exit 1
    fi
    command -v "$AUR_HELPER" &>/dev/null && success "$AUR_HELPER ready" || { error "Failed to install $AUR_HELPER (see $LOG)"; exit 1; }
fi
` : ''}
echo >&3
info "Installing $TOTAL packages"
echo >&3

${officialPackages.map(({ app, pkg }) => `install_pkg "${escapeShellString(app.name)}" "${escapeShellString(pkg)}" "sudo pacman"`).join('\n')}
${aurPackages.length > 0 ? `
if command -v "$AUR_HELPER" &>/dev/null; then
${aurPackages.map(({ app, pkg }) => `    install_pkg "${escapeShellString(app.name)}" "${escapeShellString(pkg)}" "$AUR_HELPER"`).join('\n')}
fi
` : ''}
print_summary
`;
}
