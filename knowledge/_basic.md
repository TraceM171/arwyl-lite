# Arwyl Lite — Knowledge Base Index

Arwyl Lite is structured knowledge-tree conventions and agent tooling for agent-assisted development: a six-kinds taxonomy (index / status / model / decision / audit / pattern) plus a per-X convention for organizing a project's `knowledge/` tree, packaged as a Claude Code plugin — skills `reflect`, `curate`, `knowledge-org`; a `SessionStart` hook; a status line script — and, for OpenCode 2.x, a plugin package that adds the knowledge-tree contract to every request, registers adapted copies of the same `reflect`/`curate`/`knowledge-org` skills, appends a status-budget note, and (as a TUI half, in every folder) draws a status bar — all from the plugin, nothing written into the project (`decision-multi-tool-integration.md`, `opencode-port/decision-package-install.md`). A sibling plugin, `arwyl-extras` (`arwyl-extras/`), ships capabilities with no knowledge-tree dependency: `handoff`, `secret-capture` and `thorough` on Claude Code, `secret-capture` alone on OpenCode — see `decision-plugin-split.md`.

For current state, see `status.md`. For distribution and design mechanics, see `stack.md`. A choice still in force, and why, is a `decision-*.md` file: the five at this level govern more than one domain; the rest live in the domain they govern.

## Subdirectory map

| Path | Contents |
|------|----------|
| `_basic.md` | this file — project index |
| `status.md` | current version, recent changes, open items |
| `stack.md` | distribution and design mechanics — what we use and how it works |
| `decision-versioning.md` | explicit semver, bumped on every ship (both `plugin.json`s and both OpenCode `package.json`s) — why, and the SHA-versioning alternative rejected |
| `decision-plugin-split.md` | why `arwyl-extras` is a separate plugin from `arwyl-lite`, and the test that sorts a capability into it |
| `decision-multi-tool-integration.md` | why each tool gets real adapted copies, not a shared abstraction — and what stays out of the OpenCode port |
| `decision-mechanism-over-prose.md` | when a rule gets a mechanism instead of more wording — why, and the bar |
| `decision-nudge-thresholds.md` | when both status lines show `reflect?` and `curate?` — the numbers, why, and what was rejected |
| `conventions/` | the knowledge-tree conventions and the `arwyl-lite` machinery that delivers and enforces them on Claude Code (rule docs, skills, hooks, status line), with the field studies they came from |
| `extras/` | `arwyl-extras`' capabilities — `handoff`, `secret-capture`, `thorough` — their scope decisions, evidence, live tests and incidents |
| `opencode-port/` | the OpenCode integration — the two 2.x packages and their status bar, and the closed 1.x port before them |
| `_curated.md` | reserved marker — UTC timestamp of the last `curate` pass, read by the status line |
| `.local/_basic.md` | owner-specific context |

Dated records cite other files by bare name, written before the files were grouped into domains (2026-12-17): there, a bare `status.md`, `stack.md` or `_basic.md` means the top-level file, `.local/…` means `knowledge/.local/`, and every other file name is unique across the tree. Consumer projects are never named here — they are "the field-test consumer", "the mobile-app consumer", "the research consumer", "the agent-harness consumer".

## Read order

1. This file
2. `status.md` — current state
3. `stack.md` — when a task touches distribution, versioning, or how a mechanism works
4. A domain's `_basic.md` — when a task touches that domain
5. `decision-*.md` — when a settled choice is being questioned or built on

## What this project is

The product is `claude_code/` (plugin `arwyl-lite`) and `arwyl-extras/` (plugin `arwyl-extras`) — two independently installable Claude Code payloads, both from the same `arwyl-lite-marketplace` (see root `README.md`; why two, `decision-plugin-split.md`) — plus `opencode/` and `arwyl-extras/opencode/`, two installable opencode 2.x plugin packages with real adapted copies rather than a shared abstraction (`decision-multi-tool-integration.md`, `opencode-port/decision-package-install.md`; the 1.x port is the closed `opencode-port/deploy-2026-09-12-opencode-support.md`). This `knowledge/` tree is Arwyl Lite dogfooding its own conventions on itself — it is not the product.

## Philosophy

Design-first, and rules are added from concrete failure modes observed in a real consumer, not from speculative design — see `conventions/decision-taxonomy-kinds.md`, `conventions/audit-2026-07-29-field-study-curate.md`, `conventions/audit-2026-08-29-field-study-mobile-app.md`. Departures from that bar are recorded where they were made, not blurred:

- **Preventive, reasoned not measured** — "Place for retrieval" (`conventions/decision-retrievability.md`); the frozen-file exemption to the mega-file rule and the top-level home for cross-cutting decisions (`conventions/audit-2026-07-29-field-study-curate.md`, Findings 4 and 6).
- **Traced to an observed misfile, shipped as untested prose** — the plan-slot / plan-completion fix (`conventions/audit-2026-08-29-field-study-mobile-app.md`, Finding 1).
- **Met harder** — the contradiction prohibition, reproduced in a control arm before shipping (`conventions/audit-2026-07-29-field-study-curate.md`, A/B test).

Where prose is the wrong instrument, a rule is not the answer at all — `decision-mechanism-over-prose.md`.
