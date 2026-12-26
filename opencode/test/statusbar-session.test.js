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

test("completed write and edit calls count as edits; a relative and an absolute spelling are the same file", () => {
  const s = sum([
    user("go"),
    assistant([write("src/new.js", "a\nb\nc\n"), edit("src/old.js", 4, 1), edit("/work/proj/src/old.js", 2, 2), read("src/seen.js")]),
  ])
  assert.deepEqual([...s.nonKnowledgeEdits].sort(), ["/work/proj/src/new.js", "/work/proj/src/old.js"])
  assert.equal(s.toolCalls, 4) // a read is activity too
})

test("an edit with no recorded metadata still counts as an edit", () => {
  const s = sum([assistant([tool("edit", { path: "src/a.js", oldString: "a", newString: "b" }, { metadata: {} })])])
  assert.deepEqual([...s.nonKnowledgeEdits], ["/work/proj/src/a.js"])
})

test("a failed call and a call that is still running edit nothing; other tools are ignored", () => {
  const s = sum([assistant([tool("write", { path: "a.js", content: "x" }, { status: "error" }), tool("edit", { path: "b.js" }, { status: "running" }), tool("shell", { command: "ls" })])])
  assert.equal(s.nonKnowledgeEdits.size, 0)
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
  assert.equal(isInside(KDIR, "/work/proj/knowledge-old/x.md"), false)
  assert.equal(isInside(KDIR, "/work/proj/knowledge/x.md"), true)
})

test("with no knowledge folder, nothing is attributed to knowledge", () => {
  const s = summarize(scanSession([assistant([read("knowledge/_basic.md"), edit("knowledge/status.md", 1, 0)])], DIR), undefined)
  assert.equal(s.readFiles.size, 0)
  assert.equal(s.knowledgeEdited.size, 0)
  assert.equal(s.dirty.size, 0)
  assert.equal(s.nonKnowledgeEdits.size, 1)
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
  const knowledgeEdits = (n) => sum([assistant(Array.from({ length: n }, (_, i) => edit(`knowledge/k${i}.md`, 1, 0)))])
  assert.equal(reflectTrigger(knowledgeEdits(9), 5), "dirtiness")
  assert.equal(reflectTrigger(knowledgeEdits(8), 5), undefined) // 8 is not more than 8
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

// --- compaction: everything counts from the last completed one ---
const compaction = (status = "completed", created = 5_000) => ({ id: `c${seq++}`, type: "compaction", status, reason: "manual", summary: "s", time: { created } })
const K = (n, from = 0) => assistant(Array.from({ length: n }, (_, i) => edit(`knowledge/f${from + i}.md`, 1, 0)))

test("reads, edits and activity count from the last completed compaction", () => {
  const before = [user("go"), assistant([read("knowledge/a.md"), read("knowledge/b.md"), edit("knowledge/a.md", 1, 0), edit("src/x.js", 1, 0)])]
  const after = [user("resume"), assistant([read("knowledge/b.md")])]
  const s = sum([...before, compaction(), ...after])
  assert.deepEqual([...s.readFiles], ["/work/proj/knowledge/b.md"])
  assert.deepEqual([s.knowledgeEdited.size, s.nonKnowledgeEdits.size, s.dirty.size, s.toolCalls], [0, 0, 0, 1])
  assert.equal(sum([...before, compaction(), ...after, compaction()]).readFiles.size, 0) // only the last one matters
  assert.equal(scanSession([...before, compaction("completed", 7_000)], DIR).since, 7_000)
  assert.equal(scanSession(before, DIR).since, undefined)
})

test("a compaction that failed or is still running resets nothing", () => {
  const m = [user("go"), assistant([read("knowledge/a.md"), edit("knowledge/a.md", 1, 0)])]
  for (const status of ["failed", "running", undefined]) {
    const s = sum([...m, compaction(status === undefined ? null : status)])
    assert.deepEqual([s.readFiles.size, s.knowledgeEdited.size, s.dirty.size], [1, 1, 1], String(status))
  }
})

test("a reflect before a compaction does not cover the edits after it, resume note or not", () => {
  for (const note of [[user("resume")], []]) {
    const s = sum([user("go"), assistant([skillTool("reflect")]), compaction(), ...note, K(9)])
    assert.equal(s.reflected, false)
    assert.equal(s.dirty.size, 9)
    assert.equal(reflectTrigger(s, 0), "dirtiness")
  }
})

test("an unreflected stretch loses its nudge at a compaction, and the no-capture nudge can fire again", () => {
  assert.equal(reflectTrigger(sum([user("go"), K(9)]), 0), "dirtiness")
  assert.equal(reflectTrigger(sum([user("go"), K(9), compaction()]), 0), undefined)
  const code = assistant(Array.from({ length: 8 }, (_, i) => edit(`src/f${i}.js`, 1, 0)))
  assert.equal(reflectTrigger(sum([user("go"), K(1), assistant([skillTool("reflect")]), user("x"), code]), 0), undefined)
  assert.equal(reflectTrigger(sum([user("go"), K(1), assistant([skillTool("reflect")]), compaction(), user("x"), code]), 0), "edits")
})

test("a curate still running at a compaction keeps its exemption until the next real message", () => {
  const head = [user("curate"), assistant([skillTool("curate")]), K(3), compaction(), user("resume the curate"), K(9)]
  const s = sum(head)
  assert.deepEqual([s.knowledgeEdited.size, s.dirty.size], [9, 0])
  assert.equal(sum([...head, user("now this"), K(2, 20)]).dirty.size, 2)
  assert.equal(sum([user("curate"), assistant([skillTool("curate")]), user("thanks"), compaction(), user("resume"), K(4)]).dirty.size, 4) // it had ended
})
