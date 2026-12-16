// Git side of the status bar: which repos sit under the folder, and what state each is in. Ported from
// claude_code/statusline.py (find_git_repos, git_status, per-file stats and patches) and the 1.x TUI, with two
// differences that matter in a TUI: every git call is asynchronous (a synchronous call blocks the renderer on every
// refresh, across several repos), and git's stderr is captured, never inherited (an inherited stderr writes straight
// onto the terminal and corrupts the screen).
import { execFile } from "node:child_process"
import { existsSync, readdirSync, statSync } from "node:fs"
import { join } from "node:path"

export const IGNORE_FILE = ".statusline-ignore"
export const SKIP_DIR_NAMES = new Set(["node_modules", ".venv", "venv", "__pycache__", "dist", "build", ".cache"])
const GIT_TIMEOUT_MS = 2000

const isRepoRoot = (dir) => existsSync(join(dir, ".git"))
const isDirectory = (path) => {
  try {
    return statSync(path).isDirectory()
  } catch {
    return false
  }
}
const byName = (a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)

/**
 * Whether `dir` is a git repo of its own that the scan would list: it has its own `.git` and no `.statusline-ignore`.
 * `findGitRepos` stops at a root that is itself a repo, so a nested repo under it (a separate `knowledge/` repo) is
 * not in its result; this is the direct check for that one directory.
 * @param {string} dir
 */
export const isListableRepo = (dir) => isRepoRoot(dir) && !existsSync(join(dir, IGNORE_FILE))

/**
 * Every git repo at or under `root`, up to `maxDepth` levels down. A root that is itself a repo is the only result.
 * Below it: symlinks are not followed, names starting with "." and the skip-set names are skipped, and so is any
 * directory that holds a `.statusline-ignore` file, along with everything under it. (The root's own ignore file is
 * not looked at — the same as the Python.)
 * @param {string} root
 * @param {number} [maxDepth]
 * @returns {string[]}
 */
export function findGitRepos(root, maxDepth = 3) {
  if (!root || !isDirectory(root)) return []
  if (isRepoRoot(root)) return [root]
  const repos = []
  let frontier = [root]
  for (let depth = 0; depth < maxDepth; depth++) {
    const next = []
    for (const dir of frontier) {
      let entries
      try {
        entries = readdirSync(dir, { withFileTypes: true }).sort(byName)
      } catch {
        continue
      }
      for (const entry of entries) {
        // Dirent.isDirectory() is false for a symlink, so a link to a directory is not followed.
        if (!entry.isDirectory() || entry.name.startsWith(".") || SKIP_DIR_NAMES.has(entry.name)) continue
        const path = join(dir, entry.name)
        if (existsSync(join(path, IGNORE_FILE))) continue
        if (isRepoRoot(path)) repos.push(path)
        else next.push(path)
      }
    }
    frontier = next
    if (next.length === 0) break
  }
  return repos
}

/** Runs git in `repo`; the output, or undefined on any failure (non-zero exit, timeout, no git). Never rejects. */
function git(repo, args) {
  return new Promise((resolve) => {
    try {
      execFile(
        "git",
        ["-C", repo, ...args],
        {
          encoding: "utf8",
          timeout: GIT_TIMEOUT_MS,
          maxBuffer: 16 * 1024 * 1024,
          windowsHide: true,
          // A status bar polls: it must not take the index lock a foreground git command may be waiting for.
          env: { ...process.env, GIT_OPTIONAL_LOCKS: "0" },
        },
        (error, stdout) => resolve(error ? undefined : stdout),
      )
    } catch {
      resolve(undefined)
    }
  })
}
export { git as runGit }

async function branchName(repo) {
  const name = (await git(repo, ["rev-parse", "--abbrev-ref", "HEAD"]))?.trim()
  if (name) return name
  // An unborn branch (a fresh `git init`, no commits) fails rev-parse although HEAD resolves symbolically.
  // incident-2026-09-02-statusline-unborn-branch-knowledge-repo.md
  return (await git(repo, ["symbolic-ref", "--short", "HEAD"]))?.trim() || undefined
}

/**
 * @typedef {{ok: true, branch: string, ins: number, del: number, ahead: number, behind: number} | {ok: false, error: string}} GitStatus
 * @param {string} repo
 * @returns {Promise<GitStatus>}
 */
export async function gitStatus(repo) {
  const branch = await branchName(repo)
  if (!branch) return { ok: false, error: "not a git repository" }
  // Only a missing branch is a failure. No HEAD commit or no upstream just means 0/0 for those figures.
  const [short, counts] = await Promise.all([
    git(repo, ["diff", "--shortstat", "HEAD"]),
    git(repo, ["rev-list", "--left-right", "--count", "HEAD...@{u}"]),
  ])
  const [ahead, behind] = counts ? counts.trim().split(/\s+/).map((n) => Number(n) || 0) : [0, 0]
  return {
    ok: true,
    branch,
    ins: Number(short?.match(/(\d+) insertion/)?.[1] ?? 0),
    del: Number(short?.match(/(\d+) deletion/)?.[1] ?? 0),
    ahead: ahead ?? 0,
    behind: behind ?? 0,
  }
}

/** Per-file `+a -d` of the working tree against HEAD. A binary file ("-") is left out. */
export function parseNumstat(out) {
  const stats = []
  for (const line of (out ?? "").split("\n")) {
    const parts = line.split("\t")
    if (parts.length !== 3) continue
    const [a, d, path] = parts
    if (a === "-" || d === "-") continue
    stats.push({ path, a: Number(a), d: Number(d) })
  }
  return stats
}
export async function gitFileStats(repo) {
  return parseNumstat(await git(repo, ["diff", "--numstat", "HEAD"]))
}

/**
 * `git diff HEAD` output split per file at its `diff --git` header, keeping only the hunk lines (from the first `@@`).
 * @param {string | undefined} out
 * @returns {Record<string, string>}
 */
export function splitPatches(out) {
  const patches = {}
  let currentPath
  let currentLines = []
  let inHunk = false
  for (const line of (out ?? "").split("\n")) {
    const m = line.match(/^diff --git a\/(?:.*) b\/(.*)$/)
    if (m) {
      if (currentPath !== undefined) patches[currentPath] = currentLines.join("\n")
      currentPath = m[1]
      currentLines = []
      inHunk = false
      continue
    }
    if (line.startsWith("@@")) inHunk = true
    if (inHunk) currentLines.push(line)
  }
  if (currentPath !== undefined) patches[currentPath] = currentLines.join("\n")
  return patches
}
/** @param {string} repo @param {string[]} paths @returns {Promise<Record<string, string>>} */
export async function gitDiffPatches(repo, paths) {
  if (paths.length === 0) return {}
  return splitPatches(await git(repo, ["diff", "HEAD", "--", ...paths]))
}

export function truncateDiffLines(lines, max = 300) {
  if (lines.length <= max) return lines
  return [...lines.slice(0, max), `… truncated (${lines.length - max} more lines)`]
}
