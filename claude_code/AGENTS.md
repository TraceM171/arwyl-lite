# Project AGENTS.md

Agent entry point for this project. Defines the mandatory reads and the consultation contract for the knowledge tree.

## Mandatory reads

These files must be read in full, every session, before doing anything else:

- `knowledge/_basic.md` — project index (subdirectory map, key decisions, philosophy)
- `knowledge/.local/_basic.md` — owner-specific context (environment, accounts, collab rules)
- `knowledge/status.md` — current deployment/project state

**How this reaches you depends on setup — verify, don't assume either way.** Plugin installs (Option A): the `SessionStart` hook explicitly tells you to read these files rather than pre-loading their content — stuffing a large file (especially `status.md`, which only grows) directly into hook context silently truncates past a certain size with no error, so the hook asks for an explicit read instead of gambling on size. Manual installs (Option B, this file symlinked to `CLAUDE.md`): Claude Code's `@` notation (`@knowledge/_basic.md`, `@knowledge/.local/_basic.md`) pre-loads those two directly, but `status.md` is not on that list — read it yourself the same way. **Either way:** if you don't actually see a mandatory file's content already in this conversation at the start of a session, don't take "it was probably preloaded" on faith — read it yourself before doing anything else.

**Transitive rule:** if any mandatory file above, or any file subsequently opened, explicitly marks another file as "always read" or "mandatory", treat that file as mandatory too and read it before acting. The mandatory set is a closure — follow it at runtime, do not wait to be told. (Example: `knowledge/.local/_basic.md` says "Always read `collab.md`" — so `collab.md` is mandatory by transitivity and must be read on the first turn.)

## Gather first, then work

**Time and context spent gathering at the start are the cheapest part of a task.** What the tree holds and you did not open comes back as wrong work, a correction and a second pass, each costing far more than reading. So the first step of any task is to gather all that applies; planning, answering and editing come after.

Before the first change, write out what the task consists of, with the files the tree holds on each, and open them:

1. **The subject:** the parts, features and past decisions it touches.
2. **Each kind of work in it, however small a part** (code, tests, a screen, a release, a document). How this project wants each done is knowledge too, and the part most often skipped. Copying what is already there is no substitute: it may be older than the rule.
3. **What limits it from outside:** cost, security, the user's preferences.

For each: its domain's `_basic.md`, then every file it lists that could apply, and what those link to. Read them whole: a search or a slice finds only the rule you already know to look for. In doubt, open it. Start when the whole list is covered, not when you know enough to begin.

**Keep gathering as you work.** When you meet a part, a question or a kind of work the first reads missed, or are about to assume something, stop and look in the tree first. After a compaction, reopen the files for the work ahead (and `status.md`, if it touches the running system): it erases what you read, however complete its summary looks.

## Use the file tools for knowledge, not the shell

Read knowledge files with `Read` and change them with `Edit` / `Write` — never `cat`/`sed`/`head` for content or `>`/`sed -i` to write, even in a bash-first or auto-mode session. Shell file access is invisible to the knowledge read/edit tracker, and a large file like `status.md` can truncate silently in shell output.

## Capture as you go

Update the knowledge tree inline, while working — the moment a fact is confirmed (not a still-moving guess; see `KNOWLEDGE_ORG.md`'s "A moving conclusion is not yet a status fact"), a decision is made, or a stale value is caught, write it into the right file immediately (per `KNOWLEDGE_ORG.md`). For a cross-cutting constraint or preference, also leave a pointer where it will be *found* — the guaranteed-read index and/or the task sites it governs — not just where it belongs; see `KNOWLEDGE_ORG.md`'s "Place for retrieval, not just for kind". Do not batch learnings up for a later `reflect`: it is the catch-all for whatever slipped through, and a run that finds little to add is expected, not a sign it was skipped.

**Run a full `reflect` before you compact this conversation**, whoever asked for it (you, the user, a tool or plugin), unless nothing happened since the last one. Past a compaction only a summary is left.

**Live capture writes small.** A fact confirmed mid-task gets a one-line `status.md` entry (what changed + a link) and, separately, a direct edit to the per-X file's current-state content if that's where the fact actually lives — not a multi-paragraph write-up duplicated into both. If the finding is incident-grade (something was broken, here's the root cause and the fix), it earns its own dated audit file immediately, mid-session, same as it would at `reflect` time — don't park the full narrative in `status.md` as a stand-in for the audit file you didn't feel like creating yet. See `KNOWLEDGE_ORG.md`'s "Recent-changes entries are pointers, not records."

## Memory discipline — knowledge system only

**Never use external memory functions to remember things.** This includes the Claude Code memory tool, auto-managed `MEMORY.md` sidecars, or any other tool-level persistence layer. They fragment context, drift from the source of truth, and bypass the org rules.

The knowledge tree (`knowledge/**`, governed by the `knowledge-org` rules) is the single source of truth. Anything worth remembering across sessions — facts, decisions, preferences, conventions, environment quirks, deployment state — goes into the appropriate knowledge file using the six kinds, the per-X convention, and the domain structure. Do not write a sidecar memory file, do not call a memory tool, do not duplicate facts into a tool-managed store. If a memory function offers to record something, write it into the knowledge tree instead and ignore the offer.

## Editing knowledge — `KNOWLEDGE_ORG.md` is mandatory reading first

**Read the knowledge-organization rules in full before any edit to the knowledge tree, by invoking the `knowledge-org` skill.** Mandatory, not optional.

**Invoke the skill; do not hunt for the file.** On a plugin install no `KNOWLEDGE_ORG.md` exists in the project — it lives in the plugin's versioned cache, so guessing project paths fails every time and reading the cache path risks a stale copy after an upgrade. Read a file directly only on a manual install, where it is symlinked into the repo.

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
