import assert from "node:assert/strict"
import { test } from "node:test"
import { budget, statusBudgetNote } from "../src/status-budget.js"

delete process.env.ARWYL_STATUS_ENTRY_BUDGET // the default-limit test must not see an override from the shell

// A one-line entry of exactly `n` characters. The whole entry, bullet included, is what is measured (as in the
// Python hook).
const entry = (n, label = "x") => "- " + label.padEnd(n - 2, label)
const status = (...bodyLines) => ["# Status", "", "## Recent changes", "", ...bodyLines, "", "## Open", "", "- one open item"].join("\n")

test("an entry within budget gives no note", () => {
  assert.equal(statusBudgetNote(status(entry(120), entry(200)), 300), undefined)
})

test("the limit is inclusive: exactly 300 characters passes, 301 is over", () => {
  assert.equal(entry(300).length, 300)
  assert.equal(statusBudgetNote(status(entry(300)), 300), undefined)
  const note = statusBudgetNote(status(entry(301)), 300)
  assert.ok(note)
  assert.match(note, /1 'recent changes' entry is over the 300-character budget/)
  assert.match(note, /301 chars:/)
})

test("one over-budget entry is reported, in-budget neighbours are not", () => {
  const note = statusBudgetNote(status(entry(100, "a"), entry(400, "b"), entry(100, "c")), 300)
  assert.match(note, /^\[status-budget\] knowledge\/status\.md: 1 'recent changes' entry is over/)
  assert.match(note, /400 chars: - bbb/)
  assert.doesNotMatch(note, /aaaa|cccc/)
  assert.match(note, /knowledge-org skill/)
})

test("a multi-line entry is flattened (newlines become single spaces) before measuring", () => {
  // 3 physical lines, each short; flattened it is over budget.
  const part = "w".repeat(120)
  const multi = [`- ${part}`, `  ${part}`, `  ${part}`].join("\n")
  assert.equal(statusBudgetNote(status(multi), 400), undefined) // 2 + 120 + 1 + 120 + 1 + 120 = 364
  assert.match(statusBudgetNote(status(multi), 300), /364 chars:/)
})

test("a blank line does not end an entry: bullet, blank, indented narrative is one entry", () => {
  const paragraph = ["- short head", "", "  " + "n".repeat(350)].join("\n")
  assert.match(statusBudgetNote(status(paragraph), 300), /1 'recent changes' entry/)
})

test("a deeper heading inside the section does not end the block", () => {
  const text = ["# Status", "## Recent changes", entry(50), "### 2026-09", entry(400, "d"), "## Open", entry(500, "z")].join("\n")
  const note = statusBudgetNote(text, 300)
  assert.match(note, /400 chars: - ddd/)
  assert.doesNotMatch(note, /zzz/) // the Open section is outside the block
})

test("a same-level heading ends the block", () => {
  const text = ["# Status", "## Recent changes", entry(50), "## Open", entry(500, "z")].join("\n")
  assert.equal(statusBudgetNote(text, 300), undefined)
})

test("a shallower heading ends the block", () => {
  const text = ["# Status", "### Recent changes", entry(50), "## Open", entry(500, "z")].join("\n")
  assert.equal(statusBudgetNote(text, 300), undefined)
})

test("no 'Recent changes' heading, or none with entries, gives no note", () => {
  assert.equal(statusBudgetNote("# Status\n\n## Open\n\n" + entry(900), 300), undefined)
  assert.equal(statusBudgetNote("# Status\n\n## Recent changes\n\nnothing yet\n", 300), undefined)
  assert.equal(statusBudgetNote("", 300), undefined)
})

test("the heading match is case-insensitive and tolerates extra words", () => {
  assert.ok(statusBudgetNote(["## RECENT   CHANGES (newest first)", entry(400)].join("\n"), 300))
})

test("list markers - * + all start an entry; an indented marker does not", () => {
  const text = ["## Recent changes", "- " + "a".repeat(400), "* " + "b".repeat(400), "+ " + "c".repeat(400), "  - " + "d".repeat(400)].join("\n")
  // the indented line belongs to the "+" entry (flattened), so there are three entries, all over budget
  assert.match(statusBudgetNote(text, 300), /3 'recent changes' entries are over/)
})

test("CRLF line endings are handled like LF", () => {
  const text = status(entry(100), entry(400, "q")).replace(/\n/g, "\r\n")
  assert.match(statusBudgetNote(text, 300), /1 'recent changes' entry is over/)
})

test("entries are listed longest first, five at most, with a '+N more' line", () => {
  const lens = [310, 320, 330, 340, 350, 360, 370]
  const note = statusBudgetNote(status(...lens.map((n, i) => entry(n, String(i)))), 300)
  assert.match(note, /7 'recent changes' entries are over/)
  const shown = [...note.matchAll(/  - (\d+) chars:/g)].map((m) => Number(m[1]))
  assert.deepEqual(shown, [370, 360, 350, 340, 330])
  assert.match(note, /\(\+2 more over budget\)/)
})

test("the quoted head of an entry is 70 characters", () => {
  const note = statusBudgetNote(status("- " + "h".repeat(400)), 300)
  assert.ok(note.includes(`- ${"h".repeat(68)}...`))
  assert.ok(!note.includes("h".repeat(69)))
})

test("budget(): default 300, ARWYL_STATUS_ENTRY_BUDGET overrides, junk and non-positive fall back", () => {
  assert.equal(budget({}), 300)
  assert.equal(budget({ ARWYL_STATUS_ENTRY_BUDGET: "150" }), 150)
  for (const bad of ["abc", "", "0", "-5"]) assert.equal(budget({ ARWYL_STATUS_ENTRY_BUDGET: bad }), 300)
})

test("the default limit is the 300-character budget", () => {
  assert.equal(statusBudgetNote(status(entry(300))), undefined)
  assert.ok(statusBudgetNote(status(entry(301))))
})
