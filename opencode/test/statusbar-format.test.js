import assert from "node:assert/strict"
import { test } from "node:test"
import { gitParts, knowledgeCountParts, nudgeParts, pct, ROW_BUDGET, rowText, sessionParts } from "../src/statusbar/format.js"

// The panel is about 40 cells and clips a longer row. These are the rows the bar draws, in the 1.x format, measured.
const cells = (text) => [...text].length // every character in these rows is one cell wide
const fits = (text) => assert.ok(cells(text) <= ROW_BUDGET, `${JSON.stringify(text)} is ${cells(text)} cells, over ${ROW_BUDGET}`)

test("the budget leaves room inside a 40-cell panel", () => {
  assert.ok(ROW_BUDGET <= 38)
})

test("the session row is `session +A-D`, with ` ~` only when a total is a floor", () => {
  assert.equal(rowText(sessionParts(12, 3)), "session +12-3")
  assert.equal(rowText(sessionParts(0, 0)), "session +0-0")
  assert.equal(rowText(sessionParts(12, 3, true)), "session +12-3 ~")
  assert.deepEqual(sessionParts(1, 1).map(([, tone]) => tone), ["label", "value"]) // muted "session ", normal "+A-D"
})

test("the counts row is the 1.x one: `4 (100%) · 3 (75%)`, no words", () => {
  assert.equal(rowText(knowledgeCountParts(4, 3, 4)), "4 (100%) · 3 (75%)")
  assert.equal(rowText(knowledgeCountParts(0, 0, 0)), "0 (0%) · 0 (0%)")
  assert.deepEqual(knowledgeCountParts(4, 3, 4).map(([, tone]) => tone), ["value", "label", "value", "label", "value", "label", "value", "label"])
})

test("the session row and the counts row fit for the worst realistic counts", () => {
  for (const [ins, del, approximate] of [[0, 0, false], [9999, 9999, true], [123456, 654321, true]]) fits(rowText(sessionParts(ins, del, approximate)))
  for (const [read, edited, total] of [[1, 1, 1], [4, 3, 4], [99, 99, 99], [100, 100, 100], [999, 999, 999], [9999, 9999, 9999]]) {
    fits(rowText(knowledgeCountParts(read, edited, total)))
  }
})

test("a nudge row fits with every reason reflect can give", () => {
  // The reasons reflectTrigger joins with "+": edits and activity need no knowledge edits, dirtiness needs some.
  for (const reason of ["edits", "activity", "dirtiness", "edits+activity", "edits+activity+dirtiness"]) {
    for (const name of ["reflect", "curate"]) fits(rowText(nudgeParts(name, reason)))
  }
  assert.equal(rowText(nudgeParts("reflect", "dirtiness")), "● reflect? (dirtiness)")
  assert.deepEqual(nudgeParts("reflect", "edits").map(([, tone]) => tone), ["warning", "value", "label"])
})

const status = (extra = {}) => ({ ok: true, branch: "main", ins: 0, del: 0, ahead: 0, behind: 0, ...extra })

test("a repo row is `● label branch ↑a↓b +ins-del`; the diff only when there is one; `?` when git failed", () => {
  assert.equal(rowText(gitParts(status(), "")), "● main ↑0↓0") // the dot, a space, the (empty) muted label, the branch
  assert.equal(rowText(gitParts(status({ ins: 5, del: 2, ahead: 1, behind: 3 }), "svc/ ")), "● svc/ main ↑1↓3 +5-2")
  assert.equal(rowText(gitParts({ ok: false }, "")), "● ? ↑?↓?")
  assert.deepEqual(gitParts(status(), "x").map(([, tone]) => tone), ["dot", "label", "value", "label", "value", "label", "value", "value"])
})

test("repo rows fit for typical names (a long branch name is cut by the panel, not by the bar)", () => {
  fits(rowText(gitParts(status({ branch: "feature/status-bar", ins: 120, del: 45, ahead: 2, behind: 11 }), "")))
  fits(rowText(gitParts(status({ branch: "main", ins: 1234, del: 567, ahead: 12, behind: 3 }), "services/ ")))
})

test("pct: whole percent, 0 for an empty tree, capped at 100", () => {
  assert.equal(pct(1, 3), 33)
  assert.equal(pct(0, 0), 0)
  assert.equal(pct(5, 4), 100)
})
