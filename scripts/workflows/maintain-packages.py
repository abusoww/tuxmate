"""Antigravity multi-agent workflow for TuxMate package verification and research.

Invoke via `run_workflow`:
  - Audit existing catalog:
      run_workflow(ScriptPath="/home/klass/tuxmate/scripts/workflows/maintain-packages.py",
                   Description="Audit and research flagged package targets across distros")
  - Research new apps to add:
      run_workflow(ScriptPath="/home/klass/tuxmate/scripts/workflows/maintain-packages.py",
                   Args={"new_apps": ["Flutter", "Android Studio"]},
                   Description="Research new applications across all 9 TuxMate ecosystems")
"""

import json

DISTRO_GROUPS = [
    {
        "id": "arch",
        "role": "Arch & AUR Specialist",
        "distros": ["arch"],
        "rules": (
            "Verify against Arch official repos (core, extra, multilib) and AUR RPC v5. "
            "Prefer official repo packages over AUR (-bin/-git). If an AUR package does not "
            "end in -bin, -git, or -appimage, flag that it must be added to src/lib/aur-packages.json."
        ),
    },
    {
        "id": "deb-ubuntu",
        "role": "Debian & Ubuntu Specialist",
        "distros": ["ubuntu", "debian"],
        "rules": (
            "Verify Ubuntu 26.04 LTS (main, universe, multiverse on amd64) and Debian 13 Stable "
            "(trixie main on amd64). Never recommend PPAs or third-party apt repos. Reject legacy "
            "major versions when TuxMate tracks a newer major release (e.g., godot3 vs Godot 4)."
        ),
    },
    {
        "id": "rpm-suse",
        "role": "Fedora, RPM Fusion & openSUSE Specialist",
        "distros": ["fedora", "opensuse"],
        "rules": (
            "Verify Fedora 44 official repos + RPM Fusion (free/nonfree). Any package requiring "
            "RPM Fusion must be listed in src/lib/fedora-rpmfusion.json. Reject COPR/Terra. "
            "For openSUSE, verify strictly against Tumbleweed official oss and non-oss repos (no Packman/OBS)."
        ),
    },
    {
        "id": "nix",
        "role": "Nixpkgs Specialist",
        "distros": ["nix"],
        "rules": (
            "Verify exact attribute path in nixos-unstable (including package sets like kdePackages.*). "
            "Check meta.broken (must be false) and meta.unfree (if true, ensure matching pattern in "
            "src/lib/nix-unfree.json)."
        ),
    },
    {
        "id": "universal",
        "role": "Flathub, Snapcraft & Homebrew Specialist",
        "distros": ["flatpak", "snap", "homebrew"],
        "rules": (
            "Verify exact case-sensitive Flathub AppStream ID, Snap Store stable channel availability "
            "(append --classic if confinement is classic), and active non-disabled/non-deprecated "
            "Homebrew formula or --cask token."
        ),
    },
]

RESULT_SCHEMA = {
    "type": "object",
    "properties": {
        "group": {"type": "string"},
        "recommendations": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "app": {"type": "string"},
                    "distro": {"type": "string"},
                    "action": {"type": "string", "enum": ["set", "remove", "keep"]},
                    "target": {"type": "string"},
                    "metadata_file": {"type": "string"},
                    "rationale": {"type": "string"},
                },
                "required": ["app", "distro", "action", "rationale"],
            },
        },
    },
    "required": ["group", "recommendations"],
}

new_apps = (args or {}).get("new_apps") or []

if new_apps:
    phase("Research New Applications")
    log(f"Researching {len(new_apps)} new app(s) across 5 distro specialist agents: {', '.join(new_apps)}")

    reports = await parallel(
        DISTRO_GROUPS,
        lambda g: agent(
            prompt=(
                f"You are the {g['role']} for TuxMate.\n"
                f"Distros owned: {', '.join(g['distros'])}\n"
                f"Policy: {g['rules']}\n\n"
                f"Research the exact valid package targets for these applications: {json.dumps(new_apps)}.\n"
                "Use official repository indexes/APIs (via curl/python/node in read-only commands or web search) "
                "to confirm every target empirically. Return action='set' with exact target where available, "
                "or action='remove' where unavailable."
            ),
            schema=RESULT_SCHEMA,
            role=g["role"],
            type_name="self",
        ),
    )

    print(json.dumps({"mode": "new_apps", "apps": new_apps, "reports": reports}, indent=2))
else:
    phase("Run Deterministic Index Verifier")
    raw_output = await call_tool(
        "run_command",
        CommandLine="npm run verify:pkgs -- --json || true",
        WaitMsBeforeAsync=10000,
        toolSummary="Run verify:pkgs JSON audit",
    )

    json_start = raw_output.find("{")
    report = json.loads(raw_output[json_start:]) if json_start != -1 else {"findings": []}
    findings = report.get("findings", [])
    log(f"Verifier completed: {len(findings)} finding(s).")

    if not findings:
        print(json.dumps({"mode": "audit", "status": "clean", "findings": []}, indent=2))
    else:
        phase("Parallel Distro Specialist Investigation")
        active_groups = []
        for g in DISTRO_GROUPS:
            group_findings = [f for f in findings if f.get("distro") in g["distros"]]
            if group_findings:
                active_groups.append((g, group_findings))

        reports = await parallel(
            active_groups,
            lambda item: agent(
                prompt=(
                    f"You are the {item[0]['role']} for TuxMate.\n"
                    f"Policy: {item[0]['rules']}\n\n"
                    f"Investigate these {len(item[1])} flagged package finding(s):\n"
                    f"{json.dumps(item[1], indent=2)}\n\n"
                    "Determine for each item whether the package was renamed (action='set' with verified new target), "
                    "needs a metadata registry entry (metadata_file), or was retired/unobtainable in allowed repos "
                    "(action='remove'). Verify empirically against official repo APIs."
                ),
                schema=RESULT_SCHEMA,
                role=item[0]["role"],
                type_name="self",
            ),
        )

        print(json.dumps({"mode": "audit", "findings_count": len(findings), "reports": reports}, indent=2))
