# Status — Current State

**As of 2027-01-01.**

## Current version

`arwyl-lite` `0.1.34` (`claude_code/.claude-plugin/plugin.json`); `arwyl-extras` `0.3.6`
(`arwyl-extras/.claude-plugin/plugin.json`). Both from marketplace `arwyl-lite-marketplace` → GitHub
`TraceM171/arwyl-lite`, two `source` entries in one `.claude-plugin/marketplace.json`. The OpenCode 2.x packages:
`opencode/package.json` `0.2.6`,
`arwyl-extras/opencode/package.json` `0.1.1`.

On 2026-12-17 this machine's plugin cache held `arwyl-lite` `0.1.28` and `arwyl-extras` `0.3.6`, fetched by a manual
`/plugin marketplace update` that day (`0.1.29` is there too since, seen 2026-12-24) — the marketplace checkout had not moved since 2026-09-08. A cached
directory proves a fetch, not exercised behaviour: `arwyl-lite` `0.1.18`–`0.1.27` are unverified via the cache
path on this machine, and `0.1.28` only to the extent that its `reflect` ran from the cache path (2026-12-17);
otherwise behavioural (the dev-symlink path runs the working
copy directly regardless, see `conventions/incident-2026-09-02-statusline-unborn-branch-knowledge-repo.md`'s
Deliberation). `arwyl-extras` changes through `0.2.2` were verified by running the working-copy scripts
directly, not through the plugin cache path. Of the versions since, `0.3.1`, `0.3.3`, and `0.3.4` are each
confirmed live through a real cache path on a real consumer — see Recent changes below for which run
confirmed each, and the linked incident/audit files for the evidence; `0.3.2` (superseded same-day),
`0.3.5` and `0.3.6` are not cache-verified. `installed_plugins.json`-style metadata is not reliable evidence of a
consumer's actual version — see `stack.md` — trust the cache path or behavioural evidence.

## Recent changes

- **2027-01-01** — The contract opens with "Gather first, then work": by subject and by each kind of work, again after a compaction. Rule opened in time in 10 of 14 replays, 2 of 15 before. `arwyl-lite` `0.1.34`, OpenCode `0.2.6`. `conventions/decision-gather-first.md`.
- **2026-12-29** — `reflect?` is gone from both status lines; the contract tells the agent to run `reflect` before it compacts. `arwyl-lite` `0.1.33`, OpenCode `0.2.5`. `conventions/decision-reflect-before-compaction.md`.
- **2026-12-26** — Both status lines count knowledge reads, edits and `reflect?` from the last completed compaction, not the whole session. `arwyl-lite` `0.1.32`, OpenCode `0.2.4`. `decision-nudge-thresholds.md`.
- **2026-12-26** — `curate` prunes `status.md` and scripts its index check; `reflect`/`curate` follow a standing commit rule; decision premises are checked or marked. `arwyl-lite` `0.1.31`, OpenCode `0.2.3`. `conventions/audit-2026-12-26-field-study-rule-gaps.md`.
- **2026-12-24** — Both status lines: `reflect?` above 8 knowledge files (was 2), `curate?` at 25 changed (was 10) and never within 3 days of a curate. `arwyl-lite` `0.1.30`, OpenCode `0.2.2`; pushed. `decision-nudge-thresholds.md`.
- **2026-12-17** — Both status bars dropped the 1.x `session +A-D` segment (owner: the repo segments already show it). `arwyl-lite` `0.1.29`, the OpenCode package `0.2.1`; pushed. `opencode-port/decision-opencode-statusline-design.md`.
- **2026-12-17** — `arwyl-extras` `0.3.6`: the shipped `thorough` skill cited moved knowledge files, one under a project-named filename; it now cites `arwyl-lite`'s tree by current name. README, `field-study`, pre-commit and OpenCode comments repointed. `decision-versioning.md`.
- **2026-12-17** — curate: `knowledge/` grouped into three domains (`conventions/`, `extras/`, `opencode-port/`); project names replaced by generic labels across the shared tree, frozen records included (owner's rule). `_basic.md`.
- **2026-12-17** — Scanned the owner's projects folder for 1.x opencode leftovers (manifest, copied `AGENTS.md`, `.opencode/skills`, `scripts`): none, nothing deleted; the agent-harness consumer's `.opencode/skills` are its own tracked files. `opencode-port/decision-package-install.md`.
- **2026-12-17** — `arwyl-lite` bumped to `0.1.28` (owner's call) so the `.statusline-ignore` statusline change (`742f32b`) reaches Claude Code installs; pushed. `decision-versioning.md`.
- **2026-12-17** — OpenCode setup frozen for daily use; both packages load by local path. Reflect done; `main` (the 2.x packages, the status bar, the dialog fix) pushed to `origin`. Still unseen: a real reflect or curate clearing its nudge. `opencode-port/decision-package-install.md`.
- **2026-12-16** — OpenCode `secret-capture` dialogs say "the agent" instead of naming Claude, since opencode can run any model; the Claude Code script is unchanged. `0.1.1`, landed on `main`. `extras/decision-secret-capture-scope.md`.
- **2026-12-16** — OpenCode 2.x work landed on `main` from `opencode-2x` (owner's approval; three commits). The 1.x-format status bar is seen in the real 2.5 TUI; the session total keeps its ` ~` (owner's call). `opencode-port/decision-opencode-statusline-design.md`.
- **2026-12-16** — Status bar put back to the 1.x rows after the owner's setup run: `session +A-D`, repos, then (with `knowledge/`) blank row, knowledge repo, `4 (100%) · 3 (75%)`, nudges; no model, context or file list. Bottom of the panel. `opencode-port/decision-opencode-statusline-design.md`.
- **2026-12-16** — Status bar moved to the bottom of the right panel (`sidebar.footer`) and a model row added (display name, never the raw id), after the owner's setup run. Tests, tsc, headless render pass; real-TUI re-capture pending. `opencode-port/decision-opencode-statusline-design.md`.
- **2026-12-16** — Real 2.5 TUI check of the status bar: context, dialogs and `reflect?` clearing work. Fixed the over-wide knowledge row and the hidden nested knowledge repo; `secret-capture` passes `timeout: 200000`. `opencode-port/audit-2026-12-16-opencode-2x-statusbar-real-tui-check.md`.
- **2026-12-16** — OpenCode 2.x status bar back as `opencode/`'s TUI half: context, edited files and git in every folder, knowledge rows only with `knowledge/`. Typecheck, 40 new tests, headless render pass; real-TUI capture pending. `opencode-port/audit-2026-12-16-opencode-2x-statusbar-port.md`.
- **2026-12-15** — OpenCode rebuilt for 2.x on branch `opencode-2x`: `opencode/` and `arwyl-extras/opencode/` plugins register the contract, skills and status-budget note; the 1.x copies, manifest sync and statusline are retired. `opencode-port/audit-2026-12-15-opencode-2x-port-review.md`.
- **2026-09-12** — OpenCode package: an update now replaces what it installed (changed files rewritten,
  dropped skills removed, manifest-tracked); the project's own skills, `AGENTS.md`, and symlinks stay
  untouched. `0.1.1`. `opencode-port/decision-package-install.md`.
- **2026-09-12** — `AGENTS.md` budget reaffirmed fixed at 9,000 (owner: no more raises);
  `.githooks/pre-commit`'s failure message no longer offers raising it. `conventions/decision-agents-md-budget.md`.
- **2026-09-12** — curate: `opencode/package.json`'s `version` is now bumped per ship, same discipline as
  both `plugin.json`s (owner call). `decision-versioning.md`.
- **2026-09-12** — curate: retired `phases.md` (OpenCode Phases 1–4 all shipped) to a closed dated record;
  its still-in-force choices moved into decision files. `opencode-port/deploy-2026-09-12-opencode-support.md`.
- **2026-09-12** — package's `./tui` export confirmed live too (global install, no local config, real
  session): sidebar rendered correctly. Both halves verified. `opencode-port/decision-package-install.md`.
- **2026-09-12** — live-verified `opencode/` package's server half via a real `opencode run`; found+fixed
  a real bug (needs a plain `main` field, `exports` alone silently didn't resolve).
  `opencode-port/decision-package-install.md`.
- **2026-09-12** — `opencode/` ships as a real package (local-path/npm), bootstrap-on-load pattern with a
  real published precedent; manual symlink kept as Option B. `opencode-port/decision-package-install.md`.
- **2026-09-12** — OpenCode statusline: drill-down dialogs shipped (knowledge read/edit lists w/ dirty
  marker, per-repo collapsed diff view). Session diff stays non-interactive by design.
  `opencode-port/deploy-2026-09-12-opencode-support.md`.
- **2026-09-12** — OpenCode Phase 4 shipped: `opencode/plugins/statusline.tui.tsx` (`sidebar_footer`:
  git + knowledge + nudges); remaining unknowns verified via daily use, not a further test pass — owner
  call. `opencode-port/deploy-2026-09-12-opencode-support.md`.
- **2026-09-12** — OpenCode Phase 4 approved: `sidebar_footer` chosen after live comparison against
  `app_bottom`/`session_prompt_right`; child_process shell-out from a TUI plugin confirmed live.
  `opencode-port/deploy-2026-09-12-opencode-support.md`.
- **2026-09-12** — studied OpenCode statusline port feature-by-feature: nudge delivery is buildable now
  via the existing server plugin + toast, owner sign-off pending; rate-limits/effort stay out of scope.
  `opencode-port/audit-2026-09-12-opencode-statusline-feasibility.md`.
- **2026-09-12** — corrected an overstatement in `phases.md`: OpenCode plugin code genuinely can be a
  real package install (npm/local-path); owner chose to keep manual install anyway.
  `opencode-port/deploy-2026-09-12-opencode-support.md`.
- **2026-09-11** — shipped OpenCode support Phase 3 (minus the sweep-secrets backstop, deferred):
  `handoff` + `secret-capture` skills, ported simpler than Claude Code's (no backgrounding needed,
  confirmed live). `opencode-port/deploy-2026-09-12-opencode-support.md`.
- **2026-09-11** — shipped OpenCode support Phase 2: `opencode/plugins/status-budget.js`, a JS port
  (not a shell-out) of the status-budget check, verified end-to-end via a real `opencode run`.
  `opencode-port/deploy-2026-09-12-opencode-support.md`.
- **2026-09-11** — confirmed live: OpenCode's `tool.execute.after` hook can inject context (mutate
  `output.output`), unblocking Phase 2. `opencode-port/audit-2026-09-11-opencode-hook-injection-test.md`.
- **2026-09-11** — shipped OpenCode support Phase 1: `opencode/AGENTS.md` +
  `opencode/skills/{reflect,curate,knowledge-org}/SKILL.md`, README setup section. No plugin/hook code —
  OpenCode loads `AGENTS.md` natively. `opencode-port/deploy-2026-09-12-opencode-support.md`.
- **2026-09-11** — planned OpenCode support: phased plan plus the multi-tool ground rule made explicit
  as its own decision file. `decision-multi-tool-integration.md`, `opencode-port/deploy-2026-09-12-opencode-support.md`.
- **2026-09-08** — field study of the agent-harness consumer: live-capture fan-out — one open vendor question
  propagated across 5 files, 6x, in one session. Gated in AGENTS.md/KNOWLEDGE_ORG.md. `0.1.27`.
  `conventions/audit-2026-09-08-field-study-live-capture.md`.
- **2026-09-02** — statusline: `knowledge:` git segment silently dropped for a `knowledge/` repo with
  zero commits yet (unborn branch fails `rev-parse`). Fixed via `symbolic-ref` fallback. `0.1.26`.
  `conventions/incident-2026-09-02-statusline-unborn-branch-knowledge-repo.md`.
- **2026-09-02** — fourth consumer's `deep` run completed fully for the first time (no session limit
  hit); found a non-collapsing checklist status line and an over-length `investigator` report. `0.3.5`.
  `extras/audit-2026-09-02-field-study-thorough-deep.md`.
- **2026-09-01** — second real `deep` run confirmed `0.3.3` live via cache, then measured write-token
  duplication (3x) and a cross-account resume gap; fixed same day, `0.3.4`.
  `extras/audit-2026-09-01-thorough-second-deep-run.md`.
- **2026-09-01** — `thorough` `deep`/`max` gained a `speed` lever (fast/regular/slow), a dispatch
  manifest, and same-/cross-session resume-by-agent-ID, tested live. `0.3.3`.
  `extras/audit-2026-09-01-thorough-resume-design.md`.
- **2026-09-01** — corrected `0.3.2`'s rationale: live tests show batched dispatches *do* notify
  independently; the real fix is checkpoint-on-notification, not batching. Also found Claude Code's
  native "dynamic workflows" overlaps this work. `extras/decision-thorough-skill.md`.
- **2026-09-01** — `thorough` `deep`/`max` now dispatch `investigator` branches one at a time,
  checkpointing each into the checklist file as it returns, instead of a parallel batch — fixes the
  all-or-nothing loss below. `0.3.2`. `extras/decision-thorough-skill.md`.
- **2026-09-01** — first real `deep` dispatch (0.3.1, a third consumer): 5/6 branches, Sonnet 5,
  `effort:xhigh` confirmed live, but it burned a near-full 5-hour session window mid-run.
  `extras/incident-2026-09-01-thorough-deep-session-limit.md`.
- **2026-08-31** — `arwyl-extras` `0.3.0` failed to install entirely: invalid `agents` manifest key
  (no real plugin uses one). Fixed, `0.3.1`.
  `extras/incident-2026-08-31-arwyl-extras-invalid-agents-key.md`.
- **2026-08-31** — new `thorough` skill + `investigator` agent in `arwyl-extras`: leveled
  (standard/deep/max), any domain (research/planning/review) — enumerate-first default,
  fan-out/verify opt-in. `0.3.0`. `extras/decision-thorough-skill.md`.
- **2026-08-29** — field study of a second consumer (mobile app): 1 confirmed gap — a completed plan
  squatting the `phases.md` slot forces the next one to misfile. `KNOWLEDGE_ORG.md` / `curate.md` /
  `reflect.md` fixes, `0.1.25`. `conventions/audit-2026-08-29-field-study-mobile-app.md`.
- **2026-08-29** — statusline: `curate?` fired the instant a curate finished and never cleared —
  `curate_signal` counted drift since the marker *timestamp*, and `git log --since` re-counts
  curate's own tail commits at the same-second boundary. Now counts `<marker commit>..HEAD`.
  `0.1.24`. `1805468`.
- **2026-08-28** — statusline: the `curate?` check ran `git log` in `project_dir`, not a repo in a
  split knowledge/code layout — so it silently gave no signal and never fired. Now runs in the repo
  that tracks `knowledge/`. Bumped to `0.1.23`. `74862f1`.
- **2026-08-28** — AGENTS.md: new rule requiring `Read`/`Edit`/`Write` for knowledge files, not
  `cat`/`sed` — shell reads are invisible to the statusline tracker and the reflect/curate nudges,
  so bash-first sessions showed `0 read`. Budget 8800 → 9000. Bumped to `0.1.22`. `33e6d46`.
- **2026-08-25** — statusline: knowledge line silently fell back to the general repo list at
  launch (a not-yet-created transcript was treated as an error, not zero activity). Bumped to
  `0.1.21`. `17eeaf3`.
- **2026-08-25** — statusline: added a `CLAUDE_ACTIVE_PROFILE` indicator to the last line;
  trimmed several inline comments. `22684c3`.
- **2026-08-04** — statusline: `knowledge/`'s own repo (when separate from project_dir) now
  reports on the `knowledge:` line, not the general repo list; plus git-segment style tightening.
  Bumped to `0.1.20`. `2926b28`, `d0f69f7`, `f879f5f`, `edb678f`.
- **2026-08-04** — statusline: multi-repo support — `knowledge/` and code can be separate repos
  (up to 3 levels deep), each listed with `↑ahead↓behind`. Bumped to `0.1.19`. `f8d6b6e`.
- **2026-08-04** — statusline: git segment vanished when session `cwd` drifted outside the repo;
  re-anchored to stable `workspace.project_dir`. Bumped to `0.1.18`. `f9ed8e7`.
- **2026-07-31** — `secret-capture` dialog now takes separate what/why arguments; fixed
  `zenity --password` silently ignoring custom `--text` (switched to `--entry --hide-text`, the
  dialog type that actually renders it). `0.2.1` → `0.2.2`. `ed6916e`.
- **2026-07-31** — first real-consumer use hit a categorical auto-mode classifier deny on
  `secret-capture`'s invocation; confirmed working under manual mode. `0.2.0` → `0.2.1`.
  `extras/incident-2026-07-31-secret-capture-auto-mode-block.md`.
- **2026-07-31** — shipped `secret-capture` in `arwyl-extras` (`0.1.1` → `0.2.0`): OS-dialog capture
  script + cleanup script + `Stop`-hook sweep backstop. `SKILL.md`, `extras/decision-secret-capture-scope.md`,
  `extras/incident-2026-07-31-capture-secret-cleanup-bug.md`.
- **2026-07-31** — `arwyl-extras`' `handoff` shipped empty (dangling symlink from the split); fixed,
  bumped to `0.1.1`. `extras/incident-2026-07-31-arwyl-extras-symlink.md`.
- **2026-07-31** — split `handoff` out of `arwyl-lite` into a new sibling plugin `arwyl-extras`
  (`arwyl-extras/`, marketplace entry added), version `0.1.0`; `arwyl-lite` bumped to `0.1.17` for the
  removal. `decision-plugin-split.md`.
- **2026-07-29** — bumped to `0.1.16` to ship the field-study rule fixes + status-budget hook (previously landed at `0.1.15` but not version-bumped, so no install picked them up). `f18e998`, `decision-versioning.md`.
- **2026-07-29** — field study of a consumer's first curate pass: 6 findings, 7 rule fixes, and a new `PostToolUse` status-budget hook. `conventions/audit-2026-07-29-field-study-curate.md`, `decision-mechanism-over-prose.md`.
- **`f4d5fcc`** — internal `field-study` skill (`.claude/skills/`, not shipped): study a consumer to find arwyl system gaps. `.claude/skills/field-study/SKILL.md`.
- **`9541468`** — added the "Place for retrieval" rule (retrievability as a second placement axis, wired through AGENTS/reflect/curate). Preventive — `conventions/decision-retrievability.md`.
- **`5b28d68`** — **Decision** added as a sixth kind, plus five rule fixes, all traced to one root cause in a field review. Bumped to 0.1.14. Why + rejected alternatives: `conventions/decision-taxonomy-kinds.md`.
- **`6aca49d`** — curate: `_curated.md` marker became a full UTC timestamp, stamped after the pass's own commit — both bare dates and same-commit stamping made a pass recount its own work as drift. Bumped to 0.1.13. `stack.md`.
- **`3df49f2`** — statusline: curate's own knowledge edits no longer count toward the dirtiness/dup-risk trigger (mirrors the existing reflect-boundary exclusion). Bumped to 0.1.12.
- **`b0471bd`** — statusline: dropped always-on dirty/changed baseline stats (nudge-only now), fixed read/edit % exceeding 100% after mid-session file renames/deletes. Bumped to 0.1.11.
- **`efd5ed9`** — added "Open entries are pointers, not plans" (status/plan split, `phases.md`/`plan.md`) and de-biased infra-only examples across the rule docs. Bumped to 0.1.10.
- **`85fe55a`** — merged statusline's dirtiness stat into the reflect segment (`reflect: N dirty (Y%)`), made the count clickable. Bumped to 0.1.9.
- **`0e783e3`** — fixed the reflect-boundary detector: tool-result and `isMeta` transcript entries were closing the boundary before reflect's own edits ran, so its own writes always counted as dirty. Bumped to 0.1.8.
- **`e0219f6`** — fixed reflect-boundary detection missing user-typed `/reflect` invocations (no assistant `tool_use` emitted for those) — partial fix, see `0e783e3` for the rest. Bumped to 0.1.7.
- **`2146543`** — fixed reflect-boundary detection not matching marketplace-namespaced skill names (`arwyl-lite:reflect`), so the nudge never cleared for the field-test consumer. Bumped to 0.1.6.
- **`d089882`** — made statusline's read/edited/branch/session counts clickable (OSC8 hyperlink) — each opens a generated local HTML page with details/diffs.
- **`655e47f`** — statusline's `reflect?` nudge gained a second trigger: fires again after >2 knowledge files edited since the last reflect pass, not just once per session. Bumped to 0.1.5.
- **`59a6207`** — closed the live-capture duplication gap: status.md recent-changes entries must be pointers not records (this rule), append-to-existing-file added as a mandatory `KNOWLEDGE_ORG.md` reread trigger, reflect gained a session-scoped dedup-audit step.
- **`09556ec`** — `SessionStart` hook stopped inlining large knowledge files (`_basic.md`/`status.md`) — see `stack.md`'s "AGENTS.md is inlined; knowledge files are not".
- **`cda2226`** — renamed from `agents-knowledge` to `arwyl-lite` (plugin + marketplace name).

## Open

- Check from about 2027-01-12, in real use, how often the agent compacted without a `reflect` and whether anything was lost; a mechanism only if it was. `conventions/decision-reflect-before-compaction.md`.
- Marketplace auto-update: this machine's checkout sat at 2026-09-08 through three months of pushes until a
  manual `/plugin marketplace update` — check its `/plugin` auto-update toggle against `decision-versioning.md`.
- Re-verify `secret-capture` from the actual plugin cache path — `0.3.6` is now cached on this machine, but
  the `0.2.1`–`0.3.1` changes were only verified against the working copy directly.
- `thorough`'s still-open items (cross-account resume, write scoping, `max` never run, the cost warning, a
  workflow-based alternative): `extras/decision-thorough-skill.md`, "Consequences accepted".
- `secret-capture`'s macOS (`osascript`) and Windows dialog paths are unverified — only the Linux
  X11/Wayland `zenity` path has a real end-to-end test. Not a concern for now (owner, 2026-12-17);
  `extras/decision-secret-capture-scope.md`.
- OpenCode 2.x packages (on `main`, pushed; in daily use from 2026-12-17): seen on the real 2.5.1 install, per the
  agent-harness session — skills offered once and none in a folder without `knowledge/`, the `curate?` row, the `0.1.1`
  dialog text. Still unseen: a real `curate` clearing its nudge. The
  `sweep-secrets` backstop is out of scope (owner's call). `opencode-port/audit-2026-12-15-opencode-2x-port-review.md`.
- `secret-capture` is categorically blocked by Claude Code's auto-mode classifier; confirmed working
  under manual mode. Auto-mode-with-allowlist specifically is untested, not known to fail.
  `extras/incident-2026-07-31-secret-capture-auto-mode-block.md`.
- Claude Code's `statusline.py` still hides a `knowledge/` repo nested under a project repo; the 2.x bar fixed
  its copy of the gap, the Python one is unchanged. `opencode-port/audit-2026-12-16-opencode-2x-statusbar-real-tui-check.md`.
