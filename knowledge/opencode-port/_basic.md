# OpenCode port — Domain Index

The OpenCode integration: two opencode 2.x plugin packages — `opencode/` (`arwyl-lite`: the contract, the skills, the status-budget note, the status bar) and `arwyl-extras/opencode/` (`secret-capture`) — and the closed 1.x port before them. The ground rule they follow, real adapted copies rather than a shared abstraction, governs both tools: `../decision-multi-tool-integration.md`. What has been seen working on a real opencode host is tracked in `../status.md` Open.

## Files

| File | Contents |
|------|----------|
| `_basic.md` | this file — domain index |
| `decision-package-install.md` | the two OpenCode 2.x packages that register everything from the plugin and write nothing into a project — why, what was retired, and the extras exception |
| `decision-opencode-statusline-design.md` | the OpenCode 2.x status bar: the 1.x bar's rows but its session one, at the bottom of the right panel in every folder (git repos), knowledge rows only with `knowledge/`; why, and what stays out |
| `audit-2026-09-11-opencode-hook-injection-test.md` | live test: OpenCode's `tool.execute.after` can inject model context via `output.output` — unblocked OpenCode Phase 2 |
| `audit-2026-09-11-opencode-bash-async-and-atref-test.md` | live tests: bash-tool detachment mechanics, a 90s+ synchronous call survives with no cap, `@file` pointers don't auto-expand in skill content — shaped OpenCode Phase 3 |
| `audit-2026-09-12-opencode-statusline-feasibility.md` | feature-by-feature statusline port study — narrowed the OpenCode plan's blanket "Not planned" |
| `audit-2026-09-12-opencode-package-install-verification.md` | live verification of the 1.x OpenCode package, both halves, and the two loader bugs it caught (`main` field, missing `knowledge/` gate) |
| `deploy-2026-09-12-opencode-support.md` | closed build record of OpenCode support Phases 1–4 (the 1.x port) — formerly `phases.md`; frozen files citing `phases.md` mean this file |
| `audit-2026-12-15-opencode-2x-port-review.md` | the opencode 2.x port: prototype review, what changed from it, tests run, what is left for the owner's opencode-level check |
| `audit-2026-12-16-opencode-2x-statusbar-port.md` | the 2.x status bar port: sources, what changed from 1.x, typecheck/test/headless-render results, what is left for the owner's TUI capture |
| `audit-2026-12-16-opencode-2x-statusbar-real-tui-check.md` | the bar in the real opencode 2.5 TUI: what held, the too-wide knowledge row, the hidden nested knowledge repo, the `secret-capture` timeout |

## Read order

1. This file
2. `decision-package-install.md`, then `decision-opencode-statusline-design.md` — the 2.x design as it stands
3. The dated records — the 2026-09 ones are the retired 1.x port; read them when a decision points at one
