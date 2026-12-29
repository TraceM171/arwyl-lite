# Arwyl Lite

Structured knowledge for agent-assisted development. Agents read this to understand your project, preferences, and conventions.

Per-tool integrations live in their own folder (`claude_code/`, `opencode/`; `arwyl-extras/` and its `arwyl-extras/opencode/`). Each holds real, tool-specific copies of the conventions — not shared across tools — so each integration can be adapted to what that tool actually supports.

## Setup — Claude Code

### Option A: Plugin (recommended)

```bash
claude
/plugin marketplace add TraceM171/arwyl-lite
/plugin install arwyl-lite@arwyl-lite-marketplace
```

(Testing a local clone before pushing? Use the local path instead: `/plugin marketplace add ~/agents-template`.)

Installs the `reflect`, `curate`, and `knowledge-org` skills, plus a `SessionStart` hook. The install prompt asks for a scope — pick **project** (writes to that repo's `.claude/settings.json`, committed, shared with collaborators) if you only want this active in specific repos; **user** installs it globally across every project you open.

Either way, the hook only acts in projects that already have a `knowledge/` directory — it's a complete no-op everywhere else, so a global install won't inject anything or create files in unrelated repos. To adopt the template in a project:

```bash
mkdir knowledge
```

Next session, the hook bootstraps `knowledge/.local/_basic.md` etc. automatically, inlines `AGENTS.md`'s rules into context directly, and tells the agent to read `knowledge/_basic.md`, `knowledge/.local/_basic.md`, and `knowledge/status.md` (whichever exist) itself before doing anything else. (The knowledge files are read rather than inlined — a large `status.md` stuffed directly into hook context gets silently truncated by Claude Code past a certain size, with no error; a `Read` call isn't.) The status line still needs manual setup below — plugins can't configure `statusLine`.

### Option B: Manual

```bash
# 1. Clone this template
git clone <repo-url> ~/agents-template

# 2. In each project, create links and directories
cd your-project
ln ~/agents-template/claude_code/AGENTS.md .
ln ~/agents-template/claude_code/KNOWLEDGE_ORG.md .
mkdir -p knowledge/.local
touch knowledge/_basic.md knowledge/.local/_basic.md

# 3. Point Claude Code at AGENTS.md
ln -s AGENTS.md CLAUDE.md
```

That's it. The agent will read the knowledge files on first start and follow the organization rules.

### Arwyl Extras (independent of the above)

A sibling plugin, `arwyl-extras`, ships capabilities with no dependency on the knowledge-tree system or on `arwyl-lite` being installed — see `knowledge/decision-plugin-split.md` for why they're separate. Install it on its own:

```bash
claude
/plugin marketplace add TraceM171/arwyl-lite
/plugin install arwyl-extras@arwyl-lite-marketplace
```

Currently ships the `handoff`, `secret-capture`, and `thorough` skills (below), plus the `investigator` subagent `thorough` dispatches. No manual/symlink install path — plugin only.

## Setup — OpenCode (2.x)

Two independent plugin packages for opencode 2.x, each loaded by path from a `plugins` entry — in the global
config to have it in every project, or in one project's `opencode.json`:

```json
{ "plugins": ["/path/to/arwyl-lite/opencode", "/path/to/arwyl-lite/arwyl-extras/opencode"] }
```

Take either one or both; neither needs the other. There is nothing to install — no `npm install`. The plugins supply
their instructions and skills themselves: **nothing is copied into a project and nothing is written there** — no
`AGENTS.md`, no `.opencode/` folder (`knowledge/opencode-port/decision-package-install.md`).

**`opencode/` — arwyl-lite.** Two halves. The **server half** acts only in a project whose folder (the one
opencode was opened in) has a `knowledge/` directory; anywhere else it registers nothing, so the model gets the
request it would get with no plugin. In a project that has one it:

- adds the knowledge-tree contract (`opencode/src/contract.md`, the rules Claude Code gets from `AGENTS.md`) as a
  system part on every request, with one closing line naming the mandatory files that exist and are not empty;
- registers the `reflect`, `curate` and `knowledge-org` skills;
- appends a `[status-budget]` note to a `write`/`edit` result for `knowledge/status.md` when a "recent changes"
  entry runs over 300 characters (override with `ARWYL_STATUS_ENTRY_BUDGET`).

Adopting it in a project is still `mkdir knowledge` — and the plugin creates nothing, so add the files you want
read yourself (`mkdir -p knowledge/.local && touch knowledge/_basic.md knowledge/.local/_basic.md`). A
`knowledge/` created mid-session is picked up by the server half the next time opencode starts in that folder.

The **TUI half** is a status bar at the bottom of the right panel (`sidebar.footer`, just above opencode's own
directory line), shown in **every** folder — it only reads, so it cannot change a request. It draws the same rows as
the 1.x bar, like Claude Code's status line; neither has the 1.x `session +A-D` row. In any folder: one row per git repo up
to three levels under the folder, each with branch, ahead/behind and +/- (click a repo for its changed files and
diffs); a directory holding a `.statusline-ignore` file is skipped. Only in a folder with `knowledge/`: a blank row, a git row of its
own when `knowledge/` is a repo (also inside a project repo), the read/edited counts `4 (100%) · 3 (75%)`, and the
`curate?` nudge. It shows no model, context or cost: opencode's own footer shows the context figure and
its message labels the model. It needs a sidebar, so it is hidden in narrow terminals and in subagent sessions
(`knowledge/opencode-port/decision-opencode-statusline-design.md`).

**`arwyl-extras/opencode/` — arwyl-extras.** Registers the `secret-capture` skill (with its scripts) in every
project — it has no `knowledge/` gate — and nothing else: no `handoff`, no `thorough`.

If a project ran the retired 1.x package, delete what it copied in (`AGENTS.md`, `.opencode/skills`,
`.opencode/scripts`, `.opencode/.arwyl-lite-manifest.json`): the copied `AGENTS.md` would double the contract.

Tests (Node 22+, no dependencies): `npm test` in `opencode/` and in `arwyl-extras/opencode/`. The status bar's
component has a separate headless render check, `npm run test:tui` in `opencode/` (it runs the opencode binary as
Bun and needs a directory that has `solid-js` and `@opentui/solid` — see the header of `test/tui/bar.render.tsx`).
What the tests cannot show — behaviour on a real opencode host, and the real TUI — is listed in
`knowledge/opencode-port/audit-2026-12-15-opencode-2x-port-review.md` and
`knowledge/opencode-port/audit-2026-12-16-opencode-2x-statusbar-port.md`.
The 1.x package (copied `AGENTS.md`, manifest sync, symlink install, the `sidebar_footer` statusline) is retired and
in git history; the status bar was re-ported for 2.x.

## Knowledge Structure

```
knowledge/           # Shared project knowledge (git-tracked)
  _basic.md          # Always read at start
  .local/             # Personal preferences (typically gitignored)
    _basic.md        # Always read at start
  auth/              # Authentication
  infra/             # Infrastructure
  ...
```

## Key Files

| File | Purpose |
|------|---------|
| `claude_code/AGENTS.md` | Tells the agent where to find knowledge and rules (Claude Code) |
| `claude_code/KNOWLEDGE_ORG.md` | How to organize new knowledge (Claude Code) |
| `opencode/src/contract.md` | Same, for OpenCode — added to every request by the plugin |
| `opencode/skills/knowledge-org/SKILL.md` | Same, for OpenCode (no separate top-level file) |

## Rules

1. Never edit `AGENTS.md` directly
2. Read `KNOWLEDGE_ORG.md` before adding knowledge
3. Don't use agent memories — use these folders
4. Keep knowledge current — remove obsolete info

## Reflect Skill

Capture session learnings into the knowledge base. Included in the Claude Code plugin (Option A above).

**Manual setup (Claude Code):**
```bash
mkdir -p .claude/skills/reflect
ln ~/agents-template/claude_code/reflect.md .claude/skills/reflect/SKILL.md
```

**OpenCode:** included in "Setup — OpenCode" above.

**Use:** nothing to do: the contract has the agent run it before it compacts the conversation. Say "reflect" when you want one yourself, for example before typing `/compact` or closing a long session.

## Curate Skill

Reflect's big brother. Thorough, whole-tree audit and cleanup of the knowledge base — run it much less often than reflect, once knowledge has degraded across many reflect runs (duplication, mega-files, misplaced content). Has authority to fully restructure the tree to conform to `KNOWLEDGE_ORG.md`. Included in the Claude Code plugin (Option A above).

**Manual setup (Claude Code):**
```bash
mkdir -p .claude/skills/curate
ln ~/agents-template/claude_code/curate.md .claude/skills/curate/SKILL.md
```

**OpenCode:** included in "Setup — OpenCode" above.

**Use:** Say "curate" or use the skill tool to invoke it. Prefer your strongest available model — this is a careful, thorough pass, not a fast one.

## Knowledge-Org Skill

`KNOWLEDGE_ORG.md` packaged as an on-demand skill, so it can be pulled into context whenever the agent is creating, moving, or restructuring knowledge files — not just during reflect/curate. Included in the Claude Code plugin (Option A above).

**Manual setup (Claude Code):**
```bash
mkdir -p .claude/skills/knowledge-org
ln ~/agents-template/claude_code/KNOWLEDGE_ORG.md .claude/skills/knowledge-org/SKILL.md
```

**OpenCode:** included in "Setup — OpenCode" above. OpenCode ships this only as the skill — there's no separate top-level `KNOWLEDGE_ORG.md` file, unlike Claude Code's Option B.

**Use:** Say "curate" or use the skill tool, or let `reflect`/`curate` invoke it automatically when creating, moving, or restructuring knowledge files.

## Status Line

`claude_code/statusline.py` — Claude Code status line script (knowledge-tree activity with a curate nudge, git branch diffs, context %, model, rate-limit countdowns). Not installable via the plugin — `statusLine` is a user-level setting only, so it needs a manual symlink either way.

**If you have a manual clone** (Option B, or developing/testing this repo):
```bash
ln -s ~/agents-template/claude_code/statusline.py ~/.claude/statusline.py
```

**If you installed via the plugin marketplace** (Option A) and don't want a separate clone just for this: Claude Code keeps a live git checkout of the marketplace at `~/.claude/plugins/marketplaces/<marketplace-name>/` (`arwyl-lite-marketplace` if you used the default name from Option A), refreshed whenever you run `/plugin marketplace update`:
```bash
ln -s ~/.claude/plugins/marketplaces/arwyl-lite-marketplace/claude_code/statusline.py ~/.claude/statusline.py
```
That path is the marketplace's internal working copy, not a documented/guaranteed Claude Code location — it works today but could move in a future release. Fall back to a manual clone if it ever breaks.

Then in `~/.claude/settings.json` (either way):
```json
"statusLine": {
  "type": "command",
  "command": "python3 ~/.claude/statusline.py",
  "refreshInterval": 10
}
```

## Handoff Skill

Generate a copy-pasteable handoff prompt summarizing the current session for the next one. Ships in the `arwyl-extras` plugin for Claude Code (see "Arwyl Extras" above) — it reads knowledge-tree pointers when a tree exists but doesn't require one. Claude Code: plugin only, no manual/symlink install path.

**OpenCode:** not shipped — the 2.x package has no `handoff` skill.

**Use:** Say "handoff" or "wrap up" or use the skill tool to invoke it.

## Secret Capture Skill

Ships in `arwyl-extras` for Claude Code. Captures a brand-new secret (a freshly rotated/generated
credential — not one that already exists in a file you can decrypt) directly from you via a native OS
password dialog, so the value never enters the conversation transcript: the agent only ever sees a
scratch-file path and a byte count, references it by path in downstream commands, and cleans it up
afterward (plus a background sweep as a backstop on Claude Code). Proven end-to-end only on Linux with a
live X11/Wayland session (`zenity`); the macOS/Windows dialog paths exist but are unverified. With no
display server or no supported dialog tool, it refuses cleanly rather than hanging or falling back to
asking you to paste the value into chat.

**OpenCode:** the `arwyl-extras/opencode/` package registers it (see "Setup — OpenCode" above), with its two scripts.
The capture script runs as an ordinary foreground `shell` call, no backgrounding or polling. The skill has the agent pass
`timeout: 200000` on that call, because 2.x's `shell` waits 120s by default and moves a longer command to the
background rather than killing it, and the script's own bound is 180s. There is **no background-sweep backstop** on
OpenCode (`knowledge/extras/decision-secret-capture-scope.md`) — the skill's own explicit cleanup step is the only
cleanup that happens.

**Use:** The agent invokes this itself when a task needs a secret it has no other way to obtain — you
shouldn't need to ask for it by name.

## Thorough Skill

Ships in `arwyl-extras`, alongside a dispatched `investigator` subagent. Does a big task — research, an
implementation plan that must strictly follow existing patterns/architecture, a non-technical review
(diet, finances, a document), any domain — without missing anything, evidence-cited throughout. Not for
a code diff/PR (use `/code-review` for that). Three levels trade cost for breadth and depth: `standard`
(default) writes the task's surface to a checklist before doing anything else, then works it
single-handed; `deep` fans the checklist out to parallel `investigator` subagents; `max` decomposes
finer and adds an adversarial verification pass grading each finding CONFIRMED/UNCONFIRMED. The
deliverable follows the task — a findings report, a plan, or an analysis with recommendations, not
always a report. Only `standard`'s enumerate-first step is backed by an observed failure — `deep`/`max`
are a reasoned bet, not yet evidence-confirmed (`knowledge/extras/decision-thorough-skill.md`).

**Use:** Ask for something thoroughly/exhaustively, without missing detail, in any domain, or name a
level explicitly ("thorough at max").

## Development

`claude_code/AGENTS.md` is inlined verbatim into the `SessionStart` hook's `additionalContext`, which Claude Code hard-caps at 10,000 characters (silent truncation past that, no error). A pre-commit hook blocks commits that push it over an 8,800-character budget. Enable it once per clone:

```bash
git config core.hooksPath .githooks
```
