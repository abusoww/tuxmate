"""Antigravity multi-agent adversarial code & script auditor for TuxMate.

Invoke via `run_workflow`:
  - Full repository audit (all 4 domains):
      run_workflow(ScriptPath="/home/klass/tuxmate/scripts/workflows/audit-repo.py",
                   Cwd="/home/klass/tuxmate",
                   Description="Run 4-agent adversarial audit across TuxMate")
  - Targeted domain audit:
      run_workflow(ScriptPath="/home/klass/tuxmate/scripts/workflows/audit-repo.py",
                   Cwd="/home/klass/tuxmate",
                   Args={"domains": ["shell", "state"]},
                   Description="Audit shell scripts and state logic")
"""

import json
import shutil
import subprocess

AUDIT_DOMAINS = [
    {
        "id": "shell",
        "role": "Shell & Linux Runtime Auditor",
        "files": (
            "src/lib/scripts/shared.ts, src/lib/scripts/ubuntu.ts, src/lib/scripts/debian.ts, "
            "src/lib/scripts/arch.ts, src/lib/scripts/fedora.ts, src/lib/scripts/opensuse.ts, "
            "src/lib/scripts/void.ts, src/lib/scripts/chimera.ts, src/lib/scripts/nix.ts, "
            "src/lib/scripts/flatpak.ts, src/lib/scripts/snap.ts, src/lib/scripts/homebrew.ts, "
            "src/lib/generateInstallScript.ts, src/lib/aur.ts, src/lib/rpmFusion.ts, "
            "src/lib/chimeraUser.ts, src/lib/nixUnfree.ts, src/lib/nixModules.ts, src/lib/postInstallNotes.ts"
        ),
        "focus": (
            "Read EVERY single file listed in full. Hunt ruthlessly for real runtime bugs when "
            "a user runs generated Bash scripts or one-liners on a real Linux/macOS laptop:\n"
            "- Partial upgrades or dangerous package-manager flags\n"
            "- set -euo pipefail traps (e.g. arithmetic ((CURRENT++)), local var=$(cmd) SC2155 masking "
            "exit codes, grep returning 1 outside conditionals, unset vars, pipefail aborts)\n"
            "- Word splitting / unquoted variables / command injection in escapeShellString or pkg names\n"
            "- Sudo/doas keepalive background process leaks, subshell/TTY/Polkit hangs under `exec > \"$LOG\" 2>&1`\n"
            "- trap EXIT/INT clobbering, temp file/dir leaks, lock-file race conditions\n"
            "- Distro-specific pitfalls (Ubuntu/Debian debconf, Arch paru/yay, Fedora dnf/RPM Fusion, "
            "openSUSE zypper, Void xbps-install/runit, Chimera doas/apk v3/chimera-repo-user/dinit, "
            "Snap classic/symlink, Homebrew Linux vs macOS, NixOS modules, Flatpak --user scope)\n"
            "- Mismatches between generateCommandline() one-liners and generateInstallScript() full scripts."
        ),
    },
    {
        "id": "state",
        "role": "State, Hooks & Persistence Auditor",
        "files": (
            "src/hooks/useLinuxInit.ts, src/hooks/useKeyboardNavigation.ts, src/hooks/useTheme.tsx, "
            "src/hooks/useTooltip.ts, src/lib/profiles.ts, src/lib/data.ts, src/lib/clipboard.ts, src/app/page.tsx"
        ),
        "focus": (
            "Read EVERY single file listed in full. Hunt for:\n"
            "- URL query parameter (?distro=, ?apps=, ?note=) parsing bugs, crashes, or injection/XSS risks\n"
            "- JSON profile import/export edge cases (malformed JSON, prototype pollution, invalid types, "
            "silent data loss, switching distros or toggling Flatpak fallback leaving stale/unavailable apps selected)\n"
            "- localStorage read/write exceptions (private browsing, quota, corrupt JSON) and SSR hydration mismatches\n"
            "- React hook bugs: stale closures, missing deps, memory leaks on event listeners/timers, "
            "keyboard shortcut collisions (e.g. shortcuts firing inside inputs or breaking browser hotkeys)\n"
            "- Duplicate state or divergence between desktop and mobile flows in src/app/page.tsx."
        ),
    },
    {
        "id": "catalog",
        "role": "Catalog, Metadata & Verifier Auditor",
        "files": (
            "src/lib/apps/*.json, src/lib/unavailable/*.json, src/lib/unavailable/index.ts, "
            "src/lib/aur-packages.json, src/lib/fedora-rpmfusion.json, "
            "src/lib/chimera-user.json, src/lib/nix-unfree.json, src/lib/nix-modules.json, "
            "src/lib/post-install-notes.json, src/lib/verified-flatpaks.json, src/lib/verified-snaps.json, "
            "src/lib/icon-manifest.json, src/lib/tooltips.ts, scripts/verify-packages.mts, "
            "scripts/sync-icons.mts, scripts/fetch-verified-flatpaks.mjs"
        ),
        "focus": (
            "Inspect catalog integrity, metadata registries, unavailable guides, tooltips, and verification scripts:\n"
            "- Shell metacharacters, leading dashes, whitespace, or suspicious URLs in any app target\n"
            "- Metadata drift: apps missing from aur-packages.json / fedora-rpmfusion.json / chimera-user.json / nix-unfree.json, "
            "or orphaned/stale entries in src/lib/unavailable/*.json\n"
            "- Tooltip and unavailable-guide leaks (wrong distro/init commands, broken links, em dashes, misleading instructions)\n"
            "- Blind spots, false negatives, or edge-case bugs in scripts/verify-packages.mts (including Void repodata & Chimera ADBd parsers) and scripts/sync-icons.mts\n"
            "- Duplicate app IDs, broken icon manifest mappings, or inconsistent unavailableReason fields."
        ),
    },
    {
        "id": "infra",
        "role": "UI, PWA, Docker & CI Auditor",
        "files": (
            "src/app/layout.tsx, src/app/globals.css, public/sw.js, public/manifest.json, public/_headers, "
            "Dockerfile, docker-compose.yml, nginx.conf, next.config.ts, wrangler.json, .github/workflows/*.yml, "
            "src/components/header/*.tsx, src/components/sidebar/*.tsx, src/components/command/*.tsx, "
            "src/components/mobile/*.tsx, src/components/share/*.tsx, src/components/app/*.tsx, src/components/common/*.tsx"
        ),
        "focus": (
            "Inspect infrastructure, offline PWA, Docker, CI, SEO, and critical UI components:\n"
            "- Service worker (public/sw.js) caching bugs (stale HTML/JS forever after deploys, broken offline fallback, "
            "caching non-200 responses, missing cache invalidation)\n"
            "- Dockerfile / Nginx config issues (missing security headers, SPA/404 handling, root container, cache headers)\n"
            "- Next.js config, canonical URLs, missing OG images, manifest.json mismatches, analytics script safety\n"
            "- Critical UI / mobile / tablet layout or accessibility bugs (focus traps, broken Escape/backdrop close, "
            "clipboard failures on non-HTTPS/Firefox, horizontal overflow, broken dark/light contrast)\n"
            "- CI blind spots (.github/workflows/ci.yml and docker-build.yml)."
        ),
    },
]

FINDING_SCHEMA = {
    "type": "object",
    "properties": {
        "domain": {"type": "string"},
        "files_inspected": {
            "type": "array",
            "items": {"type": "string"},
        },
        "findings": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "severity": {
                        "type": "string",
                        "enum": ["CRITICAL", "HIGH", "MEDIUM", "LOW"],
                    },
                    "title": {"type": "string"},
                    "file": {"type": "string"},
                    "lines": {"type": "string"},
                    "bug": {"type": "string"},
                    "repro": {"type": "string"},
                    "fix": {"type": "string"},
                },
                "required": ["severity", "title", "file", "lines", "bug", "repro", "fix"],
            },
        },
    },
    "required": ["domain", "files_inspected", "findings"],
}

requested_domains = (args or {}).get("domains") or []
selected_domains = (
    [d for d in AUDIT_DOMAINS if d["id"] in requested_domains]
    if requested_domains
    else AUDIT_DOMAINS
)

phase("Deterministic Pre-Flight Checks")
preflight = {}
for name, cmd in [
    ("lint", ["npm", "run", "lint"]),
    ("typecheck", ["npm", "run", "typecheck"]),
    ("test", ["npm", "test"]),
]:
    proc = subprocess.run(cmd, capture_output=True, text=True)
    preflight[name] = {
        "exit_code": proc.returncode,
        "output_tail": (proc.stdout + "\n" + proc.stderr).strip()[-1500:],
    }
preflight["shellcheck_installed"] = bool(shutil.which("shellcheck"))
log(
    "Pre-flight checks finished: "
    + ", ".join(f"{k}={preflight[k]['exit_code']}" for k in ("lint", "typecheck", "test"))
    + f", shellcheck={preflight['shellcheck_installed']}"
)

phase("Parallel Adversarial Specialist Audit")
log(f"Launching {len(selected_domains)} parallel read-only specialist auditors...")

reports = await parallel(
    selected_domains,
    lambda d: agent(
        prompt=(
            f"You are the {d['role']} conducting a hostile, zero-mercy code audit of TuxMate.\n"
            "Users run TuxMate-generated install scripts with sudo on real laptops — do NOT miss "
            "real bugs, and do NOT invent theoretical fluff or stylistic nitpicks.\n\n"
            f"Target files to read carefully: {d['files']}\n\n"
            f"Audit checklist:\n{d['focus']}\n\n"
            "Rules:\n"
            "1. Read the actual source files before reporting anything.\n"
            "2. Every finding MUST include exact file path, exact line numbers, concrete failure mode / repro, "
            "and exact engineering fix.\n"
            "3. Only report verified, real defects (zero speculation, zero filler). "
            "Classify severity honestly: CRITICAL (breaks user OS / fails sudo install / injection / core outage), "
            "HIGH (real runtime bug / silent failure / state corruption / security gap), "
            "MEDIUM (edge-case bug / stale cache / layout or a11y defect), LOW (minor hygiene / dead code).\n"
            "4. Set domain to '" + d["id"] + "' and list all files you actually inspected."
        ),
        schema=FINDING_SCHEMA,
        role=d["role"],
        type_name="research",
    ),
)

severity_rank = {"CRITICAL": 0, "HIGH": 1, "MEDIUM": 2, "LOW": 3}
all_findings = []
for rep in reports:
    for f in rep.get("findings", []):
        entry = dict(f)
        entry["domain"] = rep.get("domain", "unknown")
        all_findings.append(entry)

all_findings.sort(key=lambda x: severity_rank.get(x.get("severity", "LOW"), 9))

counts = {
    sev: sum(1 for f in all_findings if f.get("severity") == sev)
    for sev in ["CRITICAL", "HIGH", "MEDIUM", "LOW"]
}
log(f"Audit complete: {len(all_findings)} total findings -> {counts}")

print(
    json.dumps(
        {
            "preflight": {
                k: v["exit_code"] if isinstance(v, dict) else v
                for k, v in preflight.items()
            },
            "counts": counts,
            "domains_audited": [d["id"] for d in selected_domains],
            "findings": all_findings,
            "reports": reports,
        },
        indent=2,
    )
)
