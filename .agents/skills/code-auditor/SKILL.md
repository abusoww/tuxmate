---
name: code-auditor
description: >-
  Runs a full-repository adversarial security, shell-runtime, state, catalog,
  and infrastructure audit on TuxMate using deterministic checks plus four
  parallel specialist agents. Use whenever auditing the codebase for hidden
  bugs, verifying script safety before a release, or checking repo cleanliness.
---

# TuxMate Code & Script Auditor Skill

Use this skill whenever asked to audit TuxMate for hidden bugs, shell script safety issues, state/persistence edge cases, catalog invariants, or infrastructure/PWA/CI gaps.

Never assume passing syntax tests (`bash -n`) or unit tests means the codebase is bug-free. Users run TuxMate-generated scripts with `sudo` on real Linux systems.

## 1. Run the Multi-Agent Audit Workflow

Invoke the 4-agent parallel workflow via `run_workflow` (read `run-workflow` skill if needed):

- **Workflow script:** [audit-repo.py](../../../scripts/workflows/audit-repo.py)
- **Working directory:** `/home/klass/tuxmate`
- **Optional `Args`:**
  - `{}` (default) — audits all 4 domains (`shell`, `state`, `catalog`, `infra`)
  - `{"domains": ["shell", "state"]}` — run targeted specialist auditors only

### Audit Domains

1. **Shell & Linux Runtime Auditor (`shell`):** Inspects `src/lib/scripts/*.ts`, `src/lib/generateInstallScript.ts`, `src/lib/aur.ts`, `src/lib/rpmFusion.ts`, `src/lib/nixUnfree.ts`. Hunts for partial upgrades, `set -euo pipefail` traps, `SC2155`/`SC2086` word-splitting bugs, sudo/Polkit mismatches under redirected stdout, background keepalive process leaks, `trap` clobbering, quoting/injection flaws, and distro-specific package manager pitfalls.
2. **State, Hooks & Persistence Security Auditor (`state`):** Inspects `src/hooks/*.ts`, `src/lib/profiles.ts`, `src/lib/data.ts`, `src/app/page.tsx`. Hunts for malformed `?s=` URL crashes, JSON profile validation bypasses, prototype pollution, `localStorage` corruption, hydration mismatches, race conditions, and state desync across distro switches or Flatpak fallback toggles.
3. **Catalog, Metadata, Tooltips & Verifier Auditor (`catalog`):** Inspects `src/lib/apps/*.json`, `src/lib/*.json`, `src/lib/tooltips.ts`, `scripts/*.mts`, `scripts/*.mjs`. Hunts for shell metacharacters in targets, metadata drift (`aur-packages.json`, `fedora-rpmfusion.json`, `nix-unfree.json`), cross-distro tooltip leaks, icon mismatches, and blind spots in `verify-packages.mts`.
4. **UI, Mobile, PWA, Docker & CI Auditor (`infra`):** Inspects `src/components/**/*.tsx`, `src/app/layout.tsx`, `src/app/globals.css`, `public/sw.js`, `public/manifest.json`, `Dockerfile`, `docker-compose.yml`, `next.config.ts`, `wrangler.json`, `.github/workflows/*.yml`. Hunts for service worker stale-cache traps, missing security/cache headers, keyboard/a11y traps, responsive overflow bugs, SEO/OG gaps, and CI blind spots.

## 2. Report-First Protocol

By default, do **not** auto-edit application code during an audit:

1. Deduplicate findings returned by the workflow and verify every reported file path and line number directly against disk (drop any false positive immediately).
2. Rank verified findings strictly by severity:
   - **CRITICAL:** Can break a user's OS, fail an unattended `sudo` install, execute unintended commands, or break core site functionality.
   - **HIGH:** Real runtime bug, silent failure, state corruption, broken UX flow, or security hardening gap.
   - **MEDIUM:** Edge-case bug, stale cache/config, accessibility/layout glitch, or maintainability hazard.
   - **LOW:** Minor hygiene, dead code, or cosmetic polish.
3. Save the full report with concrete file links, repro scenarios, and recommended fixes to a git-ignored local note (`notes/audit-YYYY-MM-DD.md`), then present a crisp summary and wait for user approval on which batch to fix.

## 3. Hard Verification After Fixes

Whenever fixing audit findings:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

If `shellcheck` is installed locally (and always on CI), `npm test` also validates generated scripts with `shellcheck`.
