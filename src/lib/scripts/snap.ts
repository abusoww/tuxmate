import { generateAsciiHeader, generateSharedUtils, escapeShellString, type PackageInfo } from './shared';

export function generateSnapScript(packages: PackageInfo[], totalCount = packages.length): string {
    const needsClassicLink = packages.some(({ pkg }) => /(?:^|\s)--classic(?:\s|$)/.test(pkg));
    const classicLinkBlock = needsClassicLink
        ? `
if [ ! -e /snap ] && [ -d /var/lib/snapd/snap ]; then
    info "Linking /snap for classic snaps..."
    if ! sudo ln -sfn /var/lib/snapd/snap /snap; then
        error "Failed to link /snap (see $LOG)"
        exit 1
    fi
    success "Linked /snap -> /var/lib/snapd/snap"
fi
`
        : '';

    return generateAsciiHeader('Snap', totalCount) + generateSharedUtils('snap', totalCount) + `
is_installed() {
    local snap_name
    snap_name=$(echo "$1" | awk '{print $1}')
    snap list "$snap_name" &>/dev/null
}

install_pkg() {
    local name=$1 pkg=$2
    CURRENT=$((CURRENT + 1))

    if is_installed "$pkg"; then
        skip "$name"
        SKIPPED+=("$name")
        return 0
    fi

    local start
    start=$(date +%s)

    with_retry sudo snap install $pkg </dev/null &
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

command -v snap &>/dev/null || {
    error "Snap not installed"
    info "Install: sudo apt/dnf/pacman install snapd"
    exit 1
}

start_sudo_keepalive

if command -v systemctl &>/dev/null && ! systemctl is-active --quiet snapd; then
    info "Starting snapd..."
    if ! sudo systemctl enable --now snapd.socket || ! sudo systemctl start snapd; then
        error "Failed to start snapd (see $LOG)"
        exit 1
    fi
    sudo snap wait system seed.loaded || true
    printf "\\r\\033[K" >&3
    success "snapd started"
fi
${classicLinkBlock}
echo >&3
info "Installing $TOTAL packages"
echo >&3

${packages.map(({ app, pkg }) => `install_pkg "${escapeShellString(app.name)}" "${escapeShellString(pkg)}"`).join('\n')}

print_summary
`;
}
