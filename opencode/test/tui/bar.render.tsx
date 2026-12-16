/** @jsxImportSource @opentui/solid */
// Headless render of the status bar against a fake host context: no opencode TUI, no model, no network.
// It is not part of `npm test` (that stays plain Node). Run it with Bun from a directory whose node_modules has
// `solid-js` and `@opentui/solid` + `@opentui/core`, and a bunfig.toml with `preload = ["@opentui/solid/preload"]`:
//   BUN_BE_BUN=1 opencode run --no-install test/tui/bar.render.tsx
// (the opencode binary doubles as Bun). A passing run prints the two frames it checked.
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { testRender } from "@opentui/solid"
import { Bar } from "../../src/statusbar/bar.tsx"
import plugin from "../../src/tui.tsx"

process.env.GIT_CONFIG_GLOBAL = "/dev/null"
process.env.GIT_CONFIG_SYSTEM = "/dev/null"
const root = mkdtempSync(join(tmpdir(), "arwyl-bar-render-"))
const sh = (cwd: string, ...args: string[]) =>
  execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", ...args], { cwd, stdio: "ignore" })
const project = (name: string, files: Record<string, string>, repo = true) => {
  const dir = join(root, name)
  for (const [rel, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true })
    writeFileSync(join(dir, rel), text)
  }
  if (repo) {
    sh(dir, "init", "-q", "-b", "main")
    sh(dir, "add", "-A")
    sh(dir, "commit", "-q", "-m", "init")
    writeFileSync(join(dir, "src/a.js"), "one\ntwo\n") // an uncommitted change
  }
  return dir
}

const tool = (name: string, input: any, text: string, metadata: any = {}) => ({
  type: "tool", id: "c", name, executed: true, state: { status: "completed", input, content: [{ type: "text", text }], metadata }, time: { created: 1 },
})
const edit = (path: string, additions: number, deletions: number) =>
  tool("edit", { path }, "Edit applied", { files: [{ file: path, patch: "@@ -1 +1 @@\n-a\n+b", additions, deletions }] })
const step = (...content: any[]) => ({
  id: "a", type: "assistant", time: { created: 1 }, model: { id: "deepseek-flash", providerID: "litellm" }, content,
  tokens: { input: 20_000, output: 2_000, reasoning: 500, cache: { read: 0, write: 0 } },
})

function fakeCtx(directory: string, messages: any[], claims?: any[]) {
  const color = (hex: string) => hex
  return {
    location: { directory },
    renderer: { terminalWidth: 120, terminalHeight: 40 },
    theme: {
      text: { base: color("#ffffff"), muted: color("#888888"), feedback: { success: { base: color("#00ff00") }, warning: { base: color("#ffaa00") }, error: { base: color("#ff0000") }, info: { base: color("#00aaff") } } },
    },
    data: {
      location: { default: () => ({ directory }) }, // no model list: the bar does not read one
      session: { get: () => ({ time: { created: Date.now() - 60_000 } }), message: { sync: async () => {}, list: () => messages } },
    },
    ui: { slot: (claim: any) => void claims?.push(claim), dialog: { show() {}, set() {}, clear() {} } },
  } as any
}

async function frameOf(ctx: any, width = 42, height = 16) {
  const { renderer, renderOnce, captureCharFrame } = await testRender(() => <Bar ctx={ctx} sessionID="s1" />, { width, height })
  await new Promise((resolve) => setTimeout(resolve, 1500)) // the first refresh runs git and reads the disk
  await renderOnce()
  const frame = captureCharFrame()
  renderer.destroy()
  return frame
}

const rowsOf = (frame: string) => frame.split("\n").map((r) => r.trimEnd())
const WORDS = /context|model|edited|deepseek|strong tier|knowledge read|more\b/ // what the 1.x bar never drew

// 1. A folder with no knowledge/: `session +A-D` and the repo — and nothing else: no knowledge rows, no blank row.
const plain = project("plain", { "src/a.js": "one\n", "README.md": "x\n" })
const plainFrame = await frameOf(fakeCtx(plain, [{ id: "u", type: "user", time: { created: 1 }, text: "go" }, step(edit("src/a.js", 3, 1), tool("write", { path: "README.md", content: "a\nb\n" }, "Created file successfully: README.md"))]))
console.log("--- folder without knowledge/ ---\n" + plainFrame)
const plainRows = rowsOf(plainFrame)
assert.equal(plainRows[0], "session +5-1")
assert.equal(plainRows[1], "● main ↑0↓0 +1-0")
assert.equal(plainRows.slice(2).join("").trim(), "", "nothing after the repo row: no blank row, no knowledge rows")
assert.doesNotMatch(plainFrame, WORDS)
assert.doesNotMatch(plainFrame, /reflect\?|curate\?/)

// 2. A folder with knowledge/: session, repo, one blank row, then counts and the reflect? nudge (three dirty edits).
const withKnowledge = project("with-knowledge", { "src/a.js": "one\n", "knowledge/_basic.md": "# i\n", "knowledge/status.md": "# s\n" })
const messages = [
  { id: "u", type: "user", time: { created: 1 }, text: "go" },
  step(tool("read", { path: "knowledge/_basic.md" }, "Read file"), edit("knowledge/status.md", 1, 0), edit("knowledge/a.md", 1, 0), edit("knowledge/b.md", 1, 0)),
]
const knowledgeFrame = await frameOf(fakeCtx(withKnowledge, messages))
console.log("--- folder with knowledge/ ---\n" + knowledgeFrame)
const kRows = rowsOf(knowledgeFrame)
assert.equal(kRows[0], "session +3-0")
assert.equal(kRows[1], "● main ↑0↓0 +1-0")
assert.equal(kRows[2], "", "the blank row, drawn because knowledge rows follow")
assert.equal(kRows[3], "1 (50%) · 3 (100%)")
assert.equal(kRows[4], "● reflect? (dirtiness)")
assert.equal(kRows[5], "")
assert.doesNotMatch(knowledgeFrame, WORDS)

// 3. The worst realistic counts row (a 100-file tree, every file read and edited) in a 38-cell panel: not clipped.
const bigFiles = Object.fromEntries(Array.from({ length: 100 }, (_, i) => [`knowledge/f${i}.md`, "x\n"]))
const big = project("big-tree", { "src/a.js": "one\n", ...bigFiles })
const bigMessages = [
  { id: "u", type: "user", time: { created: 1 }, text: "go" },
  step(...Array.from({ length: 100 }, (_, i) => tool("read", { path: `knowledge/f${i}.md` }, "Read file")), ...Array.from({ length: 100 }, (_, i) => edit(`knowledge/f${i}.md`, 1, 0))),
]
const bigFrame = await frameOf(fakeCtx(big, bigMessages), 38, 12)
console.log("--- worst counts row, 38 cells wide ---\n" + bigFrame)
const bigRows = rowsOf(bigFrame)
assert.equal(bigRows[0], "session +100-0")
assert.ok(bigRows.includes("100 (100%) · 100 (100%)"))
assert.ok(bigRows.includes("● reflect? (dirtiness)") && bigRows.includes("● curate? (dirtiness)"))
assert.ok(bigRows.every((r) => [...r].length <= 38))
assert.doesNotMatch(bigFrame, /…|\.\.\./)

// 4. The project is a repo and knowledge/ is a separate repo nested in it: the knowledge repo gets its own row (no label),
// after the blank row and before the counts, as in 1.x.
const nested = join(root, "nested-repos")
for (const [rel, text] of Object.entries({ "src/a.js": "one\n", "knowledge/_basic.md": "# i\n", "knowledge/a.md": "a\n" })) {
  mkdirSync(dirname(join(nested, rel)), { recursive: true })
  writeFileSync(join(nested, rel), text)
}
for (const dir of [join(nested, "knowledge"), nested]) {
  sh(dir, "init", "-q", "-b", "main")
  sh(dir, "add", "-A")
  sh(dir, "commit", "-q", "-m", "init")
}
writeFileSync(join(nested, "knowledge/a.md"), "a\nb\nc\n")
const nestedFrame = await frameOf(fakeCtx(nested, [{ id: "u", type: "user", time: { created: 1 }, text: "hi" }]))
console.log("--- project repo with a nested knowledge repo ---\n" + nestedFrame)
const nRows = rowsOf(nestedFrame)
assert.deepEqual(nRows.slice(0, 5), ["session +0-0", "● main ↑0↓0", "", "● main ↑0↓0 +2-0", "0 (0%) · 0 (0%)"])

// 5. A session with no edits yet: `session +0-0`, as Claude Code's line prints it.
const emptyFrame = await frameOf(fakeCtx(plain, [{ id: "u", type: "user", time: { created: 1 }, text: "hi" }]))
assert.equal(rowsOf(emptyFrame)[0], "session +0-0")

// 6. The slot: one claim, on `sidebar.footer` only, and it renders from that slot's input ({sessionID}) alone. The host
// mounts that slot as a pinned block under the scrolling panels, with its own directory line after the bar's claim
// (read from the opencode 2.5 binary, not run here); this lays the claim out the same way: a growing content area
// above, the footer pinned below it, bar first and the host's own line last.
const claims: any[] = []
plugin.setup(fakeCtx(plain, [{ id: "u", type: "user", time: { created: 1 }, text: "go" }, step(edit("src/a.js", 3, 1))], claims))
assert.equal(claims.length, 1, "exactly one slot claim")
assert.equal(claims[0].prepend, "sidebar.footer")
for (const other of ["append", "before", "after", "replace"]) assert.equal(claims[0][other], undefined)
assert.equal(typeof claims[0].render, "function")
const hostLike = await testRender(
  () => (
    <box flexDirection="column" width={40} height={22}>
      <box flexGrow={1} flexDirection="column">
        <text>{"MCP / todo / limit panels (scroll)"}</text>
      </box>
      <box flexShrink={0} flexDirection="column" paddingTop={1}>
        {claims[0].render({ sessionID: "s1" })}
        <text>{"~/proj:main"}</text>
      </box>
    </box>
  ),
  { width: 40, height: 22 },
)
await new Promise((resolve) => setTimeout(resolve, 1500))
await hostLike.renderOnce()
const hostFrame = hostLike.captureCharFrame()
hostLike.renderer.destroy()
console.log("--- the claim in a host-like panel (content above, footer pinned below) ---\n" + hostFrame)
const rows = rowsOf(hostFrame)
const at = (re: RegExp) => rows.findIndex((r) => re.test(r))
assert.ok(at(/MCP \/ todo/) >= 0 && at(/MCP \/ todo/) < at(/^session \+3-1$/), "the bar sits below the scrolling panels")
assert.ok(at(/^session \+3-1$/) < at(/^● main/), "session row first, then the repo")
assert.ok(at(/^● main/) < at(/~\/proj:main/), "the host's own directory line stays last")
assert.equal(rows.at(-1) ?? "", "", "the last frame row is blank padding below the host's line")

rmSync(root, { recursive: true, force: true })
console.log("render checks passed")
process.exit(0)
