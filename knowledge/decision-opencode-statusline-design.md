# OpenCode status bar: the 1.x bar's rows, at the bottom of the right panel, every folder, knowledge rows only where `knowledge/` is

**Status:** ACTIVE since 2026-09-12 (1.x `sidebar_footer` port). Retired with the 1.x package and re-ported for
opencode 2.x on 2026-12-15, at the owner's request after the first 2.x brief had left it out
(`decision-package-install.md`). Revised 2026-12-16 after the owner's setup run: the 2.x port had drifted from the 1.x
bar (a context row, a model row, an edited-files list, words in the counts row) and was put back to the 1.x format.
The 1.x file is in git history: `opencode/plugins/statusline.tui.tsx`.
**Decision:** The status bar is the `./tui` half of the `opencode/` package (`src/tui.tsx`, plugin id
`arwyl-lite-tui`). It draws the **same rows as the 1.x bar, in the same format and colours**, and claims
`sidebar.footer` by `prepend` — one claim, in one place only — so it stands at the bottom of the right panel as the
1.x bar did, just above the host's own directory line. It only reads — it cannot change a request or call a model.

Top to bottom (`src/statusbar/format.js` holds the text of every row; muted = label, normal = value):

- **Every folder:** `session +A-D` (muted `session `, normal `+A-D`; `+0-0` before any edit, as Claude Code's line
  prints it), then one row per git repo up to three levels under the folder: `● label branch ↑a↓b +ins-del` (the dot
  coloured by the repo's state, the diff only when there is one). Repo discovery honours `.statusline-ignore`.
- **Only where the folder has `knowledge/`** (decided on every refresh, not at setup): one blank row, the knowledge
  repo's row when `knowledge/` is a git repo of its own (no label, as in 1.x; also when the folder is itself a repo —
  the repo scan stops at a root that is one, so `knowledge/` is checked directly, and `.statusline-ignore` still opts
  it out), the counts `4 (100%) · 3 (75%)` (read, then edited, each with its share of the tree; no words), and the
  `● reflect? (reason)` / `● curate? (dirtiness)` nudges.
- **Clicks:** a repo row opens that repo's changed files with their diffs; the counts row opens the knowledge read and
  edited lists (with a `dirty` marker); the `session` row opens the files this session's edit calls changed. The
  session row looks like plain text — the click is only an extra.
- **Never shown:** model, context, cost, rate-limit countdown, effort level. Context stays in opencode's own footer and
  the model in its message labels.

## Why (current reasoning)

- **Same information, similar format — the owner's words.** The 2.x port drifted by adding rows (`context`, `model`,
  `edited N files` with a few file names and `+N more`, a `knowledge read N (P%) · edited M` row); the owner: it "was
  much more similar to the original Claude Code status bar. I want to show the same information in a similar format.
  We already went through this to design the original opencode plugin." So the 1.x render is the spec, and the 1.x
  design (`audit-2026-09-12-opencode-statusline-feasibility.md`) the reference for anything not listed here.
- **The earlier brief was wrong, by the owner's own account.** "Inert where there is no `knowledge/`" was meant
  for the contract, the skills and the status note — the parts that touch a request. The bar is a view; a folder
  without a knowledge tree still has git repos and a session worth watching. So only its knowledge rows (and the
  blank row that sets them apart) are gated, and the gate is per refresh: a folder that gains `knowledge/` shows them
  at the next tick.
- **`session +A-D` is counted from the session's own edit calls,** not from the 1.x source `session.diff`, which is
  not session-scoped: the sum of the additions and deletions the session's write and edit calls recorded. A file the
  session overwrote has no recorded count, so the total is marked ` ~` (a floor) — the one deviation from the 1.x
  text. **The owner chose to keep it (2026-12-16)** when it was put to them as a possible removal.
- **`sidebar.footer` (`prepend`), not `sidebar.content`:** the owner found the first 2.x port at the top of the panel
  (`sidebar.content` `prepend`) while the 1.x bar sat at the bottom, in `sidebar_footer`. The host mounts
  `sidebar.footer` as a pinned block below the scrolling panels, and its own `opencode.sidebar.footer` claims it by
  append: a directory:branch line, and a getting-started box until a provider is connected. `prepend` puts the bar
  just above those, so the directory line stays the last line of the panel; changing the one word in `src/tui.tsx`
  to `append` puts it below that line. Exactly one claim exists, so the bar never shows twice.
- **Every row fits 38 cells** (`ROW_BUDGET` in `format.js`): the panel is about 40 wide and opencode clips a longer
  row, drawing the ellipsis in white, which vanishes on a light theme. The 1.x counts row is short (`999 (100%) ·
  999 (100%)` is 23 cells), so the earlier wording that overflowed is gone; a test measures the session, counts and
  nudge rows for the worst counts. A repo row depends on the branch and label length and is cut by the panel.
- **Git is read asynchronously with git's stderr captured.** A synchronous call blocks the renderer on every
  refresh across several repos, and an inherited stderr writes onto the terminal and corrupts the screen (the
  1.x port hit the latter live). Discovery follows `claude_code/statusline.py`: no symlinks, no dot-directories,
  the skip-set names, and any directory holding `.statusline-ignore`.
- **Dialogs, not OSC8 hyperlinks,** for the drill-downs: the TUI has no terminal-hyperlink mechanism but has
  `ui.dialog.show`. Repo dialogs read git when clicked, not from the last refresh.
- **Slot lessons from 1.x still hold:** a generic app-level bar has no session identity, and a prompt-row slot
  grew the prompt row (both found live on 1.x with its slot names).

## Rejected

- **A context row, a model row** (tried 2026-12-16, removed): the 1.x bar had neither; opencode's footer already shows
  the context figure and its message labels the model (the owner: it "already shows 'strong tier'"). The owner's plan
  to hide the native Context block is not needed for this bar. The lookup code (`ModelInfo.name`, token totals,
  context windows) was deleted with them; git history has it.
- **`edited N files`, the three newest file names and `+N more`** (tried, removed): not in the 1.x bar, which showed
  the session's line counts only. The file list survives as the `session` row's click dialog.
- **Words in the counts row** (`knowledge read 4 (100%) · edited 3`, tried): not the 1.x format; the bare
  `4 (100%) · 3 (75%)` is also short enough that no percentage has to be dropped to fit the panel.
- **A `knowledge ` label on the knowledge repo row** (tried): the 1.x row had none; it sits right above the counts.
- **Gating the bar at setup on `knowledge/`** (the server half's rule) — see the second point under Why.
- **`sidebar.content`, `prepend` or `append`** — the first port's top-of-panel placement. Claiming both slots was
  ruled out too: the bar lives in one place.
- **A session-wide diff dialog built from `git diff`** — it cannot attribute which changes the agent made; the
  `session` row's dialog shows only the patches the edit calls themselves returned.
- **Copying the Python statusline's knowledge-repo rule** (the repo line only when the scan lists `knowledge/`) — it
  hides a nested knowledge repo under a project repo. The 2.x bar does not copy that gap.

## Consequences accepted

- The bar shows only while the sidebar does: it is hidden in narrow terminals (about 120 columns) and in child
  sessions, which render no sidebar slot.
- The footer does not scroll: the host pins it under the scrolling panels (it will not shrink), so many repos take
  room from the MCP/todo panels above it. The bar is short now (one row, the repos, five knowledge rows at most);
  cap the repo rows if a capture shows crowding.
- Reflect/curate detection reads three forms (typed `/reflect`, the `skill` tool's `{id}`, a stored skill message).
  A real 2.x session confirmed the `skill` tool form: `reflect?` cleared once the model loaded the skill and stayed
  clear. The other two forms are unexercised.
- Message data is read by polling every 3 seconds, git included.
- Verified: a strict typecheck against the 2.5.1 plugin types, the pure logic under Node, a headless render of the
  component against a fake context (`audit-2026-12-16-opencode-2x-statusbar-port.md`), and, for the earlier layout, a
  real-TUI check of colours in a dark and a light terminal, the dialogs' content and `reflect?` clearing
  (`audit-2026-12-16-opencode-2x-statusbar-real-tui-check.md`). The final 1.x-format layout was then captured in the
  real 2.5 TUI (the AI-setup session, in the lab), in a dark and a light terminal, in a folder with a repo and a
  `knowledge/` and in a plain folder: the bar sits at the bottom of the panel, and the three dialogs (a repo row, the
  counts row, the `session` row) open with the right content. In a plain folder with no repo and no `knowledge/` it
  is one row, `session +0-0`. The headless render checks the exact rows, the blank row only with knowledge rows, the
  one slot claim, and lays the claim out in a stand-in for the host's panel (built from reading the 2.5 binary), with
  the bar first and the host's directory line last.

## Deliberation

- Session 2026-09-12 — `audit-2026-09-12-opencode-statusline-feasibility.md` (the feature-by-feature study),
  `deploy-2026-09-12-opencode-support.md` Phase 4: the 1.x port this one descends from.
- Session 2026-12-15/16 — `audit-2026-12-16-opencode-2x-statusbar-port.md`; the real-TUI check that fixed the nested
  knowledge repo — `audit-2026-12-16-opencode-2x-statusbar-real-tui-check.md`.
