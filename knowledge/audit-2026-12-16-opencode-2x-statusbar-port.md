# Audit — the status bar ported to opencode 2.x: sources, what changed from 1.x, what ran (2026-12-16)

**Status:** CLOSED 2026-12-16. The choices are in `decision-opencode-statusline-design.md` and
`decision-package-install.md`; this keeps how the port was made and checked.

**Trigger:** the owner's correction of the first 2.x brief (the bar must show in every folder; only its knowledge
rows depend on `knowledge/`) and an addendum (show context usage, read from the session's own messages, with no
dependency on `opencode-context-watch`). Built in the working tree on `opencode-2x`; no opencode TUI, model or
network was used, and `~/.config/opencode` was not touched.

## Sources used

- The 1.x bar (`opencode/plugins/statusline.tui.tsx` on `main`) for content and behaviour.
- The owner's lab harness, which had already adapted the same bar to 2.x: it supplied the measured 2.x tool shapes
  (`path` for `filePath`, `id` for the skill's `name`, `metadata.files[]` for an edit's counts), the slot names, and
  the lesson to keep the last snapshot across the remounts opencode causes on navigation.
- `opencode-context-watch`'s `package.json` (`exports` `"."` and `"./tui"`, plain-object plugin with `setup(ctx)`)
  and its usage maths (`input + output + reasoning + cache.read + cache.write`, never summed across steps).
- The advisor plugin's TUI, which reads `ctx.data.session.message.sync` / `.list`, and the published 2.5.1 plugin
  types for the TUI context, slots, dialog and storage APIs.
- Stored 2.x messages from the lab's sandbox databases (structure only): one assistant message per model step,
  with `model: {id, providerID}` and `tokens`; tool parts as `{type: "tool", name, state}`; a `compaction` message
  type with a `status`.

## What changed from the 1.x port

- Message shapes are 2.x's: tool parts by `name`, the file argument `path`, reflect/curate by the skill tool's
  `{id}`, a stored skill message, or a typed command (1.x read `input.name ?? input.skill`, which never matches).
- Git is async with captured stderr and a timeout, repo discovery does not follow symlinks and honours
  `.statusline-ignore` (added to `claude_code/statusline.py` after the 1.x port).
- "Inside `knowledge/`" is tested with a separator boundary, so `knowledge-old/` does not count.
- New rows: context usage, and the files edited this session in every folder (counts from the edit calls' own
  recorded metadata; an overwrite has none and marks the total `~`). The 1.x `session +ins−del` line (from
  `session.diff`, which is not session-scoped) is gone.
- The knowledge gate moved from setup to every refresh, and from "the whole plugin" to "its knowledge rows".
- Repo discovery and the knowledge file count are cached for 20 and 15 seconds; the 3-second refresh does not walk the disk.

## What ran

- **Typecheck:** `tsc` 5.9.3 (strict, from a cached copy in a scratch workspace) against the 2.5.1 plugin types:
  clean. The first run found the context type is `Plugin.Context` in 2.5.1, and several untyped callbacks.
- **Node tests** (`npm test` in `opencode/`, 77 pass): 40 new — repo discovery (depth, ignore file, symlink,
  dot/skip names), git status (clean, changed, unborn, ahead/behind, not a repo), per-file stats and patches, the
  message reducer on real 2.x shapes (edited files, knowledge reads/edits and separator boundary, all three
  reflect/curate forms, reflect and curate windows, synthetic messages not closing a window, the nudge triggers),
  context usage (newest step, never summed, unknown window, compaction staleness, formatting), and the snapshot
  with and without `knowledge/`, with a separate knowledge repo, and curate drift.
- **Headless render** (`npm run test:tui`): the component drawn against a fake context by running the opencode
  binary as Bun in a scratch workspace holding the cached `solid-js` and `@opentui` 0.8.4. A folder without
  `knowledge/` showed context, edited files and the repo and nothing about knowledge; one with it added the counts
  and `reflect? (dirtiness)`; a session with no step yet showed `context —` and `edited none`. It checks text, not
  colour, and uses opentui 0.8.4, not the host's.

## Not tested (owner's capture of the real TUI)

Layout and colours in the real sidebar, in both themes; where `prepend` lands against the owner's panel set;
the context figure against the footer before they hide it, including right after a compaction; a repo dialog and
the edited-files dialog; a real `/reflect` clearing the nudge; whether `message.list` re-renders the context row
as steps finish; the bar with the owner's `-opencode.sidebar.context` and `-opencode-context-watch-tui` entries.
