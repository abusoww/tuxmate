import { generateAsciiHeader, generateSharedUtils, escapeShellString, type PackageInfo } from './shared';

export function generateVoidScript(packages: PackageInfo[], totalCount = packages.length): string {
    return generateAsciiHeader('Void', totalCount) + generateSharedUtils('void', totalCount) + `
is_installed() { xbps-query "$1" &>/dev/null; }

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

    with_retry sudo xbps-install -y "$pkg" </dev/null &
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
command -v xbps-install &>/dev/null || { error "xbps-install not found"; exit 1; }
command -v xbps-query &>/dev/null || { error "xbps-query not found"; exit 1; }

start_sudo_keepalive

info "Syncing & upgrading system..."
# Update xbps itself first so full upgrade never stops with exit 16 (xbps self-update required).
(with_retry sudo xbps-install -Sy -u xbps </dev/null && with_retry sudo xbps-install -Syu </dev/null) &
if animate_progress "Syncing..." $!; then
    printf "\\r\\033[K" >&3
    success "System synced & upgraded"
else
    printf "\\r\\033[K" >&3
    error "xbps sync/upgrade failed — aborting to avoid partial upgrade (see $LOG)"
    exit 1
fi

echo >&3
info "Installing $TOTAL packages"
echo >&3

${packages.map(({ app, pkg }) => `install_pkg "${escapeShellString(app.name)}" "${escapeShellString(pkg)}"`).join('\n')}

print_summary
`;
}
