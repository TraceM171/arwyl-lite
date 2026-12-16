# Audit — the opencode 2.x port: prototype review, what changed, what ran (2026-12-15)

**Status:** CLOSED 2026-12-15. The choices it produced are in `decision-package-install.md` (and the edits it
forced in `decision-multi-tool-integration.md`, `decision-plugin-split.md`, `decision-secret-capture-scope.md`,
`decision-opencode-statusline-design.md`, `decision-versioning.md`); this keeps the review.

**Trigger:** the owner is trialling one agent (DeepSeek) on plain opencode 2.5 with these plugins in the global
config, active for every project, with no hand-written `AGENTS.md` and nothing copied into projects. A working
prototype existed in the owner's opencode lab (a fake-model run of six checks, and three real DeepSeek prompts,
7 requests in all; both outside this repo). This pass turned it into the two packages on branch
`opencode-2x`, reviewing it rather than copying it. No opencode host, model or network was used here.

## What the prototype got right (kept)

The three registrations and where they hang — `ctx.session.hook("context")` pushing a text system part,
`ctx.skill.transform` with `editor.add`, `ctx.tool.hook("execute.after")` pushing onto `result.content` — and
the gate on a `knowledge/` folder. Reading the contract text once and the read line per request. Resolving
skill paths so the host's "base directory" makes `secret-capture`'s relative script path work.

## What the review changed

1. **Double registration.** The prototype skipped only the `context` hook on 2.x's reduced first `setup` call;
   `skill.transform` and `tool.hook` would register on both calls if the reduced context has them (unknown),
   duplicating the skill and the note. Now `setup` returns unless `ctx.session.hook` exists, as the harness's own
   2.x plugin does. Both packages.
2. **Status path match.** `endsWith("knowledge/status.md")` matched `notknowledge/status.md` and any other
   project's file; now an exact match on `<location>/knowledge/status.md` (also excludes `.local/status.md`).
   The `filePath` fallback is gone: 2.x names the argument `path`.
3. **The gate** accepted a *file* named `knowledge`; now a directory.
4. **CRLF.** `split("\n")` never matched a heading in a CRLF `status.md`; the check now splits like Python's
   `splitlines`, which the Claude Code hook uses.
5. **Skills registered idempotently:** an existing id is updated, not added again (the fake editor's `add`
   throws on a duplicate), so a reload or a stale copy cannot break or shadow it.
6. **`contract.md`:** removed the 1.x leftover "regardless of … project-local or global copy of the skill";
   the mandatory list says to skip files the closing line does not name.
7. **Skill wording the prototype missed:** `knowledge-org` still named `AGENTS.md` for the transitive
   "always read" rule and the live-capture trigger, and said a `knowledge-status-budget` hook counts entries
   (a Claude Code hook name); `curate`'s subagent step named an opencode tool. Now the knowledge-tree contract,
   the `[status-budget]` note, and Claude Code's generic "spawn a general-purpose agent" with no tool name
   (owner: `curate` always runs in a fresh session). `curate`'s and `reflect`'s `KNOWLEDGE_ORG.md`/`AGENTS.md`
   mentions now name the `knowledge-org` skill and the injected contract.
8. **`secret-capture`** was written for 1.x and cited this repo's `knowledge/` files, which a consumer does not
   have: it now says `shell` (2.x's name), cites nothing, and says the host's `shell` timeout was not measured
   (the 1.x measurement of 90 s+ does not carry over).
9. **No disposers.** The adapter attaches registrations to the plugin's scope; hand-rolled disposal was dead code.

## What ran

- `node --test` in `opencode/` — 37 tests, all pass: the status-budget function (limit inclusive at 300,
  multi-line flattening, blank line inside an entry, deeper/same/shallower headings, no heading, markers, CRLF,
  top five with "+N more", 70-character head, env override), and the plugin against a fake 2.x context (no
  `knowledge/` registers nothing, reduced context registers nothing, one registration of each kind, the contract
  once and byte-identical across requests and after a compaction, the read line, skills, the note on `write`
  and `edit`, and the paths and tools it must leave alone).
- `node --test` in `arwyl-extras/opencode/` — 8 tests, all pass (no gate, reduced context, scripts two levels
  above the skill, idempotent registration, shipped contents).
- Four mutations of `opencode/` (guard removed, loose path match, no CRLF split, no upsert) each failed exactly
  one test. `import 'arwyl-lite-opencode'` and `'arwyl-extras-opencode'` resolve through `exports["."]`;
  `npm pack --dry-run` lists only `src`, `skills` (and `scripts` for extras), no tests.

## Not tested (owner's opencode-level check)

That 2.5 calls `setup` as assumed and the reduced context registers nothing; the skill listed once and the note
once; the contract in a real request and again after a real compaction; the real global install, inert in a
folder with no `knowledge/`; `arwyl-lite` and `arwyl-extras` together, and with the owner's other plugins; the
advisory with a real model (the prototype's real run never went over budget); `secret-capture` under 2.x's
`shell` timeout and permission rules.

Two checks worth naming exactly:

- **One shared service.** The prototype was tried one project per sandbox; a global install puts every folder on
  one running service. If 2.x scopes hooks per process rather than per location, a folder with no `knowledge/`
  opened *after* one that has it could inherit the contract and the skills. Check: in one running service, open
  a folder with `knowledge/` first, then one without, and confirm the second one's request has no contract and
  no `reflect`/`curate`/`knowledge-org`.
- **Which file tools the host offers the model.** The note fires only for the `write` and `edit` tools; confirm
  those are what DeepSeek is offered for `knowledge/status.md`.
