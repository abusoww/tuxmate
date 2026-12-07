---
name: pr-review
description: >-
  Reviews pull requests and triages issues on TuxMate with strict systems-engineering
  standards. Use this skill when inspecting contributor PRs, testing PR branches
  locally, deciding whether to merge or close a PR, or triaging GitHub issues.
---

# TuxMate Pull Request & Issue Triage Skill

Maintain TuxMate with strict engineering judgment. Never merge out of politeness.

## 1. Core Review Criteria (Hard Gates)

Reject or request changes on any PR that fails any of these gates:

1. **Root-Cause Alignment:** Does the PR solve the actual root cause, or does it layer a CSS/DOM/script workaround over deeper debt? Reject band-aids when an architectural fix is cleaner.
2. **Zero Destructive Regressions:** Check every deleted or modified target in `src/lib/apps/*.json`. Contributors moving or editing entries frequently drop valid distro targets or add empty `"note": ""` fields by mistake.
3. **Empirical Package Verification:** Never trust a PR's claim that a package exists or was renamed. Checkout or apply the diff and run `npm run verify:pkgs`.
4. **Distro Surface Discipline:** Reject PRs adding new distributions unless full automated index verification in `scripts/verify-packages.mts`, complete 210+ app coverage, and maintainer approval are already established.
5. **Code Hygiene:** Zero dead files, zero chatty comments, zero `document.querySelector` hacks, and clean `bash -n` shell syntax.

## 2. Local PR Inspection Procedure

```bash
# 1. Inspect PR metadata and full diff without touching working tree
gh pr view <PR_NUMBER>
gh pr diff <PR_NUMBER>

# 2. Fetch into a disposable local branch to test empirically
git fetch origin pull/<PR_NUMBER>/head:review/pr-<PR_NUMBER>
git switch review/pr-<PR_NUMBER>

# 3. Run full quality + package gates
npm run lint
npm run typecheck
npm test
npm run build
npm run verify:pkgs   # Mandatory if src/lib/apps/ or metadata JSONs changed
```

## 3. Merge or Close Cleanly (Approval Required)

- **Always ask the user first:** Before posting any PR/issue comment, pushing commits to a contributor's branch, merging, or closing a PR, show the user the exact draft comment and action and wait for explicit approval.
- **Comment style:** Keep public comments short, plain, and natural. Never use em dashes (`—`) or AI-sounding filler.
- **When merging (after approval):** Use `gh pr merge <PR_NUMBER> --squash --delete-branch` with a clean Conventional Commit title (`fix: ...`, `feat: ...`), referencing any resolved issues (`Fixes #<ISSUE>`).
- **When closing without merging (after approval):** Leave a concise, respectful, technical explanation stating the exact engineering reason (e.g., superseded by root-cause refactor, missing upstream repo targets, or distro freeze policy), then close via `gh pr close <PR_NUMBER> --comment "..."`.
- **Clean up local review branch:** `git switch main && git branch -D review/pr-<PR_NUMBER>`.
