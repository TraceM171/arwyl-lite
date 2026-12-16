// What the status bar reads from a session's own stored messages (`ctx.data.session.message.list`). Everything here
// is a pure function of those messages, written against the shapes 2.x really stores:
//   - a message is `{id, type, time: {created}, ...}`; `type` is user | assistant | synthetic | skill | shell |
//     compaction | idle | ...; a user message has `text`, a skill message has `name`;
//   - an assistant message holds its tool calls inline in `content[]` as
//     `{type: "tool", name, state: {status, input, content, metadata}}` — the field is `name`, not `tool`;
//   - the file tools are `read` / `write` / `edit`, their file argument is `input.path` (project-relative or
//     absolute), `skill` takes `{id}`; an `edit` result carries `metadata.files[] = {file, patch, additions, deletions}`;
//     a `write` result's text starts "Created file successfully" for a new file.
// Nothing here asks the model or the server for anything; it only reads.
import { resolve, sep } from "node:path"

/** A message's time as epoch milliseconds, whether the host hands over a number, a Date or an Effect DateTime. */
export function toMillis(value) {
  if (typeof value === "number") return value
  if (value instanceof Date) return value.getTime()
  if (typeof value === "string") return Number.isNaN(Date.parse(value)) ? undefined : Date.parse(value)
  if (value && typeof value === "object" && typeof value.epochMillis === "number") return value.epochMillis
  return undefined
}

/** `dir/child` is inside `dir` — with a separator boundary, so `knowledge-old/x` is not inside `knowledge`. */
export function isInside(dir, path) {
  return path.startsWith(dir.endsWith(sep) ? dir : dir + sep)
}

// The `reflect` / `curate` skills, however they were invoked: a typed `/reflect`, the `skill` tool (`{id}`), or a
// stored skill message (`{type: "skill", name}`). A plugin-namespaced id (`arwyl-lite:reflect`) counts too.
const bare = (id) => (typeof id === "string" ? id.split(":").pop() : undefined)
const slash = (text, name) => typeof text === "string" && new RegExp(`^/(?:[^:\\s]+:)?${name}\\b`).test(text.trim())
export function invokesSkill(message, name) {
  if (message.type === "user") return slash(message.text, name)
  if (message.type === "skill") return bare(message.name) === name
  if (message.type !== "assistant") return false
  return (message.content ?? []).some(
    (p) => p?.type === "tool" && p.name === "skill" && p.state?.status !== "error" && bare(p.state?.input?.id ?? p.state?.input?.name) === name,
  )
}

const lineCount = (text) => (text === "" ? 0 : text.split("\n").length - (text.endsWith("\n") ? 1 : 0))
const resultText = (state) =>
  Array.isArray(state?.content) ? state.content.map((c) => (typeof c?.text === "string" ? c.text : "")).join("\n") : ""

/**
 * The file touches one completed tool call made. `ins`/`del` are only set when the call itself says so: an `edit`
 * records its own per-file counts, a `write` of a new file is all insertions, an overwrite has no known baseline
 * (the count is left out rather than guessed).
 */
function touchesOf(part, directory) {
  const state = part.state
  const input = state?.input
  if (part.type !== "tool" || state?.status !== "completed") return []
  if (part.name === "read") {
    return typeof input?.path === "string" ? [{ tool: "read", path: resolve(directory, input.path) }] : []
  }
  if (part.name === "write" && typeof input?.path === "string") {
    const created = /^Created file/.test(resultText(state))
    const known = created && typeof input.content === "string"
    return [{ tool: "write", path: resolve(directory, input.path), ...(known ? { ins: lineCount(input.content), del: 0 } : {}) }]
  }
  if (part.name === "edit") {
    const files = Array.isArray(state.metadata?.files) ? state.metadata.files.filter((f) => typeof f?.file === "string") : []
    if (files.length > 0) {
      return files.map((f) => ({
        tool: "edit",
        path: resolve(directory, f.file),
        ...(typeof f.additions === "number" && typeof f.deletions === "number" ? { ins: f.additions, del: f.deletions } : {}),
        ...(typeof f.patch === "string" ? { patch: f.patch } : {}),
      }))
    }
    return typeof input?.path === "string" ? [{ tool: "edit", path: resolve(directory, input.path) }] : []
  }
  return []
}

/**
 * One pass over a session. `idx` of each touch is its message's position, which is what the reflect boundary and the
 * curate windows are measured in (a port of statusline.py's `reflect_boundary` / `curate_windows`): a skill run
 * opens a window that only the next real *user* message closes, so the skill's own edits are not counted as dirt. A
 * synthetic message (a subagent report, a background notice) must not close it.
 * @param {readonly any[]} messages
 * @param {string} directory the folder relative paths are resolved against
 */
export function scanSession(messages, directory) {
  let reflected = false
  let reflectBoundary = -1
  let awaitingReflect = false
  const curateWindows = []
  let awaitingCurate = false
  let curateStart = -1
  messages.forEach((m, idx) => {
    const isUser = m.type === "user"
    const reflectCmd = isUser && slash(m.text, "reflect")
    const curateCmd = isUser && slash(m.text, "curate")
    if (awaitingReflect && isUser && !reflectCmd) {
      reflectBoundary = idx
      awaitingReflect = false
    }
    if (awaitingCurate && isUser && !curateCmd) {
      curateWindows.push([curateStart, idx])
      awaitingCurate = false
    }
    if (invokesSkill(m, "reflect")) {
      reflected = true
      awaitingReflect = true
    }
    if (invokesSkill(m, "curate")) {
      curateStart = idx
      awaitingCurate = true
    }
  })
  if (awaitingReflect) reflectBoundary = messages.length
  if (awaitingCurate) curateWindows.push([curateStart, messages.length])

  const touches = []
  let toolCalls = 0
  messages.forEach((m, idx) => {
    if (m.type !== "assistant") return
    for (const part of m.content ?? []) {
      const found = touchesOf(part, directory)
      if (found.length > 0) toolCalls++
      for (const t of found) touches.push({ ...t, idx })
    }
  })
  return { touches, toolCalls, reflected, reflectBoundary, curateWindows }
}

/**
 * The status bar's view of a scan: every file this session edited (all folders), plus — only when `knowledgeDir` is
 * given — the knowledge reads and edits and which of those edits are still dirty (made after the last reflect, outside
 * a curate window).
 * @param {ReturnType<typeof scanSession>} scan
 * @param {string} [knowledgeDir] absolute path, or undefined where the folder has no `knowledge/`
 */
export function summarize(scan, knowledgeDir) {
  /** @type {Map<string, {path: string, ins: number, del: number, exact: boolean, patches: string[], last: number}>} */
  const edited = new Map()
  const readFiles = new Set()
  const knowledgeEdited = new Set()
  const dirty = new Set()
  const nonKnowledgeEdits = new Set()
  scan.touches.forEach((t, order) => {
    const inKnowledge = knowledgeDir !== undefined && isInside(knowledgeDir, t.path)
    if (t.tool === "read") {
      if (inKnowledge) readFiles.add(t.path)
      return
    }
    const entry = edited.get(t.path) ?? { path: t.path, ins: 0, del: 0, exact: true, patches: [], last: -1 }
    if (typeof t.ins === "number") {
      entry.ins += t.ins
      entry.del += t.del
    } else entry.exact = false
    if (t.patch) entry.patches.push(t.patch)
    entry.last = order // the position among all touches, so two edits in one message still order by recency
    edited.set(t.path, entry)
    if (inKnowledge) {
      knowledgeEdited.add(t.path)
      const inCurate = scan.curateWindows.some(([s, e]) => s <= t.idx && t.idx <= e)
      if (t.idx > scan.reflectBoundary && !inCurate) dirty.add(t.path)
    } else nonKnowledgeEdits.add(t.path)
  })
  const files = [...edited.values()].sort((a, b) => b.last - a.last) // most recently edited first
  const ins = files.reduce((n, f) => n + f.ins, 0)
  const del = files.reduce((n, f) => n + f.del, 0)
  return {
    files,
    ins,
    del,
    /** Some edited file has no exact line count (an overwrite, an edit with no recorded counts). */
    approximate: files.some((f) => !f.exact),
    readFiles,
    knowledgeEdited,
    dirty,
    nonKnowledgeEdits,
    toolCalls: scan.toolCalls,
    reflected: scan.reflected,
  }
}

// --- the reflect? / curate? nudges (thresholds are statusline.py's) ---------------------------------------------
export const EDIT_BUDGET_TRIGGER = 8
export const TOOL_CALL_ACTIVITY_TRIGGER = 45
export const ACTIVITY_MINUTES_TRIGGER = 30
export const DUP_RISK_TRIGGER = 2

/** The reason string for a `reflect?` nudge ("edits", "activity", "dirtiness", joined by "+"), or undefined. */
export function reflectTrigger(summary, durationMin) {
  const noKnowledgeEdits = summary.knowledgeEdited.size === 0
  const editsTrigger = summary.nonKnowledgeEdits.size >= EDIT_BUDGET_TRIGGER && noKnowledgeEdits
  const activityTrigger = summary.toolCalls >= TOOL_CALL_ACTIVITY_TRIGGER && durationMin >= ACTIVITY_MINUTES_TRIGGER && noKnowledgeEdits
  const noCapture = !summary.reflected && (editsTrigger || activityTrigger)
  const dupRisk = summary.dirty.size > DUP_RISK_TRIGGER
  if (!noCapture && !dupRisk) return undefined
  return [
    editsTrigger && !summary.reflected ? "edits" : undefined,
    activityTrigger && !summary.reflected ? "activity" : undefined,
    dupRisk ? "dirtiness" : undefined,
  ]
    .filter(Boolean)
    .join("+")
}
