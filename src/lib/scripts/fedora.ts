import { generateAsciiHeader, generateSharedUtils, escapeShellString, type PackageInfo } from './shared';
import { isRpmFusionPackage } from '../rpmFusion';

export function generateFedoraScript(packages: PackageInfo[], totalCount = packages.length): string {
    const needsRpmFusion = packages.some(p => isRpmFusionPackage(p.pkg));

    const rpmFusionSetup = needsRpmFusion ? `
if ! rpm -q rpmfusion-free-release &>/dev/null || ! rpm -q rpmfusion-nonfree-release &>/dev/null; then
    info "Enabling RPM Fusion (free & nonfree) repositories..."
    fedora_ver=$(rpm -E %fedora)
    if with_retry sudo dnf install -y \\
        "https://mirrors.rpmfusion.org/free/fedora/rpmfusion-free-release-\${fedora_ver}.noarch.rpm" \\
        "https://mirrors.rpmfusion.org/nonfree/fedora/rpmfusion-nonfree-release-\${fedora_ver}.noarch.rpm"; then
        success "RPM Fusion enabled"
    else
        error "Failed to enable RPM Fusion"
        exit 1
    fi
fi
` : '';

    return generateAsciiHeader('Fedora', totalCount) + generateSharedUtils('fedora', totalCount) + `
is_installed() { rpm -q "$1" &>/dev/null; }

install_pkg() {
    local name=$1 pkg=$2
    CURRENT=$((CURRENT + 1))

    if is_installed "$pkg"; then
        skip "$name"
        SKIPPED+=("$name")
        return 0
    fi

    local start=$(date +%s)
    local dnf_flags="-y"
    [ "$pkg" = "ffmpeg" ] && dnf_flags="-y --allowerasing"

    with_retry sudo dnf install $dnf_flags "$pkg" &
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
command -v dnf &>/dev/null || { error "dnf not found"; exit 1; }

info "Caching sudo credentials..."
sudo -v || exit 1
while true; do sudo -n true; sleep 60; kill -0 "$$" || exit; done 2>/dev/null &
${rpmFusionSetup}
echo >&3
info "Installing $TOTAL packages"
echo >&3

${packages.map(({ app, pkg }) => `install_pkg "${escapeShellString(app.name)}" "${pkg}"`).join('\n')}

print_summary
`;
}
