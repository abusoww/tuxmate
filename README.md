<!-- markdownlint-disable MD041 -->

<div align="center">
  <h1><a href="https://tuxmate.com/"><img alt="TuxMate" src="TUXMATE.png" width="600" /></a></h1>

![Linux](https://img.shields.io/badge/Linux-FCC624?style=for-the-badge&logo=linux&logoColor=black)
![Website](https://img.shields.io/website?url=https://tuxmate.com&style=for-the-badge)
[![Packages Verified](https://img.shields.io/github/actions/workflow/status/abusoww/tuxmate/verify-packages.yml?branch=main&label=Packages%20Verified&style=for-the-badge)](https://github.com/abusoww/tuxmate/actions/workflows/verify-packages.yml)
[![GitHub issues](https://img.shields.io/github/issues/abusoww/tuxmate?color=red&style=for-the-badge)](https://github.com/abusoww/tuxmate/issues)
[![GitHub stars](https://img.shields.io/github/stars/abusoww/tuxmate?color=green&style=for-the-badge)](https://github.com/abusoww/tuxmate/stargazers)
[![GitHub license](https://img.shields.io/github/license/abusoww/tuxmate?color=yellow&style=for-the-badge)](https://github.com/abusoww/tuxmate/blob/main/LICENSE)

</div>

<div align="center">
  <h2>🐧 The only Mate you need for setup</h2>
  <p><strong>TuxMate is a cross-distro install command generator built for real Linux workflows.</strong></p>
</div>

> [!NOTE]
> Package mappings are verified against official distro registries and reviewed under strict contribution rules. Repositories evolve over time, so some entries can become outdated or unavailable later. If you spot an issue, please report it so we can fix it quickly.

> [!WARNING]
> Security notice: TuxMate is a command generator (a wrapper around install logic), not a background installer. You copy and run commands yourself, so always inspect the generated command/script in the UI before executing. Downloadable scripts are produced with strict project rules, but no automation tool can replace user review. Confirm package names, flags, and targets for your distro before execution, and proceed at your own risk.

<div align="center">

## Supported Package Managers

[Ubuntu (apt)](https://packages.ubuntu.com/) · [Debian (apt)](https://packages.debian.org/) · [Arch (pacman)](https://archlinux.org/packages/) · [AUR](https://aur.archlinux.org/) · [Fedora (dnf)](https://packages.fedoraproject.org/) · [openSUSE (zypper)](https://software.opensuse.org/) · [Void (xbps)](https://voidlinux.org/packages/) · [Chimera (apk)](https://pkgs.chimera-linux.org/packages) · [Nix (nixpkgs)](https://search.nixos.org/packages) · [Flatpak (Flathub)](https://flathub.org/) · [Snap (Snapcraft)](https://snapcraft.io/) · [Homebrew](https://formulae.brew.sh/)

</div>

## Features

- **11 package ecosystems, 287 apps:** Generates native install commands for Ubuntu, Debian, Arch (+ AUR), Fedora (+ RPM Fusion), openSUSE, Void, Chimera, Nix (`configuration.nix`, Home Manager, `nix shell`), Flatpak, Snap, and Homebrew.
- **Official repositories only:** No PPAs, COPRs, Packman, OBS home repos, or vendor `curl | bash` repo scripts. Every package mapping is checked against live upstream indexes (`npm run verify:pkgs`).
- **Optional Flatpak fallback:** One switch on Linux distros unlocks Flathub targets for apps missing from official repos and handles Flathub setup automatically.
- **One-liner or full `.sh` script:** Copy a single command or download an inspectable script with `set -euo pipefail`, retries with backoff, skip-if-installed checks, private `0600` logs, and cleanup traps.
- **Built for fresh installs & daily setups:** Derivative distro finder (Mint, CachyOS, Bazzite, Pop!_OS, Nobara), hover cards showing exact package names, keyboard navigation (`hjkl`, `/`, `p`, `[`), and a dedicated mobile layout.
- **Shareable & offline-ready:** Share setups via URL with an optional note, export or import validated JSON profiles, and run offline as a PWA with locally bundled icons.

## Screenshots

![1](src/screenshots/1.jpg)
![2](src/screenshots/2.jpg)
![3](src/screenshots/3.jpg)

<details>
<summary><h3>Development & Verification</h3></summary>

```bash
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Verification & Static Export

TuxMate builds as a static Next.js export into `./out`:

```bash
npm run lint          # ESLint
npm run typecheck     # tsc --noEmit
npm test              # Vitest + GNU bash -n script validation
npm run build         # Static export (./out)
npm run sync:icons    # Bundle local app and distro icons into public/icons/
npm run verify:pkgs   # Live check against all 11 upstream package indexes
```

</details>

<details>
<summary><h3>Project Structure</h3></summary>

- `src/app/`: Next.js App Router layout, main catalog view, and CSS animations.
- `src/components/`: Catalog rows, collapsible sidebar, script preview drawer, distro selector, and hover tooltips.
- `src/hooks/`: Selection state, profile/URL persistence, keyboard navigation, and theme hooks.
- `src/lib/apps/`: Category-partitioned application catalog (`*.json`).
- `src/lib/scripts/`: Per-ecosystem script generators and shared POSIX/Bash helpers.
- `src/lib/generateInstallScript.ts`: Single entry point for `generateInstallScript()` and `generateCommandline()`.
- `src/lib/tooltips.ts` & `src/lib/profiles.ts`: Distro-scoped tooltip builder and profile/URL serialization.
- `public/icons/` & `src/lib/icon-manifest.json`: Self-hosted SVG/PNG icons for all distros and apps.
- `scripts/`: Live package verifier (`verify-packages.mts`), icon bundler (`sync-icons.mts`), and Flathub verified sync (`fetch-verified-flatpaks.mjs`).
- `src/__tests__/`: Unit and `bash -n` syntax test suite.

</details>

<details>
<summary><h3>Docker Deployment</h3></summary>

The production image compiles the static export and serves `./out` with non-root Nginx on container port `8080`.

### Build Locally

```bash
docker build -t tuxmate:local .
docker run --rm -p 3000:8080 tuxmate:local
```

### Prebuilt Image (GHCR)

```bash
docker pull ghcr.io/abusoww/tuxmate:latest
docker run --rm -p 3000:8080 ghcr.io/abusoww/tuxmate:latest
```

### Docker Compose

```bash
docker compose up -d
docker compose logs -f
docker compose down
```

Open [http://localhost:3000](http://localhost:3000) (or map any host port such as `-p 8080:80`).

</details>

<details>
<summary><h3>Tech Stack</h3></summary>

- **Framework:** [Next.js](https://nextjs.org/) 16 (App Router, static export), [React](https://react.dev/) 19, [TypeScript](https://www.typescriptlang.org/)
- **Styling & Icons:** [Tailwind CSS](https://tailwindcss.com/) 4, [Lucide React](https://lucide.dev/), locally bundled Iconify SVG assets
- **Testing & Tooling:** [Vitest](https://vitest.dev/), GNU `bash -n`, live multi-distro repository verifier (`scripts/verify-packages.mts`)

</details>

## 🤝 Contribution

See [CONTRIBUTING.md](CONTRIBUTING.md) for contribution guidelines.

## 🎯 Roadmap

### Completed
- [x] 11 package ecosystems (Ubuntu, Debian, Arch/AUR, Fedora/RPM Fusion, openSUSE, Void, Chimera, Nix, Flatpak, Snap, Homebrew)
- [x] 287 verified applications across 17 categories (including Ricing and AI Tools) with locally bundled icons
- [x] Automated live upstream index verifier (`npm run verify:pkgs`) across all 11 ecosystems
- [x] Cross-distro Flatpak fallback with automatic Flathub setup on Linux distributions
- [x] Hardened `.sh` generator (`set -euo pipefail`, retries, skip-if-installed checks, `0600` logs, cleanup traps, and post-install hints)
- [x] NixOS modules (`programs.*`, `services.*`, `virtualisation.*`), Home Manager (`home.packages`), and `nix shell` output ([#36](https://github.com/abusoww/tuxmate/issues/36))
- [x] Derivative distro finder (Linux Mint, CachyOS, Bazzite, Pop!_OS, Nobara, and more)
- [x] Package-name hover cards with click-to-copy targets and distro-specific unavailability reasons
- [x] AUR helper (`yay`/`paru`), Fedora RPM Fusion, Chimera `user` repo, and Nix `unfree` handling
- [x] Shareable setup URLs with optional note (`?note=...`) and validated JSON profile import/export
- [x] Dedicated mobile interface with real-time scroll-spy category tabs, collapsible sections, and swipeable sheets
- [x] Keyboard navigation (`hjkl`, arrows, `/`, `Space`, `p`, `[`, `s`, `t`), dark/light themes, and offline PWA support

### Planned
- [ ] **Community preset library:** Curated starter stacks (Developer, Gaming, Creator, Wayland Rice, Minimal) and PR-reviewed community setups.
- [ ] **Terminal CLI companion (`tuxmate`):** Pull and execute a TuxMate share URL or JSON profile directly from a fresh TTY install without a browser.
- [ ] **Custom packages & overrides:** Add extra package names outside the built-in catalog directly into your generated command, `.sh` script, or shareable profile.
- [ ] **Real distro container tests in CI:** Execute generated `.sh` scripts inside disposable Ubuntu, Debian, Arch, Fedora, openSUSE, Void, and Chimera containers in GitHub Actions beyond `bash -n` and `shellcheck`.
- [ ] **Immutable distro & Nix Flakes workflows:** Flake `devShells` / `nix profile` output and native `rpm-ostree` / `ujust` flows for Fedora Atomic, Silverblue, and Bazzite.
- [ ] **ARM64 (`aarch64`) index verification:** Expand live repository verification beyond `amd64` for Raspberry Pi, Asahi Linux, and ARM workstations.
- [ ] **Optional post-install setup hooks:** Opt-in blocks inside downloaded `.sh` scripts for user groups (`docker`, `libvirt`), default shell switching, and systemd service enablement.

Have a feature or app request? Open an [issue](https://github.com/abusoww/tuxmate/issues).

<details>
<summary><h4>Related Projects</h4></summary>

- **[LinuxToys](https://github.com/psygreg/linuxtoys)** - User-friendly collection of tools for Linux with an intuitive interface
- **[Nixite](https://github.com/aspizu/nixite)** - Generates bash scripts to install Linux software, inspired by Ninite

</details>

<details>
<summary><h4>Monetary Contributions</h4></summary>

No tips jar here. I’m happy just knowing you’re using Linux.

If you want to earn some real life karma points, consider donating to the following organizations:

* [KDE e.V.](https://kde.org/community/donations/)
* [Gnome Foundation](https://www.gnome.org/donate/)
* [Arch Linux](https://archlinux.org/donate/)
* [The Tor Project](https://donate.torproject.org/)

Comments, suggestions, bug reports and contributions are welcome.

</details>

<div align="right">

## 📜 License
Licensed under the [GPL-3.0 License](LICENSE) <br>
Free software - you can redistribute and modify it under the terms of the GNU General Public License.

<p align="center">
  <img src="https://raw.githubusercontent.com/catppuccin/catppuccin/main/assets/footers/gray0_ctp_on_line.svg?sanitize=true" alt="" />
</p>

</div>
