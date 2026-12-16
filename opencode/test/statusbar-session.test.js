import assert from "node:assert/strict"
import { test } from "node:test"
import {
  invokesSkill, isInside, reflectTrigger, scanSession, summarize, toMillis,
} from "../src/statusbar/session.js"

const DIR = "/work/proj"
const KDIR = "/work/proj/knowledge"

// Shapes as stored by opencode 2.x (read from a real session's `session_message` rows, minus the text).
let seq = 0
const user = (text) => ({ id: `u${seq++}`, type: "user", time: { created: 1_000 + seq }, text })
const synthetic = (text) => ({ id: `s${seq++}`, type: "synthetic", time: { created: 1_000 + seq }, text })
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
const skillTool = (id, status = "completed") => tool("skill", { id }, { status, text: "loaded" })

const sum = (messages, knowledge = KDIR) => summarize(scanSession(messages, DIR), knowledge)

test("edited files come from completed write and edit calls, with their own line counts", () => {
  const s = sum([
    user("go"),
    assistant([write("src/new.js", "a\nb\nc\n"), edit("src/old.js", 4, 1), edit("/work/proj/src/old.js", 2, 2), read("src/seen.js")]),
  ])
  assert.deepEqual(s.files.map((f) => f.path), ["/work/proj/src/old.js", "/work/proj/src/new.js"]) // most recent first
  const old = s.files.find((f) => f.path.endsWith("old.js"))
  assert.equal(old.ins, 6) // a relative and an absolute spelling are the same file
  assert.equal(old.del, 3)
  assert.equal(old.patches.length, 2)
  assert.equal(s.files.find((f) => f.path.endsWith("new.js")).ins, 3)
  assert.equal(s.ins, 9)
  assert.equal(s.del, 3)
  assert.equal(s.approximate, false)
})

test("a write over an existing file is edited but has no exact count; the total says so", () => {
  const s = sum([assistant([write("src/a.js", "x\ny\n", false)])])
  assert.equal(s.files.length, 1)
  assert.equal(s.files[0].exact, false)
  assert.equal(s.ins, 0)
  assert.equal(s.approximate, true)
})

test("an edit with no recorded metadata still counts as an edited file", () => {
  const s = sum([assistant([tool("edit", { path: "src/a.js", oldString: "a", newString: "b" }, { metadata: {} })])])
  assert.deepEqual(s.files.map((f) => f.path), ["/work/proj/src/a.js"])
  assert.equal(s.approximate, true)
})

test("a failed call and a call that is still running edit nothing; other tools are ignored", () => {
  const s = sum([assistant([tool("write", { path: "a.js", content: "x" }, { status: "error" }), tool("edit", { path: "b.js" }, { status: "running" }), tool("shell", { command: "ls" })])])
  assert.equal(s.files.length, 0)
  assert.equal(s.toolCalls, 0)
})

test("knowledge reads and edits are counted only inside knowledge/, with a separator boundary", () => {
  const s = sum([
    assistant([
      read("knowledge/_basic.md"), read("knowledge/status.md"), read("knowledge-old/x.md"), read("src/a.js"),
      edit("knowledge/status.md", 1, 0), write("knowledge-old/y.md", "z"), edit("src/a.js", 1, 1),
    ]),
  ])
  assert.deepEqual([...s.readFiles].sort(), ["/work/proj/knowledge/_basic.md", "/work/proj/knowledge/status.md"])
  assert.deepEqual([...s.knowledgeEdited], ["/work/proj/knowledge/status.md"])
  assert.equal(s.nonKnowledgeEdits.size, 2)
  assert.equal(s.files.length, 3) // edited files are counted in every folder
  assert.equal(isInside(KDIR, "/work/proj/knowledge-old/x.md"), false)
  assert.equal(isInside(KDIR, "/work/proj/knowledge/x.md"), true)
})

test("with no knowledge folder, nothing is attributed to knowledge", () => {
  const s = summarize(scanSession([assistant([read("knowledge/_basic.md"), edit("knowledge/status.md", 1, 0)])], DIR), undefined)
  assert.equal(s.readFiles.size, 0)
  assert.equal(s.knowledgeEdited.size, 0)
  assert.equal(s.dirty.size, 0)
  assert.equal(s.files.length, 1)
})

test("reflect is detected from a typed command, the skill tool, and a stored skill message; a namespace is ignored", () => {
  assert.equal(invokesSkill(user("/reflect"), "reflect"), true)
  assert.equal(invokesSkill(user("/arwyl-lite:reflect now"), "reflect"), true)
  assert.equal(invokesSkill(user("please reflect on this"), "reflect"), false)
  assert.equal(invokesSkill(user("/reflection"), "reflect"), false)
  assert.equal(invokesSkill(assistant([skillTool("reflect")]), "reflect"), true)
  assert.equal(invokesSkill(assistant([skillTool("arwyl-lite:reflect")]), "reflect"), true)
  assert.equal(invokesSkill(assistant([skillTool("reflect", "error")]), "reflect"), false)
  assert.equal(invokesSkill(assistant([skillTool("curate")]), "reflect"), false)
  assert.equal(invokesSkill({ type: "skill", name: "reflect", text: "..." }, "reflect"), true)
  assert.equal(invokesSkill({ type: "skill", name: "curate", text: "..." }, "reflect"), false)
})

test("knowledge edits are dirty until a reflect; the reflect's own edits are not", () => {
  const before = [user("work"), assistant([edit("knowledge/a.md", 1, 0), edit("knowledge/b.md", 1, 0), edit("knowledge/c.md", 1, 0)])]
  assert.equal(sum(before).dirty.size, 3)
  const reflecting = [...before, user("/reflect"), assistant([skillTool("reflect"), edit("knowledge/status.md", 1, 0)])]
  assert.equal(sum(reflecting).dirty.size, 0) // all earlier edits are before the reflect, its own edits are inside its window
  const after = [...reflecting, user("thanks"), assistant([edit("knowledge/d.md", 1, 0)])]
  assert.deepEqual([...sum(after).dirty], ["/work/proj/knowledge/d.md"])
})

test("a synthetic message does not close the reflect window; only the next real user message does", () => {
  const s = sum([user("/reflect"), assistant([skillTool("reflect")]), synthetic("subagent finished"), assistant([edit("knowledge/a.md", 1, 0)]), user("ok")])
  assert.equal(s.dirty.size, 0) // the edit is still inside reflect's own window
})

test("a curate window hides the edits curate itself makes", () => {
  const s = sum([
    user("curate"), assistant([skillTool("curate"), edit("knowledge/a.md", 1, 0), edit("knowledge/b.md", 1, 0), edit("knowledge/c.md", 1, 0)]),
    user("done"), assistant([edit("knowledge/z.md", 1, 0)]),
  ])
  assert.deepEqual([...s.dirty], ["/work/proj/knowledge/z.md"])
})

test("the reflect? nudge: dirtiness, edits without any knowledge edit, and activity", () => {
  const dirty = sum([assistant([edit("knowledge/a.md", 1, 0), edit("knowledge/b.md", 1, 0), edit("knowledge/c.md", 1, 0)])])
  assert.equal(reflectTrigger(dirty, 5), "dirtiness")
  assert.equal(reflectTrigger(sum([assistant([edit("knowledge/a.md", 1, 0), edit("knowledge/b.md", 1, 0)])]), 5), undefined) // 2 is not more than 2
  const many = sum([assistant(Array.from({ length: 8 }, (_, i) => edit(`src/f${i}.js`, 1, 0)))])
  assert.equal(reflectTrigger(many, 5), "edits")
  const reflected = sum([user("/reflect"), assistant([skillTool("reflect")]), user("go"), assistant(Array.from({ length: 8 }, (_, i) => edit(`src/f${i}.js`, 1, 0)))])
  assert.equal(reflectTrigger(reflected, 5), undefined) // reflect already ran
  const busy = sum([assistant(Array.from({ length: 45 }, (_, i) => read(`src/f${i}.js`)))])
  assert.equal(reflectTrigger(busy, 29), undefined)
  assert.equal(reflectTrigger(busy, 30), "activity")
})

test("toMillis accepts a number, a Date, a string and an Effect DateTime", () => {
  assert.equal(toMillis(5), 5)
  assert.equal(toMillis(new Date(7)), 7)
  assert.equal(toMillis("1970-01-01T00:00:00.009Z"), 9)
  assert.equal(toMillis({ epochMillis: 11 }), 11)
  assert.equal(toMillis(undefined), undefined)
  assert.equal(toMillis("nonsense"), undefined)
})
