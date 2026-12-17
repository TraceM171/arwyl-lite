# Extras — Domain Index

`arwyl-extras`' capabilities — `handoff`, `secret-capture`, and `thorough` with its `investigator` agent — none of which needs a knowledge tree (`../decision-plugin-split.md`): their scope decisions, the evidence and live tests behind them, and what broke. The OpenCode copy of `secret-capture` is covered by `decision-secret-capture-scope.md`; the package that ships it is in `../opencode-port/`.

## Files

| File | Contents |
|------|----------|
| `_basic.md` | this file — domain index |
| `decision-secret-capture-scope.md` | why `secret-capture` has no guard hook, no MCP-tool interface, and (on OpenCode) no sweep backstop — yet |
| `decision-thorough-skill.md` | leveled `thorough` skill (any domain, not investigation-only) — why leveled/opt-in, not a blanket mechanism |
| `audit-2026-08-31-thorough-skill-evidence.md` | evidence review behind `decision-thorough-skill.md`: N=1 failure, a clean prose-fix retest, one counter-instance |
| `audit-2026-08-31-thorough-skill-external-techniques.md` | same-day external corroboration: Anthropic's multi-agent research system, sourcing/coverage fixes applied |
| `audit-2026-09-01-thorough-resume-design.md` | five live tests behind the `0.3.3` speed-lever/resume redesign: notification independence, subagent transcript paths, same- and cross-session resume-by-ID |
| `audit-2026-09-01-thorough-second-deep-run.md` | second real `deep` run: write-token duplication measured (triples), a real cross-account resume case that bypassed `SendMessage`-by-ID, `0.3.4` fixes |
| `audit-2026-09-02-field-study-thorough-deep.md` | first full `deep` completion (a fourth consumer): a non-collapsing checklist status line and an over-length `investigator` report, both fixed in `0.3.5` |
| `incident-2026-07-31-arwyl-extras-symlink.md` | `arwyl-extras` shipped an empty `handoff` skill — a `git mv`'d symlink, not content |
| `incident-2026-07-31-capture-secret-cleanup-bug.md` | `set -e` silently skipped `capture-secret.sh`'s cleanup on every non-happy-path exit |
| `incident-2026-07-31-secret-capture-auto-mode-block.md` | `secret-capture` categorically blocked under Claude Code auto mode; works under manual |
| `incident-2026-08-31-arwyl-extras-invalid-agents-key.md` | `0.3.0` failed to install: explicit `agents` manifest key rejected — no real plugin uses one |
| `incident-2026-09-01-thorough-deep-session-limit.md` | first real `deep` dispatch: cap/model/effort confirmed as designed, but burned a near-full 5-hour session window |

## Read order

1. This file
2. The capability's `decision-*.md` — scope, design, and what is still open
3. The dated records — when the decision or `../status.md` points at one
