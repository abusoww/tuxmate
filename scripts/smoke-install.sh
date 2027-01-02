#!/usr/bin/env bash
# Run only inside the disposable Debian/Ubuntu job container.
set -euo pipefail
[[ -f /.dockerenv && $EUID == 0 ]] || exit 1
distro=${1:?expected distribution}
# shellcheck disable=SC1091
. /etc/os-release
[[ "$ID" == "$distro" ]]
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y --no-install-recommends sudo
useradd -m tester
echo 'tester ALL=(ALL) NOPASSWD: ALL' > /etc/sudoers.d/tester
chmod 440 /etc/sudoers.d/tester
if command -v jq; then echo 'Expected a fresh image without jq'; exit 1; fi
shopt -s nullglob
for run in 1 2; do
    sudo -Hu tester bash /installer.sh </dev/null
    jq --version
    logs=(/tmp/tuxmate-"$distro".??????)
    [[ ${#logs[@]} == "$run" ]]
    for log in "${logs[@]}"; do
        [[ -s "$log" && $(stat -c '%U:%a' "$log") == tester:600 ]]
    done
done
grep -F '(already installed)' "${logs[@]}"
