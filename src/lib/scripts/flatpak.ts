import { FLATHUB_REPO_URL, generateAsciiHeader, generateSharedUtils, escapeShellString, type PackageInfo } from './shared';

export function generateFlatpakScript(packages: PackageInfo[], totalCount = packages.length): string {
    return generateAsciiHeader('Flatpak', totalCount) + generateSharedUtils('flatpak', totalCount) + `
is_installed() { flatpak info "$1" &>/dev/null; }

install_pkg() {
    local name=$1 appid=$2
    CURRENT=$((CURRENT + 1))

    if is_installed "$appid"; then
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

# ---------------------------------------------------------------------------

[ "$EUID" -eq 0 ] && { error "Do not run as root (Flatpak installs to your user profile)."; exit 1; }

command -v flatpak &>/dev/null || {
    error "Flatpak not installed"
    info "Install: sudo apt/dnf/pacman install flatpak"
    exit 1
}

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
info "Installing $TOTAL packages"
echo >&3

${packages.map(({ app, pkg }) => `install_pkg "${escapeShellString(app.name)}" "${escapeShellString(pkg)}"`).join('\n')}

print_summary
echo >&3
info "Restart session for new apps to appear in menu."
`;
}
