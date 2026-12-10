# Contributing to TuxMate

TuxMate generates cross-distro Linux package install commands and shell scripts across 11 package ecosystems. Every mapping and script template runs on real user machines, so contributions are held to strict repository, security, and code-quality rules.

## Contents

1. [Review & Engineering Standards](#1-review--engineering-standards)
2. [Architecture & Sources of Truth](#2-architecture--sources-of-truth)
3. [Local Development & Verification](#3-local-development--verification)
4. [Package Repository Policy](#4-package-repository-policy)
5. [Adding or Updating Applications](#5-adding-or-updating-applications)
6. [Shell Script & Frontend Invariants](#6-shell-script--frontend-invariants)
7. [Adding a Package Ecosystem](#7-adding-a-package-ecosystem)
8. [Pull Request Checklist](#8-pull-request-checklist)

---

## 1. Review & Engineering Standards

- **Technical correctness first:** Pull requests are evaluated strictly on package accuracy, shell safety, maintainability, and architectural fit. Unverified package names, band-aid workarounds over root causes, destructive refactors, and unrequested distro expansions will be closed without merge.
- **No dead code or filler:** Do not leave unused files, unreferenced exports, extra runtime dependencies, duplicate state logic, or explanatory filler comments. Comments are only for non-obvious invariants such as POSIX file-descriptor redirection or shell word-splitting behavior.
- **Branch and commit discipline:** Work on focused branches (`feat/*`, `fix/*`, `refactor/*`, `ci/*`, `chore/*`) with imperative Conventional Commits (`feat(catalog): add jq and yq`, `fix(fedora): pass --allowerasing for ffmpeg`). Reference related issues explicitly in commit bodies or PR descriptions (`Closes #123`).

---

## 2. Architecture & Sources of Truth

| Path | Responsibility |
| :--- | :--- |
| `src/lib/apps/*.json` | Category-partitioned application catalog (275 apps across 17 category JSON files). |
| `src/lib/data.ts` | `DistroId` definitions, `AppData` types, icon URL resolver, and availability predicates. |
| `src/lib/generateInstallScript.ts` | Entry point for both `generateInstallScript()` (full Bash/Nix output) and `generateCommandline()` (one-liner output). Do not duplicate command-building logic in hooks or components. |
| `src/lib/scripts/*.ts` | Per-ecosystem script generators (`ubuntu`, `debian`, `arch`, `fedora`, `opensuse`, `void`, `chimera`, `nix`, `flatpak`, `snap`, `homebrew`) and `shared.ts` POSIX/Bash helpers. |
| `src/lib/tooltips.ts` | Distro-scoped unavailability tooltip builder and cross-distro filter. |
| `src/lib/profiles.ts` | Shareable URL query encoder/decoder and JSON profile import/export validation. |
| `src/lib/aur-packages.json` | Arch AUR package names that do not end in `-bin`, `-git`, or `-appimage`. |
| `src/lib/fedora-rpmfusion.json` | Fedora package names requiring RPM Fusion (`free` or `nonfree`). |
| `src/lib/chimera-user.json` | Chimera Linux package names requiring `chimera-repo-user`. |
| `src/lib/nix-unfree.json` | Nixpkgs attribute names marked `meta.unfree = true`. |
| `src/lib/nix-modules.json` | Nixpkgs targets enabled via NixOS module options (`programs.*`, `services.*`, `virtualisation.*`). |
| `src/lib/post-install-notes.json` | Optional post-install systemd/group setup hints shown after native Linux installs. |
| `src/lib/verified-flatpaks.json` | Synced Flathub verified application IDs (`npm run sync:flatpaks`). |
| `src/lib/verified-snaps.json` | Verified Snap Store publisher allowlist (checked against live Snapcraft API by `verify:pkgs`). |
| `public/icons/` & `src/lib/icon-manifest.json` | Locally bundled distro and application icons synced via `npm run sync:icons`. |
| `scripts/verify-packages.mts` | Live upstream repository index verifier across all 11 ecosystems. |
| `scripts/sync-icons.mts` | Deterministic local icon bundler using `@iconify-json/*` sets and verified upstream image URLs. |

---

## 3. Local Development & Verification

### Setup

```bash
git clone https://github.com/abusoww/tuxmate.git
cd tuxmate
npm ci
npm run dev
```

Open `http://localhost:3000`.

To run the production static export via Docker (non-root Nginx on container port `8080`):

```bash
docker build -t tuxmate:local .
docker run --rm -p 3000:8080 tuxmate:local
```

### Mandatory Pre-PR Verification

Run every check before opening or updating a pull request:

```bash
npm run lint          # ESLint static analysis
npm run typecheck     # Strict TypeScript check (tsc --noEmit)
npm test              # Vitest unit tests + GNU bash -n syntax validation
npm run build         # Next.js static export build (./out)
npm run sync:icons    # Required when adding or changing application/distro icons
npm run verify:pkgs   # Live check across all 11 upstream package indexes (required when editing src/lib/apps/*.json or metadata JSONs)
```

Targeted verification flags for `verify:pkgs`:

```bash
npm run verify:pkgs -- --distro=arch,fedora,nix
npm run verify:pkgs -- --json
```

### Testing Generated Scripts in Clean Containers

When modifying `src/lib/scripts/*.ts` or `src/lib/generateInstallScript.ts`, test generated scripts inside disposable containers rather than on your host system:

```bash
# Ubuntu
docker run -it --rm ubuntu:latest bash -c "apt-get update && bash"

# Arch Linux
docker run -it --rm archlinux:latest bash -c "pacman -Syu --noconfirm && bash"

# Fedora
docker run -it --rm fedora:latest bash -c "dnf makecache && bash"
```

---

## 4. Package Repository Policy

Every target in `src/lib/apps/*.json` must install unattended on a clean setup of that ecosystem. Never add third-party PPAs, COPRs, Terra repos, Packman, OBS home repos, external `.deb`/`.rpm` URLs, or vendor `curl | sudo bash` repository setup scripts.

| Ecosystem (`DistroId`) | Allowed Sources & Metadata Rules |
| :--- | :--- |
| `ubuntu` | Ubuntu latest LTS (`26.04` `main`, `universe`, `multiverse` on `amd64`). Use `steam-installer` for Steam. |
| `debian` | Debian Stable (`trixie` `main` on `amd64`). Omit packages that require `contrib` or `non-free` and document manual steps in `unavailableReasons.debian`. |
| `arch` | Official (`core`, `extra`, `multilib`) + AUR. Prefer `-bin` AUR packages when prebuilt upstream binaries exist. Any AUR package without `-bin`, `-git`, or `-appimage` **must** be added to `src/lib/aur-packages.json`. |
| `fedora` | Fedora latest stable (`44` `releases` + `updates`) + RPM Fusion (`free` and `nonfree`). Any target requiring RPM Fusion **must** be listed in `src/lib/fedora-rpmfusion.json`. No COPR or Terra packages. |
| `opensuse` | openSUSE Tumbleweed official `oss` and `non-oss` repositories only. Package names are case-sensitive (for example, `OpenRGB`). |
| `void` | Void Linux official free `current` repository (`x86_64-repodata`). Package names are case-sensitive (for example, `Waybar`, `MangoHud`). |
| `chimera` | Chimera Linux official `main` and `user` repositories (`APKINDEX.tar.gz`). Any `user`-only target **must** be listed in `src/lib/chimera-user.json`. |
| `nix` | `nixos-unstable` exact attribute path (for example, `kdePackages.kdenlive`, not removed top-level aliases). Any `meta.unfree` package **must** match `src/lib/nix-unfree.json`. |
| `flatpak` | Exact case-sensitive reverse-DNS Flathub Application ID (for example, `org.mozilla.firefox`) verified against `flathub.org/api/v2/appstream`. |
| `snap` | Published Snap Store package with an active `stable` channel on `amd64`. Classic-confinement snaps **must** include `--classic` (for example, `code --classic`). |
| `homebrew` | Active, non-disabled, non-deprecated Homebrew formula (`jq`) or cask (`--cask firefox`) verified on `formulae.brew.sh`. Do not add Gatekeeper-disabled casks. |

Always verify candidate package names and descriptions because ecosystems frequently reuse short names for unrelated software (for example, `delta` vs `git-delta` on Debian/Ubuntu, or Python `yq` vs Go `yq` across APT, Arch, and Nixpkgs).

---

## 5. Adding or Updating Applications

### Entry Schema

Add entries to the matching category file under `src/lib/apps/*.json`:

```json
{
  "id": "signal",
  "name": "Signal",
  "description": "Private messenger with end-to-end encryption",
  "category": "Communication",
  "targets": {
    "arch": "signal-desktop",
    "nix": "signal-desktop",
    "flatpak": "org.signal.Signal",
    "snap": "signal-desktop",
    "homebrew": "--cask signal"
  },
  "unavailableReason": "Download official builds from [signal.org/download/linux](https://signal.org/download/linux/).",
  "unavailableReasons": {
    "debian": "Not in Debian main repositories. Follow the official APT guide at [signal.org/download/linux](https://signal.org/download/linux/)."
  },
  "icon": {
    "type": "iconify",
    "set": "simple-icons",
    "name": "signal",
    "color": "#3A76F0"
  }
}
```

### Valid Categories

Every entry's `category` must match one of the 17 defined categories in `src/lib/data.ts`:

- `Web Browsers`, `Communication`, `Media`, `Gaming`, `Office`, `Creative`
- `System`, `File Sharing`, `Security`, `VPN & Network`
- `Dev: Editors`, `Dev: Languages`, `Dev: Tools`
- `Terminal`, `CLI Tools`, `Ricing`, `AI Tools`

### Target Resolution & Fallbacks

1. **Native targets first:** Ecosystem targets (`ubuntu`, `debian`, `arch`, `fedora`, `opensuse`, `void`, `chimera`, `nix`, `flatpak`, `snap`, `homebrew`) always take priority when present.
2. **Cross-distro Flatpak fallback:** On Linux distributions (`ubuntu`, `debian`, `arch`, `fedora`, `opensuse`, `void`, `chimera`), users can opt into Flatpak fallback in the UI. Any app missing a native target on that distro automatically unlocks if `targets.flatpak` is defined.
3. **Universal targets (`npm` and `script`):** Applied only on OS ecosystems (`ubuntu`, `debian`, `arch`, `fedora`, `opensuse`, `void`, `chimera`, `homebrew`) when an app has no native target (never injected into `flatpak`, `snap`, or `nix`).
   - `npm`: global package name installed via `npm install -g <pkg>`.
   - `script`: official upstream standalone installer using `curl -fsSL https://... | sh` from the vendor's primary domain. Never pipe untrusted third-party scripts or prepend `sudo` before `curl`.
   - When `npm` or `script` is present, include a concise `note` explaining the runtime requirement or fallback behavior.

### Writing `unavailableReason` and `unavailableReasons`

When an app is unavailable on the selected ecosystem, TuxMate renders a hover tooltip from `src/lib/tooltips.ts` that automatically lists compatible ecosystems on TuxMate and suggests Flatpak fallback when `targets.flatpak` exists.

- Use `unavailableReason` for distro-neutral explanations and official upstream links (for example, `"CLI tool, not distributed via Flatpak or Snap."` or `"Download prebuilt binaries from [example.org](https://example.org/)."`).
- Use `unavailableReasons` (`Partial<Record<DistroId, string>>`) whenever instructions apply only to specific distributions (such as enabling `contrib` on Debian or `[multilib]` on Arch). Never put Debian, Fedora, or Arch commands inside the shared `unavailableReason` string if the app is also missing on other ecosystems.
- If `targets.homebrew` is omitted and `unavailableReason` mentions Snap unavailability, do not imply Homebrew is supported.

### Local Icon System

TuxMate bundles all distro and application icons locally under `public/icons/` so browser loads never depend on external icon CDNs or hit rate limits.

1. Prefer `iconify` definitions from `@iconify-json/simple-icons`, `@iconify-json/mdi`, `@iconify-json/logos`, or `@iconify-json/vscode-icons`:
   ```json
   "icon": {
     "type": "iconify",
     "set": "mdi",
     "name": "code-json",
     "color": "#F59E0B"
   }
   ```
   For monochrome sets (`simple-icons` and `mdi`), provide a hex `color` with clear contrast on both dark (`#262522`) and light (`#fbf7f0`) backgrounds. Avoid pure `#FFFFFF` or `#000000`.
2. If an icon does not exist in those Iconify sets, use `"type": "url"` pointing to a stable upstream SVG or PNG (official repository raw asset, KDE/GNOME catalog, or Wikimedia Commons).
3. Run `npm run sync:icons` to generate/download the local asset into `public/icons/apps/` and update `src/lib/icon-manifest.json`. Commit both the icon file and the updated manifest.

---

## 6. Shell Script & Frontend Invariants

### Shell Script Generation

- Every generated Bash script must begin with `set -euo pipefail`, `umask 022` (with private `0600` log files created atomically via `mktemp`), and an explicit system `PATH` (`/usr/bin` before `$HOME/.local/bin`). Ecosystems installed outside `/usr/bin` (such as Homebrew) must evaluate `shellenv` from known prefixes (`/opt/homebrew`, `/usr/local`, `/home/linuxbrew/.linuxbrew`) before checking `command -v`.
- Interpolate application display names and package targets strictly via `escapeShellString()`.
- Use `start_sudo_keepalive`, `CLEANUP_PATHS`, and `EXIT`/`INT`/`TERM`/`ERR` traps from `src/lib/scripts/shared.ts` instead of raw inline keepalives or standalone `EXIT` traps. Pass `DEBIAN_FRONTEND=noninteractive` inside `sudo env ... </dev/null` on Debian/Ubuntu.
- Logging helpers in `src/lib/scripts/shared.ts` (`info`, `warn`, `success`, `error`, `skip`) already write formatted output to file descriptor `3` (user TTY) and plain output to stdout/stderr (log file). Do not append redundant `>&3` to calls to those functions.
- Always emit real `\n` newlines in TypeScript string and template literals; generated scripts are validated with `bash -n` in `src/__tests__/scripts.test.ts`.

### Frontend & UI

- Trigger all UI actions and keyboard shortcuts directly through typed React state handlers. Never use `document.querySelector(...).click()` or global CSS `zoom` overrides.
- Keep animations in GPU-composited CSS (`transform`, `opacity`, `grid-template-rows`) without adding JavaScript animation libraries.

---

## 7. Adding a Package Ecosystem

Open an issue to align on scope and repository policy before building support for a new package manager. Once approved:

1. Add the new ID to `DistroId` and register its `Distro` metadata in `src/lib/data.ts`, plus its icon specification in `scripts/sync-icons.mts`.
2. Implement `src/lib/scripts/<distro>.ts` using shared helpers from `src/lib/scripts/shared.ts`, and re-export it from `src/lib/scripts/index.ts`.
3. Wire both full-script generation in `generateInstallScript()` and one-liner generation in `generateCommandline()` inside `src/lib/generateInstallScript.ts`.
4. Add upstream repository verification to `scripts/verify-packages.mts` and `bash -n` test coverage in `src/__tests__/scripts.test.ts`.

---

## 8. Pull Request Checklist

- [ ] Package names verified against live upstream indexes (`npm run verify:pkgs` passes with 0 errors and 0 warnings).
- [ ] AUR, RPM Fusion, and Nix unfree metadata files updated where required.
- [ ] Local icons synced (`npm run sync:icons`) and committed alongside `src/lib/icon-manifest.json`.
- [ ] Distro-specific unavailability instructions placed in `unavailableReasons` rather than leaked across distros.
- [ ] `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` all pass cleanly.
