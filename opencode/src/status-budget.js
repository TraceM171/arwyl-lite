// The status-budget check, a pure function: given the text of knowledge/status.md, report the "recent changes"
// entries over the character budget. Same algorithm as claude_code/hooks/status-budget.py, reimplemented rather
// than shared (knowledge/decision-multi-tool-integration.md). Advisory only: it reports, never blocks, never edits.

const DEFAULT_BUDGET = 300
const MAX_REPORTED = 5
const HEADING_RE = /^(#{1,6})\s+(.*)$/
const RECENT_RE = /recent\s+changes/i
const BULLET_RE = /^[-*+]\s+/

export function budget(env = process.env) {
  const value = Number.parseInt(env.ARWYL_STATUS_ENTRY_BUDGET ?? "", 10)
  return Number.isFinite(value) && value > 0 ? value : DEFAULT_BUDGET
}

// Lines under the first "Recent changes" heading, up to the next heading at the same-or-shallower level.
// Split on \r\n too (Python's splitlines does): a CRLF file would otherwise never match the heading regex.
function recentChangesBlock(text) {
  const lines = text.split(/\r\n|\n|\r/)
  let start = null
  let level = 0
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(HEADING_RE)
    if (m && RECENT_RE.test(m[2])) {
      start = i + 1
      level = m[1].length
      break
    }
  }
  if (start === null) return []
  const out = []
  for (let i = start; i < lines.length; i++) {
    const m = lines[i].match(HEADING_RE)
    if (m && m[1].length <= level) break
    out.push(lines[i])
  }
  return out
}

// A new entry starts at any line beginning (column 0) with a list marker; what follows, blank lines included,
// belongs to it. A blank line must not end an entry: the paragraph-style entry (bullet, blank, indented narrative)
// is exactly the one this check exists to catch. The entry is flattened with newlines collapsed to single spaces.
function entries(block) {
  const found = []
  let current = null
  for (const line of block) {
    if (BULLET_RE.test(line)) {
      if (current) found.push(current)
      current = [line]
    } else if (current) {
      current.push(line)
    }
  }
  if (current) found.push(current)
  return found.map((parts) => parts.map((p) => p.trim()).filter(Boolean).join(" "))
}

// The note to append to a write/edit result, or undefined when nothing is over budget.
export function statusBudgetNote(text, limit = budget()) {
  const over = entries(recentChangesBlock(text)).filter((e) => e.length > limit)
  if (over.length === 0) return undefined
  over.sort((a, b) => b.length - a.length)
  const shown = over.slice(0, MAX_REPORTED)
  const bullets = shown.map((e) => `  - ${e.length} chars: ${e.slice(0, 70).trimEnd()}...`).join("\n")
  const more = over.length > shown.length ? `\n  (+${over.length - shown.length} more over budget)` : ""
  return (
    `[status-budget] knowledge/status.md: ${over.length} 'recent changes' ` +
    `entr${over.length === 1 ? "y is" : "ies are"} over the ${limit}-character budget ` +
    `(the knowledge-org skill, 'Recent-changes entries are pointers, not records').\n` +
    `${bullets}${more}\n` +
    `If one of these is an entry you just wrote: trim it to what changed + a link, and move ` +
    `the narrative to its real home (a dated audit/incident file, a decision-<topic>.md, or ` +
    `the per-X file). Pre-existing over-budget entries are not this write's problem — leave ` +
    `them for a reflect or curate pass.`
  )
}
