# When `reflect` runs: before the agent compacts, with no nudge to the user

**Status:** ACTIVE since 2026-12-29
**Decision:** Knowledge is written while working. The always-present contract (`claude_code/AGENTS.md`, `opencode/src/contract.md`)
tells the agent to run a full `reflect` **before it compacts the conversation**, whoever asked for the compaction, and `reflect`'s own description
says so too. Neither status line suggests a `reflect` to the user any more; `/reflect` stays for whoever wants one. The rule names no
plugin, so it holds with any compaction tool and needs none.

## Why (current reasoning)

- **The user should not have to watch for it** (owner, 2026-12-29). With shorter context windows, compactions are frequent, and the agent starts most
  of them itself.
- **The `reflect?` nudge did not measure the need.** Over 39 runs in the owner's Claude Code transcripts, the count of edited knowledge files had
  a rank correlation of -0.05 with the files the `reflect` then changed; the median was 3 with the nudge on and 3 with it off. No other
  signal tried did better, so moving the threshold could not fix it.
- **Before, not after:** past a compaction only a summary is left, so the reasons and exact values a `reflect` needs are gone.
- **By the agent, in its own conversation:** it knows what it did, and it sees what the pass changed.
- **A pass before a compaction does not stop to ask.** With no standing commit rule it leaves the changes uncommitted and says so.

## Accepted

- An automatic compaction, one the user types, and a session that is closed get no `reflect`; only what was written while working is safe. In
  five sessions with no `reflect`, read by hand, every lasting statement of the user's was already in the tree (a small check; it did not
  cover what the agent learned by itself).
- The rule is prose and may be skipped. If real use shows that, the next step is a mechanism (`../decision-mechanism-over-prose.md`): refuse the agent's
  compaction call once until a `reflect` has run. Shown to work on OpenCode with a fake model; not on Claude Code.
- `reflect` runs asked for by the user did find stale lines. With fewer of them, some wait for the next `reflect` or `curate`.

## Rejected

- **Keep the nudge with another threshold** — see above: there is no signal to tune.
- **Ask the model on the side, when the session goes quiet, what is not written yet** — the owner does not want a question asked when idle, and
  it leaves the tidying to `curate`.
- **Write what was missing after the compaction** — the context it needs is gone.
- **Ask for a `reflect` each time the conversation has grown by a set size** — one more moving part, and it can still come after another plugin's compaction.
- **Run the `reflect` in a copy of the conversation while the compaction waits** — the agent then meets changes it did not make, and in an
  automatic compaction on OpenCode the copy is as full as the original and is compacted first.
- **Hold automatic compactions back** — on OpenCode a held one is retried at once, and one held every time hangs the session.
