import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { after, beforeEach, test } from "node:test"
import { countFiles, curateDrift } from "../src/statusbar/knowledge.js"
import { clearCaches, computeSnapshot } from "../src/statusbar/snapshot.js"

process.env.GIT_CONFIG_GLOBAL = "/dev/null"
process.env.GIT_CONFIG_SYSTEM = "/dev/null"

const root = mkdtempSync(join(tmpdir(), "arwyl-bar-snap-"))
after(() => rmSync(root, { recursive: true, force: true }))
beforeEach(clearCaches)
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
const sh = (cwd, ...args) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", ...args], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] })
const initRepo = (dir) => {
  sh(dir, "init", "-q", "-b", "main")
  sh(dir, "add", "-A")
  sh(dir, "commit", "-q", "-m", "init", "--allow-empty")
}

const part = (name, input, text = "ok", metadata = {}) => ({ type: "tool", id: "c", name, executed: true, state: { status: "completed", input, content: [{ type: "text", text }], metadata }, time: { created: 1 } })
const assistant = (...parts) => ({ id: "a", type: "assistant", time: { created: 1 }, content: parts, tokens: { input: 1, output: 1, reasoning: 0, cache: { read: 0, write: 0 } } })
const edit = (path, additions, deletions) => part("edit", { path }, "Edit applied", { files: [{ file: path, patch: "@@", additions, deletions }] })

test("a folder with no knowledge/ and no repo: nothing to show", async () => {
  const dir = project({ "README.md": "x" })
  const snap = await computeSnapshot({ directory: dir, messages: [assistant(edit("README.md", 2, 1), part("read", { path: "knowledge/_basic.md" }))] })
  assert.deepEqual(snap.repos, [])
  assert.equal("knowledge" in snap, false)
  assert.deepEqual(Object.keys(snap).sort(), ["directory", "repos"])
})

test("a repo is listed in every folder, with its branch and changes", async () => {
  const dir = project({ "a.txt": "one\n" })
  initRepo(dir)
  writeFileSync(join(dir, "a.txt"), "one\ntwo\n")
  const snap = await computeSnapshot({ directory: dir, messages: [] })
  assert.equal(snap.repos.length, 1)
  assert.equal(snap.repos[0].label, "")
  assert.deepEqual(snap.repos[0].status, { ok: true, branch: "main", ins: 1, del: 0, ahead: 0, behind: 0 })
  assert.equal("knowledge" in snap, false)
})

test("a nested repo carries its relative path as the label", async () => {
  const dir = project({ "svc/a.txt": "x" })
  initRepo(join(dir, "svc"))
  const snap = await computeSnapshot({ directory: dir, messages: [] })
  assert.deepEqual(snap.repos.map((r) => r.label), ["svc/ "])
})

test("with knowledge/, the knowledge part appears: counts, files, nudges", async () => {
  const dir = project({ "knowledge/_basic.md": "# i", "knowledge/status.md": "# s", "src/a.js": "x" })
  const messages = [
    assistant(part("read", { path: "knowledge/_basic.md" }), edit("knowledge/status.md", 1, 0), edit("knowledge/a.md", 1, 0), edit("knowledge/b.md", 1, 0), edit("src/a.js", 3, 0)),
  ]
  const snap = await computeSnapshot({ directory: dir, messages, sessionCreated: Date.now() - 60_000, now: Date.now() })
  const k = snap.knowledge
  assert.equal(k.dir, join(dir, "knowledge"))
  assert.equal(k.total, 2)
  assert.deepEqual(k.readFiles, [join(dir, "knowledge/_basic.md")])
  assert.equal(k.editedFiles.length, 3)
  assert.equal(k.dirty.size, 3)
  assert.equal(k.reflect, undefined) // 3 dirty files: under the reflect? trigger
  assert.equal(k.curate, false) // 2 files, no marker: under the 15-file trigger
})

test("the activity nudge's half hour is counted from the last compaction", async () => {
  const dir = project({ "knowledge/_basic.md": "# i", "src/a.js": "x" })
  const now = Date.now()
  const at = (min) => computeSnapshot({
    directory: dir, sessionCreated: now - 120 * 60_000, now,
    messages: [
      { id: "c1", type: "compaction", status: "completed", time: { created: now - min * 60_000 } },
      assistant(...Array.from({ length: 45 }, () => part("read", { path: "src/a.js" }))),
    ],
  })
  assert.equal((await at(5)).knowledge.reflect, undefined)
  assert.equal((await at(40)).knowledge.reflect, "activity")
})

test("knowledge/ appearing later shows at the next refresh; nothing about it was cached", async () => {
  const dir = project({ "a.txt": "x" })
  assert.equal("knowledge" in (await computeSnapshot({ directory: dir, messages: [] })), false)
  mkdirSync(join(dir, "knowledge"))
  writeFileSync(join(dir, "knowledge", "_basic.md"), "# i")
  assert.equal((await computeSnapshot({ directory: dir, messages: [] })).knowledge.total, 1)
})

test("a knowledge/ that is its own repo is lifted out of the repo list", async () => {
  const dir = project({ "knowledge/_basic.md": "# i", "src/a.txt": "x" })
  initRepo(join(dir, "knowledge"))
  initRepo(join(dir, "src"))
  const snap = await computeSnapshot({ directory: dir, messages: [] })
  assert.deepEqual(snap.repos.map((r) => r.label), ["src/ "])
  assert.equal(snap.knowledge.repo.path, join(dir, "knowledge"))
  assert.equal(snap.knowledge.repo.status.ok, true)
})

test("a project that is a repo with a separate knowledge/ repo nested in it shows both", async () => {
  const dir = project({ "src/a.txt": "one\n", "knowledge/_basic.md": "# i\n", "knowledge/a.md": "a\n", "knowledge/b.md": "b\n", "knowledge/c.md": "c\n" })
  initRepo(join(dir, "knowledge")) // the nested repo first, so the outer one sees a nested repo and not its files
  initRepo(dir)
  for (const f of ["a.md", "b.md", "c.md"]) writeFileSync(join(dir, "knowledge", f), "changed\nlines\n")
  writeFileSync(join(dir, "src/a.txt"), "one\ntwo\n")
  const snap = await computeSnapshot({ directory: dir, messages: [] })
  assert.deepEqual(snap.repos.map((r) => [r.path, r.label]), [[dir, ""]]) // the project repo, without the knowledge one
  assert.equal(snap.repos[0].status.ins, 1)
  assert.equal(snap.knowledge.repo.path, join(dir, "knowledge"))
  assert.equal(snap.knowledge.repo.status.ok, true)
  assert.equal(snap.knowledge.repo.status.ins, 6) // 3 files, 2 lines each
  assert.equal(snap.knowledge.repo.status.del, 3)
})

test("a knowledge/ that is only a folder of the project repo gets no repo line of its own", async () => {
  const dir = project({ "src/a.txt": "one\n", "knowledge/_basic.md": "# i\n" })
  initRepo(dir)
  const snap = await computeSnapshot({ directory: dir, messages: [] })
  assert.equal(snap.repos.length, 1)
  assert.equal(snap.knowledge.repo, undefined)
})

test("a nested knowledge/ repo marked .statusline-ignore stays out, as any ignored repo does", async () => {
  const dir = project({ "src/a.txt": "one\n", "knowledge/_basic.md": "# i\n", "knowledge/.statusline-ignore": "" })
  initRepo(join(dir, "knowledge"))
  initRepo(dir)
  const snap = await computeSnapshot({ directory: dir, messages: [] })
  assert.equal(snap.repos.length, 1)
  assert.equal(snap.knowledge.repo, undefined)
})

test("curate drift: no marker and a big tree triggers; a committed marker counts from its own commit", async () => {
  const dir = project(Object.fromEntries(Array.from({ length: 15 }, (_, i) => [`knowledge/f${i}.md`, "x"])))
  const k = join(dir, "knowledge")
  assert.equal(countFiles(k), 15)
  assert.deepEqual(await curateDrift(k, 15), { changed: 15, trigger: true })
  const stamp = "2026-12-15T10:00:00Z"
  const threeDaysLater = Date.parse(stamp) + 3 * 24 * 60 * 60 * 1000
  writeFileSync(join(k, "_curated.md"), stamp + "\n")
  initRepo(dir)
  assert.deepEqual(await curateDrift(k, 16, threeDaysLater), { changed: 0, trigger: false })
  const commit = (from, to) => {
    for (let i = from; i < to; i++) writeFileSync(join(k, `new${i}.md`), "y")
    sh(dir, "add", "-A")
    sh(dir, "commit", "-q", "-m", "more files")
  }
  commit(0, 24)
  assert.deepEqual(await curateDrift(k, 40, threeDaysLater), { changed: 24, trigger: false })
  commit(24, 25)
  assert.deepEqual(await curateDrift(k, 41, threeDaysLater), { changed: 25, trigger: true })
  // never within 3 days of a curate, however much changed
  assert.deepEqual(await curateDrift(k, 41, threeDaysLater - 1), { changed: 25, trigger: false })
  assert.deepEqual(await curateDrift(k, 41, Date.parse(stamp)), { changed: 25, trigger: false })
  // a marker stamped in the future does not silence the nudge
  assert.deepEqual(await curateDrift(k, 41, Date.parse(stamp) - 1000), { changed: 25, trigger: true })
})

test("curate drift: a marker shaped like a timestamp but not a date counts as no marker", async () => {
  const dir = project({ "knowledge/_curated.md": "2026-99-99T99:99:99Z\n", "knowledge/a.md": "x" })
  assert.deepEqual(await curateDrift(join(dir, "knowledge"), 15), { changed: 15, trigger: true })
})

test("curate drift gives no signal outside a git repo when a marker exists", async () => {
  const dir = project({ "knowledge/_curated.md": "2026-12-15T10:00:00Z\n", "knowledge/a.md": "x" })
  assert.equal(await curateDrift(join(dir, "knowledge"), 2), undefined)
})
