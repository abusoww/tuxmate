import { isChimeraUserPackage } from '../chimeraUser';
import { generateAsciiHeader, generateSharedUtils, generateChimeraPrivHelpers, escapeShellString, type PackageInfo } from './shared';

export function generateChimeraScript(packages: PackageInfo[], totalCount = packages.length): string {
    const needsUserRepo = packages.some(({ pkg }) => isChimeraUserPackage(pkg));
    const userRepoBlock = needsUserRepo
        ? `
if ! is_installed chimera-repo-user; then
    info "Enabling Chimera user repository..."
    if chimera_run "Enabling user repo..." "$ELEVATE" apk add chimera-repo-user; then
        success "Chimera user repository enabled"
    else
        error "Failed to enable chimera-repo-user (see $LOG)"
        exit 1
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

    local start
    start=$(date +%s)

    if [ "$DOAS_PERSIST" -eq 0 ] && [ "$ELEVATE" = "doas" ]; then
        info "Installing $name..."
    fi

    if chimera_run "$name" "$ELEVATE" apk add "$pkg"; then
        local elapsed=$(($(date +%s) - start))
        success "$name" "\${elapsed}s"
        SUCCEEDED+=("$name")
    else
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
if chimera_run "Updating..." "$ELEVATE" apk update; then
    success "Indexes updated"
else
    warn "Index update failed, continuing..."
fi

echo >&3
info "Installing $TOTAL packages"
echo >&3

${packages.map(({ app, pkg }) => `install_pkg "${escapeShellString(app.name)}" "${escapeShellString(pkg)}"`).join('\n')}

print_summary
`;
}
