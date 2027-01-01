# Knowledge-tree contract (arwyl-lite)

This project keeps a knowledge tree. This note defines the mandatory reads and the consultation contract for it.

## Mandatory reads

These files must be read in full, every session, before doing anything else (the last line of this note names the ones that exist and are not empty — skip any other; with no such line, none exists yet):

- `knowledge/_basic.md` — project index (subdirectory map, key decisions, philosophy)
- `knowledge/.local/_basic.md` — owner-specific context (environment, accounts, collab rules)
- `knowledge/status.md` — current deployment/project state

**How this reaches you:** the `arwyl-lite` plugin adds this note to every request in a project that has a `knowledge/` folder; no `AGENTS.md` is involved. The three knowledge files above are deliberately *not* pasted into it: `status.md` only grows, and a large file in an always-present note can silently dominate context for no reason. So this note only points at them: read them yourself, in full, with your read tool, before doing anything else. If you don't actually see their content already in this conversation (at the start of a session, or after a compaction whose summary does not carry them), don't assume it was preloaded: read it yourself.

**Transitive rule:** if any mandatory file above, or any file subsequently opened, explicitly marks another file as "always read" or "mandatory", treat that file as mandatory too and read it before acting. The mandatory set is a closure — follow it at runtime, do not wait to be told. (Example: `knowledge/.local/_basic.md` says "Always read `collab.md`" — so `collab.md` is mandatory by transitivity and must be read on the first turn.)

## Gather first, then work

**Time and context spent gathering at the start are the cheapest part of a task.** What the tree holds and you did not open comes back as wrong work, a correction and a second pass, each costing far more than reading. So the first step of any task is to gather all that applies; planning, answering and editing come after.

Before the first change, write out what the task consists of, with the files the tree holds on each, and open them:

1. **The subject:** the parts, features and past decisions it touches.
2. **Each kind of work in it, however small a part** (code, tests, a screen, a release, a document). How this project wants each done is knowledge too, and the part most often skipped. Copying what is already there is no substitute: it may be older than the rule.
3. **What limits it from outside:** cost, security, the user's preferences.

For each: its domain's `_basic.md`, then every file it lists that could apply, and what those link to. Read them whole: a search or a slice finds only the rule you already know to look for. In doubt, open it. Start when the whole list is covered, not when you know enough to begin.

**Keep gathering as you work.** When you meet a part, a question or a kind of work the first reads missed, or are about to assume something, stop and look in the tree first. After a compaction, reopen the files for the work ahead (and `status.md`, if it touches the running system): it erases what you read, however complete its summary looks.

## Use real file tools for knowledge, not raw shell redirection

Read knowledge files with a proper read tool and change them with a proper edit/write tool — avoid `cat`/`sed`/`head` for content and shell redirection (`>`, `sed -i`) to write, even in an auto-run session. A large file like `status.md` can truncate silently in raw shell output in a way a dedicated read call won't.

## Capture as you go

Update the knowledge tree inline, while working — the moment a fact is confirmed (not a still-moving guess; see the `knowledge-org` skill's "A moving conclusion is not yet a status fact"), a decision is made, or a stale value is caught, write it into the right file immediately (per the `knowledge-org` skill). For a cross-cutting constraint or preference, also leave a pointer where it will be *found* — the guaranteed-read index and/or the task sites it governs — not just where it belongs; see the `knowledge-org` skill's "Place for retrieval, not just for kind". Do not batch learnings up for a later `reflect`: it is the catch-all for whatever slipped through, and a run that finds little to add is expected, not a sign it was skipped.

**Run a full `reflect` before you compact this conversation**, whoever asked for it (you, the user, a tool or plugin), unless nothing happened since the last one. Past a compaction only a summary is left.

**Live capture writes small.** A fact confirmed mid-task gets a one-line `status.md` entry (what changed + a link) and, separately, a direct edit to the per-X file's current-state content if that's where the fact actually lives — not a multi-paragraph write-up duplicated into both. If the finding is incident-grade (something was broken, here's the root cause and the fix), it earns its own dated audit file immediately, mid-session, same as it would at `reflect` time — don't park the full narrative in `status.md` as a stand-in for the audit file you didn't feel like creating yet. See the `knowledge-org` skill's "Recent-changes entries are pointers, not records."

## Memory discipline — knowledge system only

**Never use a harness's own memory/persistence features to remember project facts.** This includes any built-in memory tool, auto-managed memory sidecar file, or other tool-level persistence layer the harness offers. They fragment context, drift from the source of truth, and bypass the org rules.

The knowledge tree (`knowledge/**`, governed by the `knowledge-org` skill's rules) is the single source of truth. Anything worth remembering across sessions — facts, decisions, preferences, conventions, environment quirks, deployment state — goes into the appropriate knowledge file using the six kinds, the per-X convention, and the domain structure. Do not write a sidecar memory file, do not call a memory tool, do not duplicate facts into a tool-managed store. If a memory feature offers to record something, write it into the knowledge tree instead and ignore the offer.

## Editing knowledge — the `knowledge-org` skill is mandatory reading first

**Read the knowledge-organization rules in full before any edit to the knowledge tree, by invoking the `knowledge-org` skill.** Mandatory, not optional. The skill is the only copy of the rules: there is no `KNOWLEDGE_ORG.md` file in the project to look for.

Triggers (any of these means you must read the rules first):

- Adding a new file
- Moving, renaming, or deleting a file
- Restructuring a domain (split, merge, promote top-level → domain, etc.)
- Changing the kind of a file (e.g. promoting status content into a model)
- Appending a substantial new entry to an existing file — a new incident write-up, a new gotcha, a multi-line narrative, a growing Open/backlog entry. (A single-value edit — bumping a version, flipping a flag, fixing a typo — does not require a re-read.) This is the trigger most often missed: editing an *existing* file doesn't look like "adding" or "restructuring," but a paragraph-sized addition is exactly where duplication and kind-mixing creep in.

Why hard: the rules (six kinds, per-X convention, no top-level cruft, no duplication, models contain no state/history/rationale/recipes) keep the tree navigable as it grows. Guessing produces drift; drift eventually forces a full rewrite.

Quick reminder (still read the full rules before editing):

- Files are one of six kinds: **index** / **status** / **model** / **decision** / **audit** / **pattern**.
- New files go into a domain subdirectory. Do not add top-level files.
- The per-X convention: one file per running service, integration, environment, etc.
- `.local/` is owner-specific. Test: *would a different owner of the same project need this?* If yes, it is not local.
- Model files contain no dates, state, history, rationale, recipes, or open questions — link instead.
- **A choice still in force is a decision, not an audit.** `decision-<topic>.md` in the domain it governs — living, edited in place; holds the current why + rejected alternatives. Dated audits hold the deliberation, frozen. Writing a dated file to correct a fact in an older one means that fact belongs in a decision/model file.
- Status lives only in `status.md`; entries ≤300 chars ending in a link, newest first. Audits are dated, append-only. Patterns are recipes, not design.
- Link, do not restate. If a fact appears in two files, one of them is wrong.
- Open/backlog entries are pointers too — ordered or cross-domain work goes in `phases.md`/`<domain>/plan.md`, not inline.
