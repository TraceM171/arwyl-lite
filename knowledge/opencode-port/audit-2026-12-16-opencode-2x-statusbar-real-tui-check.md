# Audit — the 2.x status bar in the real opencode 2.5 TUI: what held, two defects, one skill fix (2026-12-16)

> **Redacted 2026-12-17.** Project names replaced with the shared tree's generic labels (the owner's rule: no
> project is named here) and links to renamed files updated. No claim, date, finding or conclusion changed. The
> original wording remains in git history.

**Status:** CLOSED 2026-12-16. The fixes are in `decision-opencode-statusline-design.md` (the knowledge row, the
nested knowledge repo) and `decision-secret-capture-scope.md` (the `shell` timeout); this keeps what the check
found. It follows `audit-2026-12-16-opencode-2x-statusbar-port.md`, whose "not tested" list this check mostly closes.

**Who and how:** another Claude session working for the owner (the agent-harness session) loaded branch `opencode-2x` in
the real opencode 2.5 TUI in a lab sandbox, with real DeepSeek sessions (about $0.011) and a copy of the owner's real
global config (the context-watch block and the native Context block hidden). It touched neither this repo nor the
owner's real config, and reported to this session over a cross-session message. Nothing here was seen directly by
this session; it is that session's report.

## What held

- The bar sits at the top of the right panel, below the session title and above MCP, in every folder.
- Its context figure equals the footer's, also right after a real compaction (`8.6K (1%)` in both). The
  `— (compacted)` state never showed: the compaction summary step itself reports usage.
- Edited files: `edited 4 files +4-0`, the three most recent, `+1 more`; each click opens a dialog (edited files with
  +/-, a repo's changed files with +/-, the knowledge read and edited lists); Escape closes it.
- `reflect?` appeared after three knowledge edits in a real 2.x session, was gone after the model loaded the reflect
  skill (the `skill` tool, id `reflect`) and stayed gone after a later non-knowledge edit: the real invocation shape
  is detected.
- Colours are legible in a dark terminal (text `ffffff`, label `808080`, warning `f5a742`) and a light one
  (`101010`, `808080`, `d68c27`).

## Two defects found

1. **The knowledge row was too wide.** `knowledge read 4 (100%) · edited 3 (75%)` is 41 cells and the panel is about
   40, so opencode clipped it to `knowledge read 4 ... · edited 3 (75%)`; on a light terminal the clipping ellipsis
   is drawn in white and vanishes. Any tree of up to 99 files with every file read hit it; a 3-digit count overflowed
   too. Fixed: the row is `knowledge read 4 (100%) · edited 3`, with the percentage on the read count only, and
   every knowledge row is held to 38 cells for the worst realistic counts (`src/statusbar/format.js`, measured by
   `test/statusbar-format.test.js` and by a 38-cell render of a 100-file tree).
2. **A knowledge repo nested in a project repo was invisible.** `findGitRepos` returns only the root when the root is
   a repo, and the knowledge repo line was taken from that list, so a separate `knowledge/` repo under a project repo
   never showed and its changes were unseen. `claude_code/statusline.py` has the same gap (its port copied it). The 2.x
   bar now checks `knowledge/` directly (`isListableRepo`, which honours `.statusline-ignore`); the Python status line
   is unchanged.

Also from the check: the `secret-capture` skill now tells the agent to pass `timeout: 200000` on its `shell` call —
2.x's `shell` waits 120s by default and moves a longer command to the background rather than killing it.

## Not verified by that check

The real terminal's dialog layout (the check's emulator draws modals badly); the `— (compacted)` state between a
compaction and the next step (it did not occur). The `timeout` argument's name on the 2.x `shell` tool was taken from
that report, not read from the tool's schema.
