import { isChimeraUserPackage } from '../chimeraUser';
import { generateAsciiHeader, generateSharedUtils, escapeShellString, type PackageInfo } from './shared';

export function generateChimeraScript(packages: PackageInfo[], totalCount = packages.length): string {
    const needsUserRepo = packages.some(({ pkg }) => isChimeraUserPackage(pkg));
    const userRepoBlock = needsUserRepo
        ? `
if ! is_installed chimera-repo-user; then
    info "Enabling Chimera user repository..."
    with_retry "$ELEVATE" apk add chimera-repo-user </dev/null &
    if animate_progress "Enabling user repo..." $!; then
        printf "\\r\\033[K" >&3
        success "Chimera user repository enabled"
    else
        printf "\\r\\033[K" >&3
        error "Failed to enable chimera-repo-user (see $LOG)"
        exit 1
    fi
fi
`
        : '';

    return generateAsciiHeader('Chimera', totalCount) + generateSharedUtils('chimera', totalCount) + `
is_installed() { apk info -e "$1" &>/dev/null; }

install_pkg() {
    local name=$1 pkg=$2
    CURRENT=$((CURRENT + 1))

    if is_installed "$pkg"; then
        skip "$name"
        SKIPPED+=("$name")
        return 0
    fi

    local start=$(date +%s)

    with_retry "$ELEVATE" apk add "$pkg" </dev/null &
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
command -v apk &>/dev/null || { error "apk not found"; exit 1; }

if command -v doas &>/dev/null; then
    ELEVATE="doas"
    info "Authenticating with doas..."
    doas true </dev/tty >&3 2>&3 || { error "doas authentication failed"; exit 1; }
elif command -v sudo &>/dev/null; then
    ELEVATE="sudo"
    start_sudo_keepalive
else
    error "Neither doas nor sudo found"
    exit 1
fi
${userRepoBlock}
info "Updating package indexes..."
with_retry "$ELEVATE" apk update </dev/null &
if animate_progress "Updating..." $!; then
    printf "\\r\\033[K" >&3
    success "Indexes updated"
else
    printf "\\r\\033[K" >&3
    warn "Index update failed, continuing..."
fi

echo >&3
info "Installing $TOTAL packages"
echo >&3

${packages.map(({ app, pkg }) => `install_pkg "${escapeShellString(app.name)}" "${escapeShellString(pkg)}"`).join('\n')}

print_summary
`;
}
