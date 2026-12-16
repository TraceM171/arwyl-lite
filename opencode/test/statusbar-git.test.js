import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { after, test } from "node:test"
import { findGitRepos, gitDiffPatches, gitFileStats, gitStatus, parseNumstat, splitPatches, truncateDiffLines } from "../src/statusbar/git.js"

// The owner's global git config may sign commits with a hardware key; a test must never depend on it.
process.env.GIT_CONFIG_GLOBAL = "/dev/null"
process.env.GIT_CONFIG_SYSTEM = "/dev/null"

const root = mkdtempSync(join(tmpdir(), "arwyl-bar-git-"))
after(() => rmSync(root, { recursive: true, force: true }))
let n = 0
const dir = (...parts) => {
  const path = join(root, `t${n++}`, ...parts)
  mkdirSync(path, { recursive: true })
  return path
}
const sh = (cwd, ...args) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", ...args], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] })
const repo = (path, { commit = true } = {}) => {
  mkdirSync(path, { recursive: true })
  sh(path, "init", "-q", "-b", "main")
  if (commit) {
    writeFileSync(join(path, "a.txt"), "one\ntwo\nthree\n")
    sh(path, "add", "-A")
    sh(path, "commit", "-q", "-m", "init")
  }
  return path
}

test("a root that is itself a repo is the only result, even with repos below it", () => {
  const top = repo(dir("p"))
  repo(join(top, "inner"))
  assert.deepEqual(findGitRepos(top), [top])
})

test("repos are found up to three levels down, in name order; a fourth level is not", () => {
  const top = dir("p")
  const r1 = repo(join(top, "b"))
  const r2 = repo(join(top, "a", "x"))
  const r3 = repo(join(top, "c", "y", "z"))
  repo(join(top, "d", "e", "f", "g")) // four levels
  assert.deepEqual(findGitRepos(top), [r1, r2, r3])
})

test("a directory holding .statusline-ignore is skipped with everything under it", () => {
  const top = dir("p")
  const kept = repo(join(top, "kept"))
  mkdirSync(join(top, "rigs"), { recursive: true })
  writeFileSync(join(top, "rigs", ".statusline-ignore"), "")
  repo(join(top, "rigs", "throwaway"))
  mkdirSync(join(top, "mid", "rigs2"), { recursive: true })
  writeFileSync(join(top, "mid", "rigs2", ".statusline-ignore"), "")
  repo(join(top, "mid", "rigs2", "throwaway"))
  const nested = repo(join(top, "mid", "real"))
  assert.deepEqual(findGitRepos(top), [kept, nested])
})

test("dot directories, the skip-set names and symlinks to directories are not followed", () => {
  const top = dir("p")
  const real = repo(join(top, "real"))
  repo(join(top, ".hidden", "r"))
  repo(join(top, "node_modules", "r"))
  repo(join(top, "build", "r"))
  const outside = repo(dir("elsewhere", "o"))
  symlinkSync(outside, join(top, "link"), "dir")
  assert.deepEqual(findGitRepos(top), [real])
})

test("a folder that does not exist, or has no repos, gives none", () => {
  assert.deepEqual(findGitRepos(join(root, "nope")), [])
  assert.deepEqual(findGitRepos(dir("empty")), [])
  assert.deepEqual(findGitRepos(""), [])
})

test("a clean repo: branch, no changes, no upstream is 0/0", async () => {
  const r = repo(dir("p"))
  assert.deepEqual(await gitStatus(r), { ok: true, branch: "main", ins: 0, del: 0, ahead: 0, behind: 0 })
})

test("working-tree changes against HEAD count insertions and deletions", async () => {
  const r = repo(dir("p"))
  writeFileSync(join(r, "a.txt"), "one\nTWO\nthree\nfour\n") // -1 +2
  const s = await gitStatus(r)
  assert.equal(s.ins, 2)
  assert.equal(s.del, 1)
})

test("an unborn branch (no commits) still reports its name", async () => {
  const r = repo(dir("p"), { commit: false })
  assert.deepEqual(await gitStatus(r), { ok: true, branch: "main", ins: 0, del: 0, ahead: 0, behind: 0 })
})

test("ahead and behind are counted against the upstream", async () => {
  const bare = dir("bare")
  sh(bare, "init", "-q", "--bare", "-b", "main")
  const a = repo(dir("a"))
  sh(a, "remote", "add", "origin", bare)
  sh(a, "push", "-q", "-u", "origin", "main")
  // a second clone pushes one commit; a makes two local commits
  const b = dir("b", "clone")
  sh(root, "clone", "-q", bare, b)
  writeFileSync(join(b, "b.txt"), "b\n")
  sh(b, "add", "-A")
  sh(b, "commit", "-q", "-m", "b")
  sh(b, "push", "-q")
  for (const f of ["x", "y"]) {
    writeFileSync(join(a, `${f}.txt`), f)
    sh(a, "add", "-A")
    sh(a, "commit", "-q", "-m", f)
  }
  sh(a, "fetch", "-q")
  const s = await gitStatus(a)
  assert.equal(s.ahead, 2)
  assert.equal(s.behind, 1)
})

test("a folder that is not a repo is a failed status, not an exception", async () => {
  assert.deepEqual(await gitStatus(dir("plain")), { ok: false, error: "not a git repository" })
  assert.deepEqual(await gitStatus(join(root, "does-not-exist")), { ok: false, error: "not a git repository" })
})

test("per-file stats and patches of the working tree", async () => {
  const r = repo(dir("p"))
  writeFileSync(join(r, "a.txt"), "one\nTWO\nthree\nfour\n")
  writeFileSync(join(r, "bin.dat"), Buffer.from([0, 1, 2, 0, 255]))
  sh(r, "add", "-A") // diff HEAD sees staged and unstaged alike
  const stats = await gitFileStats(r)
  assert.deepEqual(stats.find((s) => s.path === "a.txt"), { path: "a.txt", a: 2, d: 1 })
  assert.ok(!stats.some((s) => s.path === "bin.dat"), "a binary file is left out of the stats")
  const patches = await gitDiffPatches(r, ["a.txt"])
  assert.match(patches["a.txt"], /^@@ /)
  assert.match(patches["a.txt"], /-two\n\+TWO\n/)
  assert.deepEqual(await gitDiffPatches(r, []), {})
})

test("parseNumstat and splitPatches on text", () => {
  assert.deepEqual(parseNumstat("3\t1\tsrc/a.js\n-\t-\timg.png\nbad line\n"), [{ path: "src/a.js", a: 3, d: 1 }])
  assert.deepEqual(parseNumstat(undefined), [])
  const patches = splitPatches("diff --git a/x b/x\nindex 1..2\n--- a/x\n+++ b/x\n@@ -1 +1 @@\n-a\n+b\ndiff --git a/y b/y\n@@ -0,0 +1 @@\n+c\n")
  assert.deepEqual(patches, { x: "@@ -1 +1 @@\n-a\n+b", y: "@@ -0,0 +1 @@\n+c\n" })
})

test("truncateDiffLines keeps 300 lines and says how many were cut", () => {
  const lines = Array.from({ length: 305 }, (_, i) => String(i))
  const out = truncateDiffLines(lines)
  assert.equal(out.length, 301)
  assert.equal(out[300], "… truncated (5 more lines)")
  assert.equal(truncateDiffLines(["a"]).length, 1)
})
