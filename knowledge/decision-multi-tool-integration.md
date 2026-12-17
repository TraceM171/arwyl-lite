# Multi-tool integration: real adapted copies, not a shared abstraction

**Status:** ACTIVE since 2026-09-11
**Decision:** Each supported tool (`claude_code/` and `opencode/`) gets its own top-level folder holding
real, tool-specific copies of the knowledge-tree conventions — `AGENTS.md` content, skill text, and
enforcement mechanisms where the target tool actually has an equivalent. Nothing is shared as a single
templated source across tools; each folder is adapted to what its tool supports and is free to diverge in
content, not just in path.

## Why (current reasoning)

- The two tools' delivery mechanisms for "always-loaded instructions" are fundamentally different, not
  just differently named. Claude Code inlines `AGENTS.md` into session context via a `SessionStart` hook
  hard-capped at 10,000 characters (`stack.md`) — the entire reason the character-budget mechanism
  (`.githooks/pre-commit`, `AGENTS_MD_BUDGET`) exists. The OpenCode 2.x plugin adds its contract
  (`opencode/src/contract.md`) as a system part on every request, with no hook cap and no `AGENTS.md`
  (`opencode-port/decision-package-install.md`). A shared source file would either carry Claude Code's budget constraint
  into a tool that doesn't need it, or drop the constraint and silently endanger Claude Code. One file cannot
  correctly serve both.
- Enforcement mechanisms don't have 1:1 equivalents. Claude Code's `status-budget` hook fires on
  `PostToolUse` for `Edit|Write|MultiEdit`; OpenCode's nearest hook is `tool.execute.after` — a different
  event/payload shape needing its own adapter, which does inject context back into the model, by mutating
  `output.output` (`opencode-port/audit-2026-09-11-opencode-hook-injection-test.md`; on 2.x `result.content`). The
  `SessionStart` hook has no OpenCode job at all: the plugin registers the contract and skills itself and
  writes nothing into the project, so there is no scaffold step either (`opencode-port/decision-package-install.md`).
- Some components have no OpenCode equivalent at any fidelity: the `thorough` skill's `deep`/`max` levels
  (rest on Claude Code session-ID and subagent-transcript-path internals) and the status line's rate-limit
  countdowns. The status line itself ports through a different mechanism: a TUI plugin in the right panel,
  with dialogs in place of OSC8 hyperlinks (`opencode-port/decision-opencode-statusline-design.md`; the 1.x `sidebar_footer`
  version was retired and re-ported for 2.x). Forcing these into a shared abstraction
  would mean designing to the lowest common denominator, degrading the Claude Code version to accommodate a
  tool that cannot run the mechanism at all.
- The one place this repo *does* share a single source shows where sharing fits: `claude_code/reflect.md` /
  `curate.md` / `KNOWLEDGE_ORG.md` (the Option-B manual-install source) are served to the plugin path
  through symlinks — `claude_code/skills/{reflect,curate,knowledge-org}/SKILL.md` are git mode `120000`
  links, not copies (`extras/incident-2026-07-31-arwyl-extras-symlink.md`). That works because both sides are the
  *same* tool's two install paths reading identical content. The OpenCode copies are a different tool and
  are expected to actually diverge in content, not merely in location.

## Rejected

- **Single shared source + per-tool templating/build step** — rejected: the two tools' constraints
  (character budgets, hook contracts, available mechanisms) differ enough that the templating layer
  itself would become the thing needing the most maintenance, and it obscures which tool a given line of
  prose is actually written for.
- **Symlink/hardlink sharing between `claude_code/` and `opencode/`** (mirroring the existing
  Option-B/plugin symlink pattern) — rejected: that pattern works because both sides are the
  *same* tool's two install paths reading identical content. `claude_code/` and `opencode/` are different
  tools with different delivery mechanisms, so identical content isn't even the goal here.
- **One `AGENTS.md` with tool-conditional sections** — rejected: makes the file larger for both tools,
  reintroduces the dynamic-content-in-a-static-load problem the character-budget mechanism exists to
  prevent for Claude Code, and buries which paragraph applies to which reader.

## Consequences accepted

- Two contract bodies (`claude_code/AGENTS.md`, `opencode/src/contract.md`) and two sets of `SKILL.md` files to keep in sync by hand when a shared rule
  changes — a cost Claude Code's own two install paths do not pay, since they share one file (above).
  OpenCode keeps it to one source copy: `opencode/skills/*/SKILL.md` is the only copy in this repo, the one
  the plugin registers — no top-level `opencode/KNOWLEDGE_ORG.md`/`reflect.md`/`curate.md` duplicates exist
  or are needed (`opencode-port/deploy-2026-09-12-opencode-support.md`, Phase 1; `opencode-port/decision-package-install.md`).
- Distribution models diverge. Claude Code caches an installed plugin keyed by `plugin.json`'s `version`
  (`decision-versioning.md`) and needs a bump-and-reinstall cycle to reach an existing install. OpenCode
  loads each package by path straight from disk, so an edit is live at the next load — no cache-staleness
  class of bug to design around. The packages' `version`s are bumped per ship all the same (owner call,
  2026-09-12 — `decision-versioning.md`). **This is about the ground rule (real adapted copies, not shared
  content) — it does not mean OpenCode lacks a real package mechanism:** `opencode/` and
  `arwyl-extras/opencode/` are real packages, path-installable today and npm-publishable later with no
  structural change (`opencode-port/decision-package-install.md`).
- OpenCode carries the one mechanism that matters most to the rules: the character-budget check is
  `opencode/src/status-budget.js` — a from-scratch JS reimplementation of the Python hook's algorithm, not a
  shell-out, since the plugin already runs in-process and a subprocess per tool call is needless overhead
  (`decision-mechanism-over-prose.md`). The status line's `reflect?`/`curate?` nudge and git/knowledge display
  are the `opencode/` package's TUI half (`opencode-port/decision-opencode-statusline-design.md`;
  `opencode-port/audit-2026-09-12-opencode-statusline-feasibility.md` has the feature-by-feature breakdown). One
  `arwyl-extras` mechanism has no OpenCode counterpart yet: the `sweep-secrets` `Stop`-hook backstop —
  deferred, `extras/decision-secret-capture-scope.md`.
- **`thorough`, all levels, is excluded from the OpenCode port entirely, for now** (narrowed 2026-09-12 on
  owner call — an earlier draft excluded only `deep`/`max`). `deep`/`max` and the `investigator` subagent's
  fan-out/checkpoint/resume machinery are built on Claude Code session IDs and
  `~/.claude/projects/.../subagents/agent-*.jsonl` transcript paths, with no researched OpenCode
  equivalent — porting on a guess contradicts this project's own evidence-first bar
  (`extras/decision-thorough-skill.md`). `standard` has no such dependency and could technically port on its own,
  but is not being split out and shipped separately; revisit as its own decision if wanted later rather
  than assumed back in.

## Deliberation

- Session 2026-09-11 (this repo) — the user asked for a plan to add OpenCode support; a component-by-
  component review of `claude_code/` and `arwyl-extras/` against OpenCode's documented rules/commands/
  agents/config/plugins/skills systems (`opencode.ai/docs/`) produced this ground rule and the phased plan,
  closed as `opencode-port/deploy-2026-09-12-opencode-support.md`.
- Session 2026-12-15 (this repo) — the OpenCode port rebuilt for 2.x as two plugin packages
  (`opencode-port/audit-2026-12-15-opencode-2x-port-review.md`); the ground rule held, the 1.x pieces it had produced
  (`AGENTS.md` copy, manifest sync) were retired and the statusline TUI was re-ported for 2.x the next day
  (`opencode-port/audit-2026-12-16-opencode-2x-statusbar-port.md`).
