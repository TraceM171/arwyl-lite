// Plugin-level checks against a fake 2.x context: no opencode, no model, no network. What this cannot show — that
// the real host calls these hooks as assumed — is the owner's opencode-level check (knowledge/status.md, Open).
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, isAbsolute, join } from "node:path"
import { after, test } from "node:test"
import { fileURLToPath } from "node:url"
import plugin, { bundledSkills, readLine } from "../src/index.js"

delete process.env.ARWYL_STATUS_ENTRY_BUDGET

const PKG = dirname(dirname(fileURLToPath(import.meta.url)))
const root = mkdtempSync(join(tmpdir(), "arwyl-lite-test-"))
after(() => rmSync(root, { recursive: true, force: true }))

let n = 0
const project = (files = {}) => {
  const dir = join(root, `p${n++}`)
  mkdirSync(dir, { recursive: true })
  for (const [rel, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true })
    writeFileSync(join(dir, rel), text)
  }
  return dir
}
const KNOWLEDGE = { "knowledge/_basic.md": "# index\n", "knowledge/status.md": "# Status\n" }

// A fake context that records every registration. `skills` is the skill editor's backing store; `add` throws on a
// duplicate id, the worst case for a double registration.
function fakeCtx(directory, { full = true } = {}) {
  const calls = { session: [], skill: [], tool: [] }
  const skills = new Map()
  const editor = {
    list: () => [...skills.values()],
    get: (id) => skills.get(id),
    add(skill) {
      if (skills.has(skill.id)) throw new Error(`duplicate skill ${skill.id}`)
      skills.set(skill.id, structuredClone(skill))
    },
    update: (id, fn) => fn(skills.get(id)),
    remove: (id) => skills.delete(id),
  }
  const ctx = {
    location: { directory },
    skill: { transform: async (cb) => (calls.skill.push(cb), { dispose() {} }) },
    tool: { hook: async (name, cb) => (calls.tool.push({ name, cb }), { dispose() {} }) },
    session: full ? { hook: async (name, cb) => (calls.session.push({ name, cb }), { dispose() {} }) } : {},
  }
  const registered = () => calls.session.length + calls.skill.length + calls.tool.length
  const request = (messages = []) => {
    const event = { system: [{ type: "text", text: "host system prompt" }], messages }
    for (const h of calls.session.filter((c) => c.name === "context")) h.cb(event)
    return event
  }
  const applySkills = () => calls.skill.forEach((cb) => cb(editor))
  const afterTool = async (event) => {
    for (const h of calls.tool.filter((c) => c.name === "execute.after")) await h.cb(event)
    return event
  }
  return { ctx, calls, skills, registered, request, applySkills, afterTool }
}
const boot = async (directory, opts) => {
  const f = fakeCtx(directory, opts)
  await plugin.setup(f.ctx)
  return f
}

test("plugin id", () => assert.equal(plugin.id, "arwyl-lite"))

test("no knowledge/ folder: nothing is registered, so the request is the one with no plugin", async () => {
  const f = await boot(project({ "README.md": "x" }))
  assert.equal(f.registered(), 0)
  assert.deepEqual(f.request().system, [{ type: "text", text: "host system prompt" }])
})

test("knowledge that is a file, not a folder: nothing is registered", async () => {
  assert.equal((await boot(project({ knowledge: "not a directory" }))).registered(), 0)
})

test("no location directory: nothing is registered", async () => {
  const f = fakeCtx(undefined)
  f.ctx.location = undefined
  await plugin.setup(f.ctx)
  assert.equal(f.registered(), 0)
})

test("the reduced first setup context (no session.hook) registers nothing, even with knowledge/", async () => {
  assert.equal((await boot(project(KNOWLEDGE), { full: false })).registered(), 0)
})

test("setup is nothing but registrations: one context hook, one skill transform, one execute.after hook", async () => {
  const f = await boot(project(KNOWLEDGE))
  assert.deepEqual(f.calls.session.map((c) => c.name), ["context"])
  assert.equal(f.calls.skill.length, 1)
  assert.deepEqual(f.calls.tool.map((c) => c.name), ["execute.after"])
})

test("the contract is added once, as a text system part after the host's parts", async () => {
  const f = await boot(project(KNOWLEDGE))
  const { system } = f.request()
  assert.equal(system.length, 2)
  assert.deepEqual(system[0], { type: "text", text: "host system prompt" })
  assert.equal(system[1].type, "text")
  assert.match(system[1].text, /^# Knowledge-tree contract \(arwyl-lite\)/)
  assert.equal(system[1].text.split("# Knowledge-tree contract").length - 1, 1)
})

test("the read line names the mandatory files that exist and are not empty, in order", async () => {
  const dir = project({ ...KNOWLEDGE, "knowledge/.local/_basic.md": "" }) // .local/_basic.md is empty
  assert.equal(
    readLine(dir),
    "Before doing anything else in a session, read these files in full, in order: knowledge/_basic.md, knowledge/status.md. If their content is already in this conversation, do not read them again.",
  )
  const text = (await boot(dir)).request().system[1].text
  assert.ok(text.endsWith(readLine(dir)))
  assert.ok(!text.includes("knowledge/.local/_basic.md, "))
  const all = project({ ...KNOWLEDGE, "knowledge/.local/_basic.md": "x" })
  assert.match(readLine(all), /knowledge\/_basic\.md, knowledge\/\.local\/_basic\.md, knowledge\/status\.md\./)
})

test("with no mandatory file yet, the part is the contract alone", async () => {
  const dir = project({ "knowledge/notes.md": "x" })
  assert.equal(readLine(dir), "")
  const text = (await boot(dir)).request().system[1].text
  assert.equal(text, readFileSync(join(PKG, "src", "contract.md"), "utf8").trim())
})

test("the system text is byte-identical between requests, and sent again after a compaction", async () => {
  const f = await boot(project(KNOWLEDGE))
  const first = f.request([{ role: "user", content: "hello" }]).system[1].text
  const second = f.request([{ role: "user", content: "hello" }, { role: "assistant", content: "hi" }]).system[1].text
  // a compaction replaces the history by a summary; the next primary request goes through the hook again
  const afterCompaction = f.request([{ role: "user", content: "[summary of the conversation so far]" }]).system[1].text
  assert.equal(second, first)
  assert.equal(afterCompaction, first)
  assert.ok(Buffer.from(afterCompaction).equals(Buffer.from(first)))
})

test("a mandatory file that appears mid-session shows up in the next request's line only", async () => {
  const dir = project({ "knowledge/_basic.md": "# index\n" })
  const f = await boot(dir)
  const before = f.request().system[1].text
  writeFileSync(join(dir, "knowledge", "status.md"), "# Status\n")
  const later = f.request().system[1].text
  assert.notEqual(later, before)
  assert.ok(later.startsWith(before.split("\n\nBefore doing anything else")[0]))
  assert.match(later, /knowledge\/_basic\.md, knowledge\/status\.md\./)
})

test("the contract stays within the 9,000-character AGENTS.md budget it replaces (it rides every request)", () => {
  const size = readFileSync(join(PKG, "src", "contract.md"), "utf8").length
  assert.ok(size <= 9000, `contract.md is ${size} characters`)
})

test("skills: reflect, curate, knowledge-org only, with absolute paths and no frontmatter in the content", async () => {
  const skills = bundledSkills()
  assert.deepEqual(skills.map((s) => s.id).sort(), ["curate", "knowledge-org", "reflect"])
  for (const s of skills) {
    assert.equal(s.name, s.id)
    assert.ok(s.description && s.description.length > 20, `${s.id} description`)
    assert.ok(isAbsolute(s.path) && s.path.endsWith(join(s.id, "SKILL.md")))
    assert.ok(!s.content.startsWith("---"), `${s.id} content starts with frontmatter`)
    assert.ok(s.content.startsWith("# "), `${s.id} content starts with its heading`)
  }
  const f = await boot(project(KNOWLEDGE))
  f.applySkills()
  assert.deepEqual([...f.skills.keys()].sort(), ["curate", "knowledge-org", "reflect"])
})

test("registering the skills twice, or over a stale copy, neither throws nor duplicates", async () => {
  const f = await boot(project(KNOWLEDGE))
  f.skills.set("reflect", { id: "reflect", name: "reflect", description: "stale", path: "/old/SKILL.md", content: "old" })
  f.applySkills()
  f.applySkills()
  assert.equal(f.skills.size, 3)
  assert.notEqual(f.skills.get("reflect").content, "old")
  assert.equal(f.skills.get("reflect").description.startsWith("Collect everything"), true)
})

test("the package ships exactly the three skills (no secret-capture, handoff or thorough)", () => {
  assert.deepEqual(readdirSync(join(PKG, "skills")).sort(), ["curate", "knowledge-org", "reflect"])
})

test("shipped text refers to no file the consumer does not have", () => {
  const files = [join(PKG, "src", "contract.md"), ...bundledSkills().map((s) => s.path)]
  const text = files.map((f) => readFileSync(f, "utf8")).join("\n")
  // the only AGENTS.md mention is the contract saying none is involved
  assert.deepEqual(text.match(/AGENTS\.md/g), ["AGENTS.md"])
  // the only KNOWLEDGE_ORG.md mentions say there is no such file
  for (const line of text.split("\n").filter((l) => l.includes("KNOWLEDGE_ORG.md"))) {
    assert.match(line, /no `KNOWLEDGE_ORG\.md` file|Do \*\*not\*\* go looking for a `KNOWLEDGE_ORG\.md`/)
  }
  assert.doesNotMatch(text, /\.opencode\/|`task` tool|bash tool|knowledge\/phases\.md/)
})

// --- the status-budget note on a write/edit result ---

const over = "# Status\n\n## Recent changes\n\n- " + "x".repeat(400) + "\n"
const within = "# Status\n\n## Recent changes\n\n- short entry, link\n"
const result = () => ({ content: [{ type: "text", text: "Wrote file successfully: knowledge/status.md" }] })
const done = (dir, tool, path, res = result()) => ({ tool, status: "completed", input: { path }, result: res, dir })

test("write of an over-budget knowledge/status.md: the note is appended to the result content, once", async () => {
  const dir = project({ ...KNOWLEDGE, "knowledge/status.md": over })
  const f = await boot(dir)
  const ev = await f.afterTool(done(dir, "write", join(dir, "knowledge/status.md")))
  assert.equal(ev.result.content.length, 2)
  assert.match(ev.result.content[1].text, /^\[status-budget\] knowledge\/status\.md: 1 'recent changes' entry is over the 300-character budget/)
})

test("edit with a project-relative path works; so does a string result", async () => {
  const dir = project({ ...KNOWLEDGE, "knowledge/status.md": over })
  const f = await boot(dir)
  assert.equal((await f.afterTool(done(dir, "edit", "knowledge/status.md"))).result.content.length, 2)
  const ev = await f.afterTool(done(dir, "edit", "./knowledge/../knowledge/status.md", { content: "Edit applied" }))
  assert.match(ev.result.content, /^Edit applied\n\n\[status-budget\]/)
})

test("a within-budget status.md leaves the result untouched", async () => {
  const dir = project({ ...KNOWLEDGE, "knowledge/status.md": within })
  const ev = await (await boot(dir)).afterTool(done(dir, "write", join(dir, "knowledge/status.md")))
  assert.deepEqual(ev.result, result())
})

test("only this project's knowledge/status.md counts: other paths, other tools and failed calls are left alone", async () => {
  const dir = project({ ...KNOWLEDGE, "knowledge/status.md": over, "notknowledge/status.md": over, "knowledge/.local/status.md": over, "other/knowledge/status.md": over })
  const f = await boot(dir)
  for (const path of ["notknowledge/status.md", "knowledge/.local/status.md", "other/knowledge/status.md", "knowledge/status.md.bak", "/etc/knowledge/status.md"]) {
    assert.deepEqual((await f.afterTool(done(dir, "write", path))).result, result(), path)
  }
  assert.deepEqual((await f.afterTool(done(dir, "read", "knowledge/status.md"))).result, result())
  assert.deepEqual((await f.afterTool(done(dir, "shell", "knowledge/status.md"))).result, result())
  const failed = { tool: "write", status: "error", input: { path: "knowledge/status.md" }, error: { message: "nope" } }
  await f.afterTool(failed)
  assert.equal(failed.result, undefined)
  const noPath = await f.afterTool({ tool: "write", status: "completed", input: { filePath: join(dir, "knowledge/status.md") }, result: result() })
  assert.deepEqual(noPath.result, result()) // 2.x names the argument `path`
})

test("a missing or unreadable status.md never throws out of the hook", async () => {
  const dir = project(KNOWLEDGE)
  const f = await boot(dir)
  rmSync(join(dir, "knowledge", "status.md"))
  const ev = await f.afterTool(done(dir, "edit", "knowledge/status.md"))
  assert.deepEqual(ev.result, result())
})
