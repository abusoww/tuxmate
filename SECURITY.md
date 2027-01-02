# Security Policy

## Scope & Threat Model

TuxMate is a static client-side web application. It has no backend execution layer and never runs commands on your machine. However, users copy its generated commands and run its downloaded `.sh` scripts with `sudo` or `doas`, so package integrity and shell quoting safety are treated as security boundaries.

Key safeguards enforced in code and CI:

- Catalog targets stick to official distro repositories by default (no PPAs, COPRs, Packman, OBS home repos, or vendor repo-setup scripts). Exceptions outside base repos (AUR, RPM Fusion, Chimera `user`, Flathub fallback, and tagged `npm`/`script` CLIs) are explicitly labeled in the UI.
- Generated Bash scripts start with `set -euo pipefail`, `umask 022`, explicit system `PATH`, private `0600` temp logs created atomically via `mktemp`, and strict `escapeShellString()` interpolation. Scripts are checked with GNU `bash -n` and `shellcheck` in CI.
- `npm run verify:pkgs` checks all package names directly against official distro indexes, Flathub, Snapcraft, AUR RPC, Nixpkgs, and Homebrew.
- URL share parameters, imported JSON profiles, and inline markdown links in tooltips and guides are validated against strict schemas and `http(s)`-only URL parsing.

## Reporting a Vulnerability

Please do not open a public GitHub issue for security vulnerabilities such as:

- Shell command injection in generated commands or `.sh` scripts
- Malicious, hijacked, or typosquatted package names in `src/lib/apps/*.json`
- XSS or URL/profile injection in the web UI or service worker
- Unsafe Docker or Nginx security-header regressions

Instead, report it privately using **GitHub Security Advisories** (`Security` tab -> `Report a vulnerability`) on [abusoww/tuxmate](https://github.com/abusoww/tuxmate/security/advisories/new).

Include reproduction steps, the affected distro or file path, and the generated command/script if applicable. I will acknowledge reports promptly and coordinate a fix before public disclosure.
