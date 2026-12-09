import { generateAsciiHeader, generateSharedUtils, escapeShellString, type PackageInfo } from './shared';

export function generateUbuntuScript(packages: PackageInfo[], totalCount = packages.length): string {
    return generateAsciiHeader('Ubuntu', totalCount) + generateSharedUtils('ubuntu', totalCount) + `
apt_noninteractive() {
    sudo env DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=a apt-get -o DPkg::Lock::Timeout=60 "$@" </dev/null
}

is_installed() { dpkg -l "$1" 2>/dev/null | grep -q "^ii"; }

install_pkg() {
    local name=$1 pkg=$2
    CURRENT=$((CURRENT + 1))

    if is_installed "$pkg"; then
        skip "$name"
        SKIPPED+=("$name")
        return 0
    fi

    local start=$(date +%s)

    with_retry apt_noninteractive install -y "$pkg" &
    local pid=$!

    if animate_progress "$name" $pid; then
        local elapsed=$(($(date +%s) - start))
        printf "\\r\\033[K" >&3
        success "$name" "\${elapsed}s"
        SUCCEEDED+=("$name")
    else
        printf "\\r\\033[K" >&3
        if tail -n 50 "$LOG" | grep -q "unmet dependencies"; then
            warn "Fixing dependencies for $name..."
            if apt_noninteractive --fix-broken install -y; then
                apt_noninteractive install -y "$pkg" &
                if animate_progress "$name (retry)" $!; then
                    local elapsed=$(($(date +%s) - start))
                    success "$name" "\${elapsed}s, deps fixed"
                    SUCCEEDED+=("$name")
                    return 0
                fi
            fi
        fi
        error "$name"
        FAILED+=("$name")
    fi
}

# ---------------------------------------------------------------------------

[ "$EUID" -eq 0 ] && { error "Do not run as root."; exit 1; }

start_sudo_keepalive

sudo env DEBIAN_FRONTEND=noninteractive dpkg --configure -a </dev/null || true

if command -v add-apt-repository &>/dev/null; then
    sudo env DEBIAN_FRONTEND=noninteractive add-apt-repository -y universe </dev/null || true
    sudo env DEBIAN_FRONTEND=noninteractive add-apt-repository -y multiverse </dev/null || true
fi

info "Updating package lists..."
with_retry apt_noninteractive update -qq &
if animate_progress "Updating..." $!; then
    printf "\\r\\033[K" >&3
    success "Updated"
else
    printf "\\r\\033[K" >&3
    warn "Update failed, continuing..."
fi

echo >&3
info "Installing $TOTAL packages"
echo >&3

${packages.map(({ app, pkg }) => `install_pkg "${escapeShellString(app.name)}" "${escapeShellString(pkg)}"`).join('\n')}

print_summary
`;
}
