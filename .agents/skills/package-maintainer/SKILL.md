---
name: package-maintainer
description: >-
  Audits, verifies, updates, and adds application package mappings across all 9
  TuxMate package ecosystems (Ubuntu, Debian, Arch/AUR, Fedora/RPM Fusion,
  openSUSE, Nixpkgs, Flathub, Snapcraft, and Homebrew). Use this skill whenever
  checking for outdated/renamed/removed packages, resolving package bug reports,
  or researching and adding new applications to src/lib/apps/*.json.
---

# TuxMate Package Maintainer Skill

Follow this two-layer protocol (deterministic upstream index verification + parallel distro-specialist agent research) whenever maintaining or expanding TuxMate's catalog.

## 1. Run Deterministic Index Verification First

Never guess package names from memory. Always run the live index verifier first:

```bash
# Full audit across all 9 ecosystems + metadata registries
npm run verify:pkgs

# Machine-readable JSON output
npm run verify:pkgs -- --json

# Targeted check on specific ecosystems (comma-separated)
npm run verify:pkgs -- --distro=arch,fedora,nix
```

`scripts/verify-packages.mts` queries authoritative upstream metadata directly:
- **Arch + AUR:** `geo.mirror.pkgbuild.com` (`core.db`, `extra.db`, `multilib.db` `%NAME%` & `%PROVIDES%`) + AUR RPC v5, cross-checked against `src/lib/aur-packages.json`.
- **Ubuntu & Debian:** Ubuntu `26.04` (`main`, `universe`, `multiverse`) and Debian `trixie` (`main`) `Packages.gz` (`Package` & `Provides`).
- **Fedora + RPM Fusion:** Fedora `44` (`releases` + `updates`) and RPM Fusion `44` (`free` + `nonfree`) `primary.xml`, cross-checked against `src/lib/fedora-rpmfusion.json`.
- **openSUSE:** Tumbleweed `oss` + `non-oss` `primary.xml`.
- **Nixpkgs:** `channels.nixos.org/nixos-unstable/packages.json.br`, cross-checked for `meta.broken` and `meta.unfree` (`src/lib/nix-unfree.json`).
- **Flathub:** `flathub.org/api/v2/appstream`.
- **Snapcraft:** `api.snapcraft.io/v2/snaps/info/<name>` (`stable` channel + `--classic` confinement check).
- **Homebrew:** `formulae.brew.sh/api/{formula,cask}/<name>.json` (existence, `disabled`, and `deprecated` checks).

## 2. Run the Parallel Multi-Distro Research Workflow

When `npm run verify:pkgs` flags broken/renamed packages—or when researching newly requested applications across all 9 distros—run the multi-agent workflow script using `run_workflow` (read the `run-workflow` skill if needed):

- Workflow script: [maintain-packages.py](../../../scripts/workflows/maintain-packages.py)
- Modes via `Args`:
  - **Audit & Fix Mode (default):** `Args={}` — runs `verify:pkgs -- --json`, partitions findings by distro family (`arch`, `deb-ubuntu`, `rpm-suse`, `nix`, `universal`), and spawns parallel specialist agents to find verified replacements or recommend target removal.
  - **New App Research Mode:** `Args={"new_apps": ["App Name 1", "App Name 2"]}` — fans out all 5 distro-family specialist agents in parallel to research exact official package targets, metadata requirements (`aur-packages.json`, `fedora-rpmfusion.json`, `nix-unfree.json`), icons, and unavailability notes.

## 3. Apply & Re-Verify

1. Apply the verified updates to `src/lib/apps/<category>.json` and any required metadata file (`aur-packages.json`, `fedora-rpmfusion.json`, `nix-unfree.json`).
2. Ensure `unavailableReason` does not claim `"not available as a Snap package"` without also mentioning Homebrew if `targets.homebrew` is absent.
3. Re-run `npm run verify:pkgs` and `npm test` until **0 errors and 0 warnings** remain.
