# Conventions — Domain Index

The knowledge-tree conventions themselves — the six kinds, placement, and the rules `AGENTS.md`, `KNOWLEDGE_ORG.md`, `reflect` and `curate` carry — and the `arwyl-lite` machinery that delivers and enforces them on Claude Code (the `SessionStart` and status-budget hooks, the status line), with the field studies the rules came from. How the mechanisms work: `../stack.md`. When a rule earns a mechanism instead of more wording: `../decision-mechanism-over-prose.md`. The OpenCode copies of the same rules: `../opencode-port/`.

## Files

| File | Contents |
|------|----------|
| `_basic.md` | this file — domain index |
| `decision-taxonomy-kinds.md` | the six kinds — why, and the alternatives rejected |
| `decision-retrievability.md` | retrievability as a second placement axis — why (preventive) |
| `decision-gather-first.md` | the contract opens with gathering, by subject and by kind of work, and again after a compaction — why, limits, alternatives rejected |
| `decision-agents-md-budget.md` | `AGENTS.md`'s 9,000-character budget is fixed — why it no longer gets raised |
| `decision-reflect-before-compaction.md` | when `reflect` runs: by the agent, before it compacts; why there is no `reflect?` nudge, and the alternatives rejected |
| `audit-2026-07-17-retrievability-burial-test.md` | the burial test: design, results, why it didn't reproduce |
| `audit-2026-07-29-field-study-curate.md` | field study of the field-test consumer's first curate pass: 6 findings, what worked |
| `audit-2026-08-29-field-study-mobile-app.md` | field study of a second consumer (mobile app): 1 confirmed gap (plan-slot / plan-completion), rule fixes in `0.1.25`, and what's working confirmed at N=2 |
| `audit-2026-09-08-field-study-live-capture.md` | field study of the agent-harness consumer: live-capture fan-out on unconfirmed conclusions, 6 capture rounds for one open question in one session; fixed in `0.1.27` |
| `audit-2026-12-26-field-study-rule-gaps.md` | field study of a mobile-app consumer on the OpenCode package: four gaps in the shipped rules (pruning, index check, commits, decision premises); changed in `0.1.31` |
| `audit-2027-01-01-field-study-gather-first.md` | field study of a mobile-app consumer: rules for a kind of work not opened when it starts; the new wording replayed against the old, 39 runs |
| `incident-2026-09-02-statusline-unborn-branch-knowledge-repo.md` | `knowledge:` git segment silently dropped for a freshly `git init`'d, zero-commit `knowledge/` repo; fixed in `0.1.26` |

## Read order

1. This file
2. The `decision-*.md` a task touches — the rule as it stands, and why
3. The dated records — when a decision or `../status.md` points at one
