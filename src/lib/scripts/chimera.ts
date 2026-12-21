import { isChimeraUserPackage } from '../chimeraUser';
import { generateAsciiHeader, generateSharedUtils, generateChimeraPrivHelpers, escapeShellString, type PackageInfo } from './shared';

export function generateChimeraScript(packages: PackageInfo[], totalCount = packages.length): string {
    const needsUserRepo = packages.some(({ pkg }) => isChimeraUserPackage(pkg));
    const userRepoBlock = needsUserRepo
        ? `
if ! is_installed chimera-repo-user; then
    info "Enabling Chimera user repository..."
    if [ "$DOAS_PERSIST" -eq 0 ] && [ "$ELEVATE" = "doas" ]; then
        if { if [ -r /dev/tty ]; then with_retry "$ELEVATE" apk add chimera-repo-user </dev/tty >&3 2>&3; else with_retry "$ELEVATE" apk add chimera-repo-user >&3 2>&3; fi; }; then
            success "Chimera user repository enabled"
        else
            error "Failed to enable chimera-repo-user (see $LOG)"
            exit 1
        fi
    else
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
fi
`
        : '';

    return generateAsciiHeader('Chimera', totalCount) + generateSharedUtils('chimera', totalCount) + `
${generateChimeraPrivHelpers()}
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

    if [ "$DOAS_PERSIST" -eq 0 ] && [ "$ELEVATE" = "doas" ]; then
        info "Installing $name..."
        if { if [ -r /dev/tty ]; then with_retry "$ELEVATE" apk add "$pkg" </dev/tty >&3 2>&3; else with_retry "$ELEVATE" apk add "$pkg" >&3 2>&3; fi; }; then
            local elapsed=$(($(date +%s) - start))
            success "$name" "\${elapsed}s"
            SUCCEEDED+=("$name")
        else
            error "$name"
            FAILED+=("$name")
        fi
        return 0
    fi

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

init_chimera_priv
${userRepoBlock}
info "Updating package indexes..."
if [ "$DOAS_PERSIST" -eq 0 ] && [ "$ELEVATE" = "doas" ]; then
    if { if [ -r /dev/tty ]; then with_retry "$ELEVATE" apk update </dev/tty >&3 2>&3; else with_retry "$ELEVATE" apk update >&3 2>&3; fi; }; then
        success "Indexes updated"
    else
        warn "Index update failed, continuing..."
    fi
else
    with_retry "$ELEVATE" apk update </dev/null &
    if animate_progress "Updating..." $!; then
        printf "\\r\\033[K" >&3
        success "Indexes updated"
    else
        printf "\\r\\033[K" >&3
        warn "Index update failed, continuing..."
    fi
fi

echo >&3
info "Installing $TOTAL packages"
echo >&3

${packages.map(({ app, pkg }) => `install_pkg "${escapeShellString(app.name)}" "${escapeShellString(pkg)}"`).join('\n')}

print_summary
`;
}
