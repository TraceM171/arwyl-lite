// The knowledge half of the status bar's data: how big the tree is, and whether it has drifted since the last `curate`.
// Ported from the 1.x TUI (which ported claude_code/statusline.py's `curate_signal`), with git run asynchronously.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { runGit } from "./git.js"

export const CURATE_DRIFT_TRIGGER = 25
export const CURATE_MIN_AGE_MS = 3 * 24 * 60 * 60 * 1000
export const CURATE_NO_MARKER_FILE_TRIGGER = 15

export function isDirectory(path) {
  try {
    return statSync(path).isDirectory()
  } catch {
    return false
  }
}

/** Every file under `dir` except `.git`. */
export function countFiles(dir) {
  let total = 0
  let entries
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch {
    return 0
  }
  for (const entry of entries) {
    if (entry.name === ".git") continue
    total += entry.isDirectory() ? countFiles(join(dir, entry.name)) : 1
  }
  return total
}

/**
 * Knowledge files changed since the last `curate` pass, which stamps `knowledge/_curated.md` with a UTC timestamp.
 * Counted as `<commit that last touched the marker>..HEAD` when the marker is committed (exact: a `--since` timestamp
 * re-counts the curate pass's own tail commits at the same-second boundary), and from the timestamp only when it is
 * not. `undefined` means no signal (not a git repo, or a git failure). Nothing triggers within CURATE_MIN_AGE_MS of
 * the marker's timestamp; one stamped in the future sets no such floor.
 * @returns {Promise<{changed: number, trigger: boolean} | undefined>}
 */
export async function curateDrift(knowledgeDir, totalFiles, now = Date.now()) {
  const markerPath = join(knowledgeDir, "_curated.md")
  let since
  if (existsSync(markerPath)) {
    try {
      const content = readFileSync(markerPath, "utf8").trim()
      if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(content) && !Number.isNaN(Date.parse(content))) since = content
    } catch {
      /* treated as no marker */
    }
  }
  if (!since) return { changed: totalFiles, trigger: totalFiles >= CURATE_NO_MARKER_FILE_TRIGGER }
  const age = now - Date.parse(since)
  const fresh = age >= 0 && age < CURATE_MIN_AGE_MS

  const top = await runGit(knowledgeDir, ["rev-parse", "--show-toplevel"])
  if (top === undefined) return undefined
  const repoRoot = top.trim()
  if (!repoRoot) return { changed: totalFiles, trigger: !fresh && totalFiles >= CURATE_NO_MARKER_FILE_TRIGGER }

  // path.relative(x, x) is "" (Python's relpath gives "."), and git rejects an empty pathspec.
  const pathspec = relative(repoRoot, knowledgeDir) || "."
  const marker = await runGit(repoRoot, ["log", "-1", "--format=%H", "--", relative(repoRoot, markerPath)])
  if (marker === undefined) return undefined
  const markerCommit = marker.trim()
  const revision = markerCommit ? `${markerCommit}..HEAD` : `--since=${since}`
  const log = await runGit(repoRoot, ["log", revision, "--name-only", "--pretty=format:", "--", pathspec])
  if (log === undefined) return undefined
  const changed = new Set(log.split("\n").map((l) => l.trim()).filter(Boolean)).size
  return { changed, trigger: !fresh && changed >= CURATE_DRIFT_TRIGGER }
}
