# Field study: gaps in the rules behind one consumer's knowledge drift (2026-12-26)

A mobile-app consumer on the OpenCode 2.x package, 2026-12-18 to 26: two long sessions and one curate, read from the
stored transcripts (tool calls and reasoning), the tree and its git history. n=1. The reads held up: the mandatory files were
read whole at each start and after each of eight compactions, and `knowledge-org`, `reflect` or `curate` was loaded before the first
knowledge edit every time.

## Findings, and what changed (`0.1.31`, OpenCode `0.2.3`)

| Seen | Cause in the shipped text | Change |
|---|---|---|
| 124 recent-changes entries over five months, none removed by a full curate, whose reasoning called the list a historical log | No file said that entries ever leave | `curate` prunes on judgment, once the record is in an index; `knowledge-org` says the section is a window |
| A record missing from its index, not caught by that curate | Index coverage was checked by eye | A script in `curate`, as for the date names |
| The agent unsure, several times, whether to commit knowledge | `reflect` and `curate` asked on every run | Follow a standing rule if the project has one; ask otherwise, and record a lasting answer |
| A decision file said a generated object had to be reached through bridges; code followed it two days later and the owner rejected it, since the library can make the object public | Nothing asked for a premise to be checked | `knowledge-org`: check a premise about a tool at its source, or mark it unchecked |

## Seen and left alone

- **Rulings written late.** In file-by-file review, decisions waited up to two hours although "Capture as you go" was in context.
  Not restated (`../decision-mechanism-over-prose.md`); two stretches in one consumer are thin evidence for a mechanism.
- **A progress page kept by hand beside the plan file** went stale. No general rule: one project's case (owner).

## Verified, and not

The index script, taken from the shipped text of both copies, was run on three real trees and a synthetic one (missing index,
space in a name, empty folder, no tree): one hit, the known one. It matches names as text, so a file named only as another
folder's (`../build/model.md`) passes. The 80 package tests pass.

**One real run** of the changed OpenCode `curate` (DeepSeek, a copy of the same consumer's tree, prompt "curate", $0.22):
- Pruned 126 entries to 22, all from the last nine days. Every removed entry's record exists and is indexed; it dropped same-week entries
  that later ones had overtaken.
- Ran the index script, added the one missing line, and cut branch heads and counts out of the top index.
- Found no commit rule, so it left the work uncommitted and asked.
- **Limits:** the folder names gave the test away, and its reasoning guessed at planted faults and hidden grading, so ordinary runs may be less
  diligent. The run was interrupted by the test rig and resumed. Untested: `reflect`, the premise rule, a project that has a commit rule, and
  the Claude Code copies.
- **Seen, older than this change:** it edited two dated records of the same day to remove "pending" lines. `curate` asks for both that and
  leaving closed records alone.
