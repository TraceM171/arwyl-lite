// arwyl-lite for opencode 2.x (knowledge/opencode-port/decision-package-install.md).
//
// Active only where the folder opencode was opened in has a `knowledge/` directory — the owner's deliberate
// per-project opt-in. Anywhere else `setup` registers nothing, so the model gets exactly the request it would
// get with no plugin. Where it is active it writes nothing into the project, and does three things:
//   1. adds the knowledge-tree contract (contract.md) as a system part on every primary request, plus one line
//      naming the mandatory files that exist and are not empty — no AGENTS.md carries it;
//   2. registers the reflect / curate / knowledge-org skills from this package's own skills/ directory;
//   3. appends the status-budget note to a write/edit result for knowledge/status.md.
import { readFileSync, readdirSync, statSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { statusBudgetNote } from "./status-budget.js"

const SRC = dirname(fileURLToPath(import.meta.url))
const PKG = dirname(SRC)
const MANDATORY = ["knowledge/_basic.md", "knowledge/.local/_basic.md", "knowledge/status.md"]
const FILE_TOOLS = new Set(["write", "edit"])

const stat = (path) => {
  try {
    return statSync(path)
  } catch {
    return undefined
  }
}
const isDirectory = (path) => stat(path)?.isDirectory() === true
const isNonEmptyFile = (path) => {
  const s = stat(path)
  return s !== undefined && s.isFile() && s.size > 0
}

// The line that names the files to read, built from what exists so a new project with no status.md is not told
// to read one. Empty when none exists.
export function readLine(directory) {
  const present = MANDATORY.filter((rel) => isNonEmptyFile(join(directory, rel)))
  if (present.length === 0) return ""
  return (
    "Before doing anything else in a session, read these files in full, in order: " +
    present.join(", ") +
    ". If their content is already in this conversation, do not read them again."
  )
}

// A SKILL.md is `---\nname: ...\ndescription: ...\n---\n<body>`.
function parseSkill(file) {
  const raw = readFileSync(file, "utf8")
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/)
  if (!m) return undefined
  const field = (key) => m[1].match(new RegExp(`^${key}:\\s*(.*)$`, "m"))?.[1]?.trim()
  const name = field("name")
  if (!name) return undefined
  return { id: name, name, description: field("description"), path: file, content: m[2].replace(/^\r?\n+/, "") }
}

export function bundledSkills(root = join(PKG, "skills")) {
  const out = []
  for (const dir of readdirSync(root)) {
    const file = join(root, dir, "SKILL.md")
    const skill = stat(file)?.isFile() ? parseSkill(file) : undefined
    if (skill) out.push(skill)
  }
  return out
}

// Add the skill, or replace one already registered under the same id (a stale copy must not shadow this one).
const upsert = (editor, skill) =>
  editor.get(skill.id) ? editor.update(skill.id, (existing) => Object.assign(existing, skill)) : editor.add(skill)

export default {
  id: "arwyl-lite",
  async setup(ctx) {
    // 2.x calls setup twice: first with a reduced context that has no `session.hook`, then the full one. Register
    // only in the full one, so nothing is registered twice (the same guard the harness's 2.x plugin uses).
    if (typeof ctx.session?.hook !== "function") return
    const directory = ctx.location?.directory
    if (!directory || !isDirectory(join(directory, "knowledge"))) return

    // Registrations made here belong to the plugin's scope and are disposed when it unloads.
    const contract = readFileSync(join(SRC, "contract.md"), "utf8").trim()
    await ctx.session.hook("context", (event) => {
      const line = readLine(directory)
      event.system.push({ type: "text", text: line ? `${contract}\n\n${line}` : contract })
    })

    const skills = bundledSkills()
    await ctx.skill.transform((editor) => {
      for (const skill of skills) upsert(editor, skill)
    })

    const statusFile = join(directory, "knowledge", "status.md")
    await ctx.tool.hook("execute.after", (event) => {
      try {
        if (event.status !== "completed" || !FILE_TOOLS.has(event.tool)) return
        const file = event.input?.path
        if (typeof file !== "string" || resolve(directory, file) !== statusFile) return
        const note = statusBudgetNote(readFileSync(statusFile, "utf8"))
        if (!note) return
        const content = event.result.content
        if (Array.isArray(content)) content.push({ type: "text", text: note })
        else if (typeof content === "string") event.result.content = `${content}\n\n${note}`
        else event.result.content = [{ type: "text", text: note }]
      } catch {
        // A knowledge-hygiene check must never interrupt real work.
      }
    })
  },
}
