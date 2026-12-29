# The `curate?` nudge threshold

**Status:** ACTIVE since 2026-12-24 (the `reflect?` nudge removed 2026-12-29)
**Decision:** Both status lines show `curate?` once **25** files changed since the last `curate` pass, never within **3 days** of it. The
numbers are constants in `claude_code/statusline.py` and `opencode/src/statusbar/knowledge.js`; change both tools
together. It counts from git. There is no `reflect?` nudge: `conventions/decision-reflect-before-compaction.md`.

The read and edited counts beside it count from the last completed compaction, in both tools: past a compaction the agent holds only
a summary, so files read or edited before it are not files it still knows (owner, 2026-12-26).

## Why (current reasoning)

- In the mobile-app consumer's tree of about 100 files, one commit changed 13 files 32 minutes after a `curate` pass, so at 10
  files `curate?` was back at once.
- The 3-day floor: a `curate` reads the whole tree, so another within days is not worth suggesting, however much changed.

## Accepted

- A tree under 25 files will practically never be nudged to `curate` again after its first pass.
- Unchanged: the no-marker rule (15 files).

## Rejected

- **`curate?` at 30% of the tree's files** — on the agent-harness consumer's 248 files it was rarely reached before the
  next pass.
