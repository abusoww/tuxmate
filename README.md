<!-- markdownlint-disable MD041 -->

<div align="center">
  <p>
    <a href="https://tuxmate.com/">
      <img alt="TuxMate - The missing bulk installer for Linux" src="TUXMATE.png" width="380" />
    </a>
  </p>

  <br />

  <p>
    <a href="https://tuxmate.com/"><strong>tuxmate.com</strong></a> &nbsp;·&nbsp;
    <a href="https://github.com/abusoww/tuxmate/discussions">Discussions</a> &nbsp;·&nbsp;
    <a href="CHANGELOG.md">Changelog</a> &nbsp;·&nbsp;
    <a href="CONTRIBUTING.md">Contributing</a> &nbsp;·&nbsp;
    <a href="SECURITY.md">Security</a>
  </p>

  <p>
    <a href="https://github.com/abusoww/tuxmate/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/abusoww/tuxmate/ci.yml?branch=main&label=CI&style=flat-square" alt="CI" /></a>
    <a href="https://github.com/abusoww/tuxmate/actions/workflows/verify-packages.yml"><img src="https://img.shields.io/github/actions/workflow/status/abusoww/tuxmate/verify-packages.yml?branch=main&label=packages%20verified&style=flat-square" alt="Packages Verified" /></a>
    <a href="https://github.com/abusoww/tuxmate/releases/latest"><img src="https://img.shields.io/github/v/release/abusoww/tuxmate?style=flat-square&color=4A90D9" alt="Latest Release" /></a>
    <a href="https://github.com/abusoww/tuxmate/blob/main/LICENSE"><img src="https://img.shields.io/github/license/abusoww/tuxmate?style=flat-square&color=888888" alt="GPL-3.0 License" /></a>
  </p>
</div>

<br />

<p align="center">
  <a href="https://tuxmate.com/">
    <img src="src/screenshots/1.jpg" alt="TuxMate selecting packages on Arch Linux" />
  </a>
</p>

Setting up a fresh Linux install usually means remembering 20 different package names and retyping the same commands from scratch. TuxMate maps 288 apps across 11 package ecosystems and outputs a one-liner, a readable `.sh` script, or a Nix config.

> [!NOTE]
> TuxMate runs entirely in your browser and never touches your system. Inspect the generated command or script before running it, and open an issue if an upstream package moves or breaks.

## Supported Ecosystems

| Ecosystem | Package manager | Repositories |
| :--- | :--- | :--- |
| [Ubuntu](https://packages.ubuntu.com/) | `apt` | Official LTS (`main`, `universe`, `multiverse`) |
| [Debian](https://packages.debian.org/) | `apt` | Official Stable (`main`) |
| [Arch](https://archlinux.org/packages/) | `pacman` + `yay` / `paru` | Official + tagged [AUR](https://aur.archlinux.org/) |
| [Fedora](https://packages.fedoraproject.org/) | `dnf` | Official + tagged RPM Fusion |
| [openSUSE](https://software.opensuse.org/) | `zypper` | Tumbleweed `oss` / `non-oss` |
| [Void](https://voidlinux.org/packages/) | `xbps` | Official free `current` |
| [Chimera](https://pkgs.chimera-linux.org/packages) | `apk` | Official `main` + tagged `user` |
| [Nix](https://search.nixos.org/packages) | `nixpkgs` | `configuration.nix`, Home Manager, `nix shell` |
| [Flatpak](https://flathub.org/) | `flatpak` | Flathub (standalone or optional Linux fallback) |
| [Snap](https://snapcraft.io/) | `snap` | Snapcraft `stable` channel |
| [Homebrew](https://formulae.brew.sh/) | `brew` | Active formulas and casks |

TuxMate avoids third-party PPAs, COPRs, Packman, OBS home repos, and vendor repo-setup scripts. Anything outside official base repos (including the few AI CLIs installed via `npm` or an official upstream script) is labeled next to the app name.

On a derivative like Linux Mint, Pop!_OS, CachyOS, Nobara, or Bazzite? Search its name in the app to jump straight to its base ecosystem.

## Verification & Output

Every package target is checked directly against live upstream repository indexes via `npm run verify:pkgs`: Ubuntu and Debian `Packages.gz`, Fedora and openSUSE `repodata`, Arch official repos + AUR RPC, Void `zstd` `index.plist`, Chimera `APKINDEX`, Nix `packages.json.br`, Flathub AppStream, Snapcraft API, and Homebrew JSON. Generated shell scripts are validated with GNU `bash -n` and `shellcheck` in CI.

- Downloaded `.sh` scripts use `set -euo pipefail`, an explicit system `PATH`, skip-if-installed checks, retries with backoff, private `0600` logs, and cleanup traps.
- Hover any app to inspect or copy its exact package target, or see per-distro install hints (`src/lib/unavailable/`) when an app is not in official repos.
- Keyboard navigation (`hjkl` / arrows, `/`, `Space`, `p`, `[`), shareable setup URLs with an optional note, and JSON profile import/export.
- Dedicated mobile layout and offline PWA with all distro and app icons bundled locally.

<details>
<summary>Example generated output (Debian &amp; NixOS)</summary>

<br />

Debian one-liner (`Firefox`, `Neovim`, `ripgrep`, `Docker`):

```bash
sudo apt update && sudo apt install -y firefox-esr neovim ripgrep docker.io
```

NixOS `configuration.nix` snippet (`Firefox`, `Neovim`, `Docker`, `Steam`):

```nix
# Unfree: steam
# Requires: nixpkgs.config.allowUnfree = true;

programs.steam.enable = true;
virtualisation.docker.enable = true;

environment.systemPackages = with pkgs; [
    firefox
    neovim
];
```

</details>

<details>
<summary>More screenshots (command preview &amp; light theme)</summary>

<br />

![Command preview modal on Ubuntu with Flatpak fallback](src/screenshots/2.jpg)

![TuxMate light theme on openSUSE](src/screenshots/3.jpg)

</details>

<details>
<summary>Development &amp; local verification</summary>

```bash
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

TuxMate exports as a static Next.js site into `./out`:

```bash
npm run lint          # ESLint
npm run typecheck     # tsc --noEmit
npm test              # Vitest + GNU bash -n and shellcheck validation
npm run build         # Static export (./out)
npm run sync:icons    # Bundle local app and distro icons into public/icons/
npm run verify:pkgs   # Live check across all 11 upstream package indexes
```

</details>

<details>
<summary>Self-hosting with Docker</summary>

The Docker image builds the static export and serves `./out` with non-root Nginx on container port `8080`.

Build locally:

```bash
docker build -t tuxmate:local .
docker run --rm -p 3000:8080 tuxmate:local
```

Or pull the prebuilt image from GHCR:

```bash
docker pull ghcr.io/abusoww/tuxmate:latest
docker run --rm -p 3000:8080 ghcr.io/abusoww/tuxmate:latest
```

Or use Docker Compose:

```bash
docker compose up -d
```

Open [http://localhost:3000](http://localhost:3000) (or map any host port you prefer).

</details>

<details>
<summary>Project structure</summary>

- `src/app/`: Next.js App Router layout, main catalog view, and CSS.
- `src/components/`: Catalog rows, sidebar, command preview drawer, mobile sheets, and hover cards.
- `src/hooks/`: Selection state, URL/profile persistence, keyboard navigation, tooltips, and theme state.
- `src/lib/apps/`: Category-partitioned application catalog (`*.json`).
- `src/lib/unavailable/`: Per-distro install hints for apps not packaged in official repos (`*.json`).
- `src/lib/scripts/`: Per-ecosystem script generators and shared POSIX/Bash helpers.
- `src/lib/generateInstallScript.ts`: Single entry point for `generateInstallScript()` and `generateCommandline()`.
- `src/lib/tooltips.ts` & `src/lib/profiles.ts`: Distro-scoped tooltip builder and profile/URL serialization.
- `public/icons/` & `src/lib/icon-manifest.json`: Locally bundled SVG/PNG icons for all distros and apps.
- `scripts/`: Live package verifier (`verify-packages.mts`), icon bundler (`sync-icons.mts`), and Flathub verified sync (`fetch-verified-flatpaks.mjs`).
- `src/__tests__/`: Unit, UI, security, and `bash -n` / `shellcheck` tests.

</details>

## Roadmap

- Run generated `.sh` scripts inside real disposable distro containers in CI ([#106](https://github.com/abusoww/tuxmate/issues/106))
- Expand live package index verification to `aarch64` / ARM64 ([#107](https://github.com/abusoww/tuxmate/issues/107))
- Native `rpm-ostree` / Fedora Atomic workflows and Nix Flakes output ([#108](https://github.com/abusoww/tuxmate/issues/108))
- Community starter stacks (Developer, Gaming, Creator, Minimal)
- Custom packages and overrides outside the built-in catalog
- Terminal CLI companion for pulling a share URL or JSON profile directly from a fresh TTY

## Contributing

Bug reports, package fixes, missing apps, and distro-specific unavailable guides are always welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) for the repo policy and local verification commands, or ask questions in [Discussions](https://github.com/abusoww/tuxmate/discussions).

<details>
<summary>Related projects</summary>

- [LinuxToys](https://github.com/psygreg/linuxtoys) - collection of tools and tweaks for Linux with a friendly UI
- [Nixite](https://github.com/aspizu/nixite) - generates bash scripts to install Linux software, inspired by Ninite

</details>

## Support

No tips jar here. I'm happy just knowing you're using Linux.

If you want to earn some real life karma points, consider donating to the organizations keeping the ecosystem alive:

- [KDE e.V.](https://kde.org/community/donations/)
- [GNOME Foundation](https://www.gnome.org/donate/)
- [Arch Linux](https://archlinux.org/donate/)
- [The Tor Project](https://donate.torproject.org/)

<div align="right">

## 📜 License
Licensed under the [GPL-3.0 License](LICENSE) <br>
Free software - you can redistribute and modify it under the terms of the GNU General Public License.

<p align="center">
  <img src="https://raw.githubusercontent.com/catppuccin/catppuccin/main/assets/footers/gray0_ctp_on_line.svg?sanitize=true" alt="" />
</p>

</div>
