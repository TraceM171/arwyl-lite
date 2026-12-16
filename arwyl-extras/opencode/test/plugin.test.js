// Plugin-level checks against a fake 2.x context: no opencode, no model, no network.
import assert from "node:assert/strict"
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs"
import { dirname, isAbsolute, join } from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"
import plugin, { bundledSkills } from "../src/index.js"

const PKG = dirname(dirname(fileURLToPath(import.meta.url)))

function fakeCtx({ full = true, directory = "/nonexistent/no-knowledge-here" } = {}) {
  const skills = new Map()
  const registrations = []
  const editor = {
    list: () => [...skills.values()],
    get: (id) => skills.get(id),
    add(skill) {
      if (skills.has(skill.id)) throw new Error(`duplicate skill ${skill.id}`)
      skills.set(skill.id, structuredClone(skill))
    },
    update: (id, fn) => fn(skills.get(id)),
    remove: (id) => skills.delete(id),
  }
  const ctx = {
    location: { directory },
    skill: { transform: async (cb) => (registrations.push(cb), { dispose() {} }) },
    tool: { hook: async () => assert.fail("extras registers no tool hook") },
    session: full ? { hook: async () => assert.fail("extras registers no session hook") } : {},
  }
  return { ctx, skills, registrations, apply: () => registrations.forEach((cb) => cb(editor)) }
}

test("plugin id", () => assert.equal(plugin.id, "arwyl-extras"))

test("registers secret-capture in any folder — there is no knowledge/ gate", async () => {
  const f = fakeCtx() // a directory with no knowledge/ at all
  await plugin.setup(f.ctx)
  assert.equal(f.registrations.length, 1)
  f.apply()
  assert.deepEqual([...f.skills.keys()], ["secret-capture"])
})

test("the reduced first setup context (no session.hook) registers nothing", async () => {
  const f = fakeCtx({ full: false })
  await plugin.setup(f.ctx)
  assert.equal(f.registrations.length, 0)
})

test("the skill has an absolute path, no frontmatter in its content, and a description", () => {
  const [skill, ...rest] = bundledSkills()
  assert.equal(rest.length, 0)
  assert.equal(skill.id, "secret-capture")
  assert.ok(isAbsolute(skill.path))
  assert.ok(!skill.content.startsWith("---"))
  assert.ok(skill.description.startsWith("Capture a brand-new secret"))
})

test("the scripts sit two levels above the skill's base directory, where the skill tells the model to look", () => {
  const [skill] = bundledSkills()
  const base = dirname(skill.path) // the "Base directory for this skill" the host shows the model
  for (const name of ["capture-secret.sh", "cleanup-secret.sh"]) {
    const script = join(base, "..", "..", "scripts", name)
    assert.ok(existsSync(script), script)
    assert.ok(statSync(script).size > 0)
  }
  assert.match(skill.content, /<skill-root>\/scripts\/capture-secret\.sh/)
})

test("registering twice, or over a stale copy, neither throws nor duplicates", async () => {
  const f = fakeCtx()
  await plugin.setup(f.ctx)
  f.skills.set("secret-capture", { id: "secret-capture", name: "secret-capture", description: "stale", path: "/old", content: "old" })
  f.apply()
  f.apply()
  assert.equal(f.skills.size, 1)
  assert.notEqual(f.skills.get("secret-capture").content, "old")
})

test("the package ships only secret-capture and its scripts — no handoff, no thorough", () => {
  assert.deepEqual(readdirSync(join(PKG, "skills")), ["secret-capture"])
  assert.deepEqual(readdirSync(join(PKG, "scripts")).sort(), ["capture-secret.sh", "cleanup-secret.sh"])
})

// opencode can run any model. Checked on the source, so the macOS dialog is covered on Linux too.
test("the capture dialogs name no particular model or vendor", () => {
  const script = readFileSync(join(PKG, "scripts", "capture-secret.sh"), "utf8")
  assert.doesNotMatch(script, /Claude/i)
  assert.match(script, /--title="The agent needs a secret"/)
  assert.match(script, /with title \\"The agent needs a secret\\"/)
  assert.match(script, /the agent never sees it/)
})

test("shipped skill text names no file the consumer does not have", () => {
  const text = readFileSync(bundledSkills()[0].path, "utf8")
  assert.doesNotMatch(text, /knowledge\/|phases\.md|AGENTS\.md|KNOWLEDGE_ORG\.md|\.opencode\/|bash (tool|call)/)
})
