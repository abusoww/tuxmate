import { generateAsciiHeader, generateSharedUtils, escapeShellString, type PackageInfo } from './shared';

export function generateOpenSUSEScript(packages: PackageInfo[], totalCount = packages.length): string {
    return generateAsciiHeader('openSUSE', totalCount) + generateSharedUtils('opensuse', totalCount) + `
is_installed() { rpm -q --whatprovides "$1" &>/dev/null; }

zypper_install() {
    local pkg=$1 rc=0
    sudo zypper --non-interactive install --auto-agree-with-licenses "$pkg" </dev/null || rc=$?
    case "$rc" in
        0|102|103) return 0 ;;
        106) is_installed "$pkg" ;;
        *) return "$rc" ;;
    esac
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

    with_retry zypper_install "$pkg" &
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
command -v zypper &>/dev/null || { error "zypper not found"; exit 1; }

start_sudo_keepalive

if [ -f /run/zypp.pid ]; then
    wait_for_lock /run/zypp.pid
elif [ -f /var/run/zypp.pid ]; then
    wait_for_lock /var/run/zypp.pid
fi

info "Refreshing repositories..."
with_retry sudo zypper --non-interactive refresh </dev/null &
if animate_progress "Refreshing..." $!; then
    printf "\\r\\033[K" >&3
    success "Refreshed"
else
    printf "\\r\\033[K" >&3
    warn "Refresh failed, continuing..."
fi

echo >&3
info "Installing $TOTAL packages"
echo >&3

${packages.map(({ app, pkg }) => `install_pkg "${escapeShellString(app.name)}" "${escapeShellString(pkg)}"`).join('\n')}

print_summary
`;
}
