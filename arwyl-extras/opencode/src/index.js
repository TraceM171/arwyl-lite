// arwyl-extras for opencode 2.x (knowledge/opencode-port/decision-package-install.md, knowledge/decision-plugin-split.md).
//
// Registers the `secret-capture` skill from this package's own skills/ directory, and nothing else — no handoff,
// no thorough. It writes nothing into the project. Unlike arwyl-lite it has no `knowledge/` gate: extras has no
// knowledge-tree dependency, so the skill is offered in every project (owner call, 2026-12-15) and the "same
// request as no plugin" guarantee holds for arwyl-lite only. The loader code below is a copy of arwyl-lite's,
// not an import: each package must install on its own.
import { readFileSync, readdirSync, statSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const PKG = dirname(dirname(fileURLToPath(import.meta.url)))

const isFile = (path) => {
  try {
    return statSync(path).isFile()
  } catch {
    return false
  }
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
    const skill = isFile(file) ? parseSkill(file) : undefined
    if (skill) out.push(skill)
  }
  return out
}

// Add the skill, or replace one already registered under the same id (a stale copy must not shadow this one).
const upsert = (editor, skill) =>
  editor.get(skill.id) ? editor.update(skill.id, (existing) => Object.assign(existing, skill)) : editor.add(skill)

export default {
  id: "arwyl-extras",
  async setup(ctx) {
    // 2.x calls setup twice: first with a reduced context that has no `session.hook`, then the full one. Register
    // only in the full one, so the skill is not registered twice (the same guard arwyl-lite uses).
    if (typeof ctx.session?.hook !== "function") return
    const skills = bundledSkills()
    await ctx.skill.transform((editor) => {
      for (const skill of skills) upsert(editor, skill)
    })
  },
}
