# The `reflect?` and `curate?` nudge thresholds

**Status:** ACTIVE since 2026-12-24
**Decision:** Both status lines show `reflect?` once **more than 8** knowledge files were edited since the last
`reflect`, and `curate?` once **25** files changed since the last `curate` pass, never within **3 days** of it. The
numbers are constants in `claude_code/statusline.py`, `opencode/src/statusbar/session.js` and `knowledge.js`; change
both tools together.

## Why (current reasoning)

- Live capture makes a few edited files normal: one captured fact is often three (the topic file, `status.md`, an
  index). At "more than 2", a long session of the mobile-app consumer showed `reflect?` at 57 of 85 turn ends, although
  each of its five `reflect` runs cleared it. Above 8 it shows at 9, one stretch with 16–19 files waiting.
- In that consumer's tree of about 100 files, one commit changed 13 files 32 minutes after a `curate` pass, so at 10
  files `curate?` was back at once.
- The 3-day floor: a `curate` reads the whole tree, so another within days is not worth suggesting, however much changed.

## Accepted

- Duplication among 8 or fewer live-captured files is not nudged; `curate` is the backstop.
- A tree under 25 files will practically never be nudged to `curate` again after its first pass.
- Unchanged: the `reflect?` triggers for long work with no knowledge edit, and the no-marker rule (15 files).

## Rejected

- **`curate?` at 30% of the tree's files** — on the agent-harness consumer's 248 files it was rarely reached before the
  next pass.
