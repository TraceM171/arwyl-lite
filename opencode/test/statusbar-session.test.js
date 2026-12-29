import assert from "node:assert/strict"
import { test } from "node:test"
import { isInside, knowledgeActivity } from "../src/statusbar/session.js"

const DIR = "/work/proj"
const KDIR = "/work/proj/knowledge"

// Shapes as stored by opencode 2.x (read from a real session's `session_message` rows, minus the text).
let seq = 0
const user = (text) => ({ id: `u${seq++}`, type: "user", time: { created: 1_000 + seq }, text })
const tool = (name, input, { status = "completed", text = "", metadata = {} } = {}) => ({
  type: "tool", id: `call${seq++}`, name, executed: true,
  state: status === "error" ? { status, input, error: { message: "failed" } } : { status, input, content: [{ type: "text", text }], metadata },
  time: { created: 1_000 },
})
const assistant = (parts, extra = {}) => ({
  id: `a${seq++}`, type: "assistant", agent: "build", time: { created: 1_000 + seq },
  model: { id: "strong", providerID: "litellm" }, content: parts, finish: "stop",
  tokens: { input: 10_000, output: 500, reasoning: 0, cache: { read: 0, write: 0 } }, ...extra,
})
const read = (path) => tool("read", { path }, { text: `Read file ${path}, lines 1-1\n1: x` })
const write = (path, content, created = true) =>
  tool("write", { path, content }, { text: `${created ? "Created" : "Wrote"} file successfully: ${path}` })
const edit = (path, additions, deletions, patch = "@@ -1 +1 @@\n-a\n+b") =>
  tool("edit", { path, oldString: "a", newString: "b", replaceAll: false }, { text: "Edit applied", metadata: { files: [{ file: path, patch, status: "modified", additions, deletions }] } })
const activity = (messages) => {
  const a = knowledgeActivity(messages, DIR, KDIR)
  return { read: [...a.readFiles].sort(), edited: [...a.editedFiles].sort() }
}
const K = (name) => `${KDIR}/${name}`

test("completed write and edit calls count as edits; a relative and an absolute spelling are the same file", () => {
  const s = activity([
    user("go"),
    assistant([write("knowledge/new.md", "a\nb\n"), edit("knowledge/old.md", 4, 1), edit(K("old.md"), 2, 2), read("knowledge/seen.md")]),
  ])
  assert.deepEqual(s, { read: [K("seen.md")], edited: [K("new.md"), K("old.md")] })
})

test("an edit with no recorded metadata still counts as an edit", () => {
  const s = activity([assistant([tool("edit", { path: "knowledge/a.md", oldString: "a", newString: "b" }, { metadata: {} })])])
  assert.deepEqual(s.edited, [K("a.md")])
})

test("a failed call and a call that is still running edit nothing; other tools are ignored", () => {
  const s = activity([assistant([
    tool("write", { path: "knowledge/a.md", content: "x" }, { status: "error" }),
    tool("edit", { path: "knowledge/b.md" }, { status: "running" }),
    tool("shell", { command: "cat knowledge/c.md" }),
  ])])
  assert.deepEqual(s, { read: [], edited: [] })
})

test("reads and edits are counted only inside knowledge/, with a separator boundary", () => {
  const s = activity([
    assistant([
      read("knowledge/_basic.md"), read("knowledge/status.md"), read("knowledge-old/x.md"), read("src/a.js"),
      edit("knowledge/status.md", 1, 0), write("knowledge-old/y.md", "z"), edit("src/a.js", 1, 1),
    ]),
  ])
  assert.deepEqual(s, { read: [K("_basic.md"), K("status.md")], edited: [K("status.md")] })
  assert.equal(isInside(KDIR, "/work/proj/knowledge-old/x.md"), false)
  assert.equal(isInside(KDIR, "/work/proj/knowledge/x.md"), true)
})

// --- compaction: everything counts from the last completed one ---
const compaction = (status = "completed") => ({ id: `c${seq++}`, type: "compaction", status, reason: "manual", summary: "s", time: { created: 5_000 } })

test("reads and edits count from the last completed compaction", () => {
  const before = [user("go"), assistant([read("knowledge/a.md"), read("knowledge/b.md"), edit("knowledge/a.md", 1, 0)])]
  const after = [user("resume"), assistant([read("knowledge/b.md")])]
  assert.deepEqual(activity([...before, compaction(), ...after]), { read: [K("b.md")], edited: [] })
  assert.deepEqual(activity([...before, compaction(), ...after, compaction()]), { read: [], edited: [] }) // only the last one matters
})

test("a compaction that failed or is still running resets nothing", () => {
  const m = [user("go"), assistant([read("knowledge/a.md"), edit("knowledge/a.md", 1, 0)])]
  for (const status of ["failed", "running", null]) {
    assert.deepEqual(activity([...m, compaction(status)]), { read: [K("a.md")], edited: [K("a.md")] }, String(status))
  }
})
