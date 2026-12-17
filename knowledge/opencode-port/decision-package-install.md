# OpenCode install: two real packages that register everything from the plugin

**Status:** ACTIVE since 2026-09-12; mechanism replaced 2026-12-15 for opencode 2.x (the 1.x mechanism is retired)
**Decision:** The OpenCode integration is two independent packages, each loaded by path from an opencode
`plugins` entry (`package.json` `exports["."]`, plus a plain `main`) and each a 2.x plugin `{id, setup(ctx)}`:
`opencode/` (`arwyl-lite`) and `arwyl-extras/opencode/` (`arwyl-extras`). **Instructions and skills come from
the plugin; nothing is copied into a project and nothing is written there** — no `AGENTS.md`, no
`.opencode/`, no manifest.

- **`arwyl-lite` has two halves with two different gates.** Its server half (`exports["."]`, `src/index.js`) acts
  only where the folder opencode was opened in has a `knowledge/` directory. Its TUI half (`exports["./tui"]`,
  `src/tui.tsx`, id `arwyl-lite-tui`) is the status bar and is **not** gated at setup: it shows in every folder,
  and only its knowledge rows depend on `knowledge/` (`decision-opencode-statusline-design.md`). A package named in
  `plugins` loads both halves. In a folder with a `knowledge/` directory the server half
  (a) adds the knowledge-tree contract (`opencode/src/contract.md`) as a system part on every primary request
  via `ctx.session.hook("context")`, followed by one line naming the mandatory files that exist and are not
  empty; (b) registers `reflect`, `curate`, `knowledge-org` via `ctx.skill.transform`; (c) appends the
  status-budget note (300 characters, `ARWYL_STATUS_ENTRY_BUDGET` overrides) to a `write`/`edit` result for
  `knowledge/status.md` via `ctx.tool.hook("execute.after")`. Elsewhere `setup` registers nothing, so the
  model gets exactly the request it would get with no plugin — and the TUI half keeps that true, because it only
  reads and never prompts, posts a synthetic message or calls a model.
- **`arwyl-extras`** registers `secret-capture` (the skill plus its two scripts) and nothing else — no
  `handoff`, no `thorough`. It has **no `knowledge/` gate** (owner call, 2026-12-15): it registers in every
  project, so the "same request as no plugin" guarantee holds for `arwyl-lite` only.
- `setup` registers only when `ctx.session.hook` exists. 2.x calls `setup` twice, the first time with a
  reduced context; registering on both would add the skill and the note twice.
- The contract text is read once at `setup`, so it is byte-stable between requests; only the closing line
  changes, and only when a mandatory file appears or empties. It is delivered on every request, so it
  survives a compaction by construction. It is kept within 9,000 characters (a test fails above), the size
  `AGENTS.md` was held to (`../conventions/decision-agents-md-budget.md`), because it rides every request.
- A skill the plugin registers replaces one already registered under the same id, so a stale copy cannot
  shadow it.

## Why (current reasoning)

- The 1.x package copied `AGENTS.md`, skills and scripts into the project on load because 1.x gave a plugin
  no way to supply instructions or skills. 2.x does (`session.hook("context")`, `skill.transform`), and the
  owner's one-agent trial needs the plugin active in every project, global, with no per-project files to
  keep in step. Registering is simpler than copying and has no stale copies, no ownership manifest, no
  "is this `AGENTS.md` ours" heuristic.
- `knowledge/` stays the per-project opt-in for everything that touches a request, as with the Claude Code
  plugin: a global install must not change what the model gets in a project that never adopted this system.
  Creating the first `knowledge/` is a deliberate `mkdir`. The status bar is a view, not a request, so it is
  outside that rule (owner, 2026-12-15: the earlier "inert without `knowledge/`" was meant for the contract, the
  skills and the status note only).
- Two packages, not one, for the reason `../decision-plugin-split.md` gives: each installs alone.
  `arwyl-extras/opencode/src/index.js` therefore repeats `arwyl-lite`'s small skill-loading code instead of
  importing it.
- Each package keeps its skills two directories below its root because `secret-capture` tells the model its
  scripts are "two levels up" from the skill's base directory, which the host shows the model.
- The package shape (`exports["."]`) is what 2.x resolves for a `plugins` entry naming a directory. `main` is
  kept as well: on 1.x `exports` alone silently loaded nothing (`audit-2026-09-12-opencode-package-install-verification.md`).
- Why this port, and what it measured: `audit-2026-12-15-opencode-2x-port-review.md`.

## Rejected

- **The 1.x mechanism — copy `AGENTS.md`/skills/scripts into the project, with a manifest** — retired: it
  existed only to work around 1.x, and it is exactly what the one-agent trial must not do.
- **Option B, manual symlinks** — retired with it: a plugin that registers its own skills has nothing to link,
  and the per-project install is one `plugins` entry. (The `./tui` export was retired with the 1.x package and
  came back on 2.x as the status bar, with new contents.)
- **A V1-compatible `server(input)` export alongside `setup`** — not built: 2.x rejects a V1 function export
  and the trial is 2.x only. Revisit only if 1.x use returns.
- **Gating the server half on `knowledge/` per request, not once at `setup`** — rejected: a skill registered in a
  folder with no `knowledge/` changes the request, and a skill transform cannot be gated per request, so the gate
  has to sit at registration. A new `knowledge/` is seen at the next location boot, not mid-session. (The TUI half
  has no such constraint and re-checks on every refresh.)
- **Gating the TUI half at setup** — rejected: see the status bar decision.
- **A `knowledge/` gate on `arwyl-extras`** — asked and declined (owner call), to keep extras independent of
  the knowledge tree (`../decision-plugin-split.md`).
- **An `opencode` entry in `.claude-plugin/marketplace.json`** — it isn't a Claude Code plugin
  (`../extras/incident-2026-08-31-arwyl-extras-invalid-agents-key.md` is what manifest-guessing costs).
- **Publishing to the npm registry now** — not done: no account or scope; a path entry exercises the same
  package shape, and both packages are `private`.

## Consequences accepted

- The contract adds about 2,100 tokens to every primary request, subagent sessions included, as a cached
  prefix.
- A project that ran the 1.x package still holds its copies (`AGENTS.md`, `.opencode/skills`,
  `.opencode/scripts`, `.opencode/.arwyl-lite-manifest.json`). The copied `AGENTS.md` doubles the contract
  until deleted by hand; the skill copies are shadowed by the registered ones.
- `arwyl-extras`' skill shows up in every project's skill list.
- Two more versions to bump per ship, `opencode/package.json` and `arwyl-extras/opencode/package.json`
  (`../decision-versioning.md`).
- The TUI half is a TSX file the host loads from the package path; it needs no install because the host provides
  `solid-js`, `@opentui/solid` and `@opencode/plugin`. Its `.js` logic is tested under Node, the component by a
  headless render (`npm run test:tui`) outside `npm test`.
- What has been seen on a real opencode host, and what is still unseen, is tracked in `../status.md` Open; the audits'
  "Not tested" sections list the original gaps.

## Deliberation

- `audit-2026-12-15-opencode-2x-port-review.md` — the prototype review, what changed from it, and the tests.
- `audit-2026-12-16-opencode-2x-statusbar-port.md` — the TUI half: sources, what changed from 1.x, what ran.
- `audit-2026-09-12-opencode-package-install-verification.md` — the 1.x package's live verification, and the
  two loader bugs it caught (kept as history; the mechanism it verified is retired).
- Session 2026-12-15 (this repo) — the owner's call to retire the 1.x pieces and to leave `arwyl-extras`
  ungated.
