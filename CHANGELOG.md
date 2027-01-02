# Changelog

All notable changes to TuxMate are documented here.

## [Unreleased]

- Moved per-distro unavailable install hints into modular JSON files under `src/lib/unavailable/` with 70 verified guides across 8 ecosystems.
- Merged upstream download links cleanly into unavailable fallback tooltips and added viewport-clamped hover cards, internal scroll support, and keyboard dialog navigation.
- Added 6 verified native targets: `eza` (Fedora 44), `ghostty` (Ubuntu 26.04), `kubectl` (Debian 13), `tealdeer` for `tldr` (Ubuntu & Debian), and `clion` (Nix).
- Added Fluxer (`#113`) and combined Arch Steam multilib install hint into `sudo pacman -Syu steam` (`#114`).
- Eliminated page-load hydration flash and icon pop-in via pre-paint boot guard, above-the-fold icon priority, and service worker caching.

## [2.0.0] - 2026-12-31

- Redesigned desktop and mobile interface with collapsible sidebar, command preview drawer, and dedicated mobile sheets.
- Added Void Linux (`xbps`) and Chimera Linux (`apk` + `user` repo) ecosystems, bringing support to 11 ecosystems and 287+ verified apps.
- Added NixOS module generation (`programs.*`, `services.*`, `virtualisation.*`), Home Manager (`home.packages`), and `nix shell` output modes.
- Added derivative distro finder (Linux Mint, Pop!_OS, CachyOS, Nobara, Bazzite, and more).
- Added optional cross-distro Flatpak fallback with automatic Flathub setup on Linux distros.
- Hardened generated `.sh` scripts with `set -euo pipefail`, `umask 022`, private `0600` logs, skip-if-installed checks, retries with backoff, cleanup traps, and `shellcheck` CI validation.
- Bundled all distro and app icons locally (`public/icons/`) with offline PWA support.
- Added shareable setup URLs with optional notes (`?note=...`) and validated JSON profile import/export.

## [1.2.0] - 2026-12-10

- Added Homebrew support, automated live upstream package verification (`scripts/verify-packages.mts`), and expanded catalog coverage.
- Added Docker and Nginx static deployment configuration.

## [1.1.0] - 2026-12-02

- Expanded application catalog, improved script generation, and added keyboard navigation.

## [1.0.0] - 2026-12-02

- Initial release of TuxMate for Ubuntu, Debian, Arch, Fedora, openSUSE, Nix, Flatpak, and Snap.
