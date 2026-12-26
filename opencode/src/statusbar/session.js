// What the status bar reads from a session's own stored messages (`ctx.data.session.message.list`). Everything here
// is a pure function of those messages, written against the shapes 2.x really stores:
//   - a message is `{id, type, time: {created}, ...}`; `type` is user | assistant | synthetic | skill | shell |
//     compaction | idle | ...; a user message has `text`, a skill message has `name`;
//   - an assistant message holds its tool calls inline in `content[]` as
//     `{type: "tool", name, state: {status, input, content, metadata}}` — the field is `name`, not `tool`;
//   - the file tools are `read` / `write` / `edit`, their file argument is `input.path` (project-relative or
//     absolute), `skill` takes `{id}`; an `edit` result names its files in `metadata.files[].file`.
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

/** The files one completed tool call touched. */
function touchesOf(part, directory) {
  const state = part.state
  const input = state?.input
  if (part.type !== "tool" || state?.status !== "completed") return []
  const touch = (tool, path) => ({ tool, path: resolve(directory, path) })
  if (part.name === "read" || part.name === "write") return typeof input?.path === "string" ? [touch(part.name, input.path)] : []
  if (part.name === "edit") {
    const files = Array.isArray(state.metadata?.files) ? state.metadata.files.filter((f) => typeof f?.file === "string") : []
    if (files.length > 0) return files.map((f) => touch("edit", f.file))
    return typeof input?.path === "string" ? [touch("edit", input.path)] : []
  }
  return []
}

/**
 * One pass over a session. `idx` of each touch is its message's position, which is what the reflect boundary and the
 * curate windows are measured in (a port of statusline.py's `reflect_boundary` / `curate_windows`): a skill run
 * opens a window that only the next real *user* message closes, so the skill's own edits are not counted as dirt. A
 * synthetic message (a subagent report, a background notice) must not close it.
 *
 * Everything counts from the last *completed* compaction: past it the agent knows only a summary, so what it read and
 * edited before is no longer its own. A curate still running at a compaction keeps its window: the first user message
 * after one is usually the agent's own resume note, stored like any other, and does not close it.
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
  let start = 0
  let since
  let resuming = false
  messages.forEach((m, idx) => {
    if (m.type === "compaction" && m.status === "completed") {
      start = idx + 1
      since = toMillis(m.time?.created)
      reflected = false
      awaitingReflect = false
      resuming = true
      return
    }
    const isUser = m.type === "user"
    const resumeNote = isUser && resuming
    if (isUser) resuming = false
    const reflectCmd = isUser && slash(m.text, "reflect")
    const curateCmd = isUser && slash(m.text, "curate")
    if (awaitingReflect && isUser && !reflectCmd) {
      reflectBoundary = idx
      awaitingReflect = false
    }
    if (awaitingCurate && isUser && !curateCmd && !resumeNote) {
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
    if (idx < start || m.type !== "assistant") return
    for (const part of m.content ?? []) {
      const found = touchesOf(part, directory)
      if (found.length > 0) toolCalls++
      for (const t of found) touches.push({ ...t, idx })
    }
  })
  return { touches, toolCalls, reflected, reflectBoundary, curateWindows, since }
}

/**
 * The status bar's view of a scan: with `knowledgeDir`, the knowledge reads and edits and which of those edits are
 * still dirty (made after the last reflect, outside a curate window); and the edits outside it, which `reflect?` counts.
 * @param {ReturnType<typeof scanSession>} scan
 * @param {string} [knowledgeDir] absolute path, or undefined where the folder has no `knowledge/`
 */
export function summarize(scan, knowledgeDir) {
  const readFiles = new Set()
  const knowledgeEdited = new Set()
  const dirty = new Set()
  const nonKnowledgeEdits = new Set()
  for (const t of scan.touches) {
    const inKnowledge = knowledgeDir !== undefined && isInside(knowledgeDir, t.path)
    if (t.tool === "read") {
      if (inKnowledge) readFiles.add(t.path)
    } else if (inKnowledge) {
      knowledgeEdited.add(t.path)
      const inCurate = scan.curateWindows.some(([s, e]) => s <= t.idx && t.idx <= e)
      if (t.idx > scan.reflectBoundary && !inCurate) dirty.add(t.path)
    } else nonKnowledgeEdits.add(t.path)
  }
  return { readFiles, knowledgeEdited, dirty, nonKnowledgeEdits, toolCalls: scan.toolCalls, reflected: scan.reflected }
}

// --- the reflect? / curate? nudges (thresholds are statusline.py's) ---------------------------------------------
export const EDIT_BUDGET_TRIGGER = 8
export const TOOL_CALL_ACTIVITY_TRIGGER = 45
export const ACTIVITY_MINUTES_TRIGGER = 30
export const DUP_RISK_TRIGGER = 8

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
