# TuxMate Engineering & Agent Guidelines

TuxMate (`https://tuxmate.com`) is a static Next.js 16 (App Router) + TypeScript cross-distro Linux package command and shell-script generator supporting 11 package ecosystems.

## 1. Maintainer Doctrine & Code Standards

- **Zero Politeness-Merges:** Evaluate pull requests, issues, and feature proposals strictly on technical correctness, long-term maintainability, and architectural fit. Reject band-aid patches over root causes, unverified package names, destructive refactors, and unrequested distro expansions.
- **Zero Slop:** Never leave dead files, unused exports, unreferenced dependencies, duplicate state logic, or conversational/explanatory filler comments. Comments are permitted only for non-obvious invariants (e.g., POSIX file-descriptor redirection or shell word-splitting rules).
- **Direct React State Only:** Never trigger UI behavior via `document.querySelector(...).click()` or global `zoom` CSS hacks. All keyboard shortcuts and UI controls must invoke typed React handlers directly.
- **Git & Branch Discipline:** Never commit directly to `main`. Use focused branches (`feat/*`, `fix/*`, `refactor/*`, `ci/*`, `chore/*`) and imperative Conventional Commits.
- **Approval Gate for Public GitHub Actions:** Never post PR/issue comments, submit reviews, merge/close PRs, or push to contributor branches without first showing the exact proposed text/action to the user and getting explicit approval. Draft public comments in short, plain, natural human phrasing (no em dashes, no bloated or AI-sounding filler).

## 2. Architecture & Single Sources of Truth

- `src/lib/apps/*.json` — Category-partitioned application catalog (288 apps across 17 categories).
- `src/lib/data.ts` — Supported `DistroId` definitions, `AppData` types, and availability predicates.
- `src/lib/generateInstallScript.ts` — Canonical entry point for both `generateInstallScript()` (full Bash/Nix output) and `generateCommandline()` (one-liner output). Do not duplicate command-building logic in hooks or components.
- `src/lib/scripts/*.ts` — Per-ecosystem script generators (`ubuntu`, `debian`, `arch`, `fedora`, `opensuse`, `void`, `chimera`, `nix`, `flatpak`, `snap`, `homebrew`) and `shared.ts` POSIX/Bash helpers.
- Metadata registries:
  - `src/lib/aur-packages.json` — AUR packages that do not end in `-bin`, `-git`, or `-appimage`.
  - `src/lib/fedora-rpmfusion.json` — Fedora targets requiring RPM Fusion (`free` or `nonfree`).
  - `src/lib/chimera-user.json` — Chimera Linux targets requiring `chimera-repo-user`.
  - `src/lib/nix-unfree.json` — Nixpkgs attributes marked `meta.unfree = true`.
  - `src/lib/nix-modules.json` — Nixpkgs targets that require NixOS module options (`programs.*`, `services.*`, `virtualisation.*`).
  - `src/lib/post-install-notes.json` — Optional systemd/group post-install setup hints printed after native Linux installs.
  - `src/lib/unavailable/*.json` — Modular per-distro unavailable install guides (`src/lib/unavailable/index.ts`).
  - `src/lib/verified-flatpaks.json` — Deterministically synced Flathub verified app IDs (`npm run sync:flatpaks`).
  - `src/lib/verified-snaps.json` — Verified Snap Store publisher allowlist (checked against live Snapcraft API by `verify:pkgs`).
- `scripts/verify-packages.mts` — Live upstream repository index verifier across all 11 ecosystems.

## 3. Strict Package Repository Law

Every target in `src/lib/apps/*.json` must succeed unattended on a clean install of the target ecosystem without adding untrusted PPAs, COPRs, OBS home repos, or vendor `curl | sudo bash` repo scripts:

| Ecosystem (`DistroId`) | Allowed Repositories & Rules |
| :--- | :--- |
| `ubuntu` | Ubuntu latest LTS (`26.04` `main`, `universe`, `multiverse` on `amd64`). Use `steam-installer` for Steam. |
| `debian` | Debian Stable (`trixie` `main` on `amd64`). No `contrib`/`non-free` unless explicitly handled. |
| `arch` | Official (`core`, `extra`, `multilib`) + AUR. Any AUR target without `-bin`/`-git`/`-appimage` **must** be listed in `src/lib/aur-packages.json`. |
| `fedora` | Fedora latest stable (`44` official + updates) + **RPM Fusion (`free` / `nonfree`)**. Any target requiring RPM Fusion **must** be listed in `src/lib/fedora-rpmfusion.json`. No COPR or Terra repos. |
| `opensuse` | openSUSE Tumbleweed official `oss` and `non-oss` repos only. No Packman or OBS user repos. |
| `void` | Void Linux official free `current` repo (`x86_64-repodata`). No nonfree or third-party repos. |
| `chimera` | Chimera Linux official `main` and `user` repos (`APKINDEX.tar.gz`). Any `user`-only target **must** be listed in `src/lib/chimera-user.json`. |
| `nix` | `nixos-unstable` exact attribute path (e.g., `kdePackages.kdenlive`, not top-level aliases if removed). Any `meta.unfree` package **must** match `src/lib/nix-unfree.json`. |
| `flatpak` | Exact case-sensitive Flathub AppStream ID (`flathub.org/api/v2/appstream`). |
| `snap` | Existing Snap Store package with a published `stable` channel. Classic-confinement snaps **must** include `--classic` (e.g., `"code --classic"`). |
| `homebrew` | Active, non-disabled, non-deprecated Homebrew formula or `--cask <token>` (`formulae.brew.sh`). Do not include macOS Gatekeeper-disabled casks. |

When an app is unavailable in an ecosystem, omit that key from `targets` and provide an accurate `unavailableReason` if special context applies.

## 4. Shell Script Safety Invariants

- All generated Bash scripts start with `set -euo pipefail`, `umask 022` (with private `0600` log files created atomically via `mktemp`), and an explicit system `PATH` (ecosystems outside `/usr/bin` such as Homebrew must evaluate `shellenv` from known prefixes before `command -v`).
- Interpolate application display names and package targets strictly via `escapeShellString()`.
- `info()`, `warn()`, `success()`, `error()`, and `skip()` in `shared.ts` already write formatted output to `>&3` (user TTY) and plain output to stdout/stderr (log file). Do **not** append redundant `>&3` to calls to those functions.
- Always use real `\n` newlines in TypeScript template/string literals when assembling shell or Nix output; generated scripts are syntax-checked with `bash -n` in `src/__tests__/scripts.test.ts`.

## 5. Mandatory Verification Commands

Run all checks before opening or merging any PR:

```bash
npm run lint          # ESLint static analysis
npm run typecheck     # TypeScript strict check (tsc --noEmit)
npm test              # Vitest unit + bash -n syntax test suite
npm run build         # Next.js static export build (./out)
npm run verify:pkgs   # Live upstream check across all 11 package indexes (required when touching src/lib/apps/ or metadata JSONs)
```
