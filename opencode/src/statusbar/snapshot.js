// One refresh of the status bar's data: everything that needs the disk or git, and the session scan. The caller passes
// the session's messages in (so this stays a plain async function, testable with fixtures and a scratch repo) and
// renders the result.
import { join, relative } from "node:path"
import { findGitRepos, gitStatus, isListableRepo } from "./git.js"
import { countFiles, curateDrift, isDirectory } from "./knowledge.js"
import { reflectTrigger, scanSession, summarize } from "./session.js"

const REPO_LIST_TTL_MS = 20_000
const FILE_COUNT_TTL_MS = 15_000

/** Memoises `compute()` per key for `ttl` ms. Repo discovery and the file count walk the disk; a 3-second refresh must not. */
function memo(cache, key, ttl, now, compute) {
  const hit = cache.get(key)
  if (hit && now - hit.at < ttl) return hit.value
  const value = compute()
  cache.set(key, { at: now, value })
  return value
}
const repoLists = new Map()
const fileCounts = new Map()

/** Forget what was cached (tests; also what a "refresh now" would do). */
export function clearCaches() {
  repoLists.clear()
  fileCounts.clear()
}

/**
 * @typedef {{path: string, status: import("./git.js").GitStatus}} RepoState
 * @typedef {{dir: string, total: number, repo?: RepoState, readFiles: string[], editedFiles: string[], dirty: ReadonlySet<string>, reflect?: string, curate: boolean}} KnowledgeState
 * @typedef {{directory: string, repos: Array<RepoState & {label: string}>, edited: {files: ReturnType<typeof summarize>["files"], ins: number, del: number, approximate: boolean}, knowledge?: KnowledgeState}} Snapshot
 */

/**
 * @param {object} input
 * @param {string} input.directory the folder opencode was opened in
 * @param {readonly any[]} input.messages the viewed session's stored messages
 * @param {number} [input.sessionCreated] epoch ms the session was created (for the "activity" nudge)
 * @param {number} [input.now]
 * @returns {Promise<Snapshot>}
 */
export async function computeSnapshot({ directory, messages, sessionCreated, now = Date.now() }) {
  // `knowledge/` is decided on every refresh, so a folder that gains one shows its knowledge part at the next tick.
  const knowledgeDir = join(directory, "knowledge")
  const hasKnowledge = isDirectory(knowledgeDir)

  const repoPaths = memo(repoLists, directory, REPO_LIST_TTL_MS, now, () => findGitRepos(directory))
  // A `knowledge/` that is a repo of its own gets its own line. The scan lists it only when the folder is not itself a
  // repo (it stops at a root that is), so it is checked directly too: a project repo with a separate knowledge repo
  // nested in it would otherwise hide that repo's changes. (The Python statusline has the gap; this does not copy it.)
  const knowledgeRepoPath = hasKnowledge && (repoPaths.includes(knowledgeDir) || isListableRepo(knowledgeDir)) ? knowledgeDir : undefined
  const otherPaths = repoPaths.filter((path) => path !== knowledgeRepoPath)
  const [statuses, knowledgeStatus] = await Promise.all([
    Promise.all(otherPaths.map((path) => gitStatus(path))),
    knowledgeRepoPath ? gitStatus(knowledgeRepoPath) : undefined,
  ])
  const repos = otherPaths.map((path, i) => ({ path, status: statuses[i], label: path === directory ? "" : relative(directory, path) + "/ " }))
  const knowledgeRepo = knowledgeRepoPath ? { path: knowledgeRepoPath, status: knowledgeStatus } : undefined

  const summary = summarize(scanSession(messages, directory), hasKnowledge ? knowledgeDir : undefined)
  const edited = { files: summary.files, ins: summary.ins, del: summary.del, approximate: summary.approximate }
  if (!hasKnowledge) return { directory, repos, edited }

  const total = memo(fileCounts, knowledgeDir, FILE_COUNT_TTL_MS, now, () => countFiles(knowledgeDir))
  const durationMin = sessionCreated === undefined ? 0 : (now - sessionCreated) / 60_000
  const drift = await curateDrift(knowledgeDir, total)
  return {
    directory,
    repos,
    edited,
    knowledge: {
      dir: knowledgeDir,
      total,
      repo: knowledgeRepo,
      readFiles: [...summary.readFiles].sort(),
      editedFiles: [...summary.knowledgeEdited].sort(),
      dirty: summary.dirty,
      reflect: reflectTrigger(summary, durationMin),
      curate: Boolean(drift?.trigger),
    },
  }
}
