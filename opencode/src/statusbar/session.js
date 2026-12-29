// What the status bar reads from a session's own stored messages (`ctx.data.session.message.list`). Everything here
// is a pure function of those messages, written against the shapes 2.x really stores:
//   - a message is `{id, type, time: {created}, ...}`; `type` is user | assistant | synthetic | skill | shell |
//     compaction | idle | ...;
//   - an assistant message holds its tool calls inline in `content[]` as
//     `{type: "tool", name, state: {status, input, content, metadata}}` — the field is `name`, not `tool`;
//   - the file tools are `read` / `write` / `edit`, their file argument is `input.path` (project-relative or
//     absolute); an `edit` result names its files in `metadata.files[].file`.
// Nothing here asks the model or the server for anything; it only reads.
import { resolve, sep } from "node:path"

/** `dir/child` is inside `dir` — with a separator boundary, so `knowledge-old/x` is not inside `knowledge`. */
export function isInside(dir, path) {
  return path.startsWith(dir.endsWith(sep) ? dir : dir + sep)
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
 * The knowledge files a session read and edited, as absolute paths. Both count from the last *completed* compaction:
 * past it the agent knows only a summary, so what it read and edited before is no longer its own.
 * @param {readonly any[]} messages
 * @param {string} directory the folder relative paths are resolved against
 * @param {string} knowledgeDir absolute path
 */
export function knowledgeActivity(messages, directory, knowledgeDir) {
  const start = messages.findLastIndex((m) => m.type === "compaction" && m.status === "completed") + 1
  const readFiles = new Set()
  const editedFiles = new Set()
  for (const m of messages.slice(start)) {
    if (m.type !== "assistant") continue
    for (const part of m.content ?? []) {
      for (const t of touchesOf(part, directory)) {
        if (isInside(knowledgeDir, t.path)) (t.tool === "read" ? readFiles : editedFiles).add(t.path)
      }
    }
  }
  return { readFiles, editedFiles }
}
