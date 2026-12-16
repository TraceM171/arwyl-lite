// The text of every row the bar draws, as [text, tone] segments, kept apart from the Solid component so a plain node
// test can measure it. The rows and their colours are the 1.x bar's (`opencode/plugins/statusline.tui.tsx` on `main`):
//   tone "label"   muted        tone "value"  normal text        tone "warning"  the warning colour
//   tone "dot"     a git dot, coloured by the repo's state (the component picks it from the status)
// The right panel is about 40 cells wide and opencode clips a longer row with an ellipsis (drawn in white, so it
// vanishes on a light theme).

/** Cells a panel row may use. The panel is about 40 wide; two are left spare for its padding and a scrollbar. */
export const ROW_BUDGET = 38

/** @typedef {[text: string, tone: string]} Part one run of text and its tone */

/** A share of `total` as a whole percent, 0 when the tree is empty, never above 100. */
export const pct = (n, total) => (total ? Math.min(100, Math.round((n / total) * 100)) : 0)

/**
 * `session +A-D`: the lines the session's own edit calls added and removed. A trailing ` ~` says some total is a floor:
 * a file the session overwrote has no line count to add.
 * @param {number} ins
 * @param {number} del
 * @param {boolean} [approximate]
 * @returns {Part[]}
 */
export function sessionParts(ins, del, approximate = false) {
  return [
    ["session ", "label"],
    [`+${ins}-${del}${approximate ? " ~" : ""}`, "value"],
  ]
}

/**
 * `● label branch ↑a↓b +ins-del`: one repo. `label` is "" for the project root, `svc/ ` for a nested repo.
 * @param {{ok: boolean, branch?: string, ins?: number, del?: number, ahead?: number, behind?: number}} status
 * @param {string} [label]
 * @returns {Part[]}
 */
export function gitParts(status, label = "") {
  return [
    ["●", "dot"],
    [` ${label}`, "label"],
    [status.ok ? status.branch : "?", "value"],
    [" ↑", "label"],
    [status.ok ? String(status.ahead) : "?", "value"],
    ["↓", "label"],
    [status.ok ? String(status.behind) : "?", "value"],
    [status.ok && (status.ins || status.del) ? ` +${status.ins}-${status.del}` : "", "value"],
  ]
}

/**
 * `4 (100%) · 3 (75%)`: knowledge files read, then edited, each with its share of the tree. No words, as in 1.x.
 * @param {number} readCount
 * @param {number} editedCount
 * @param {number} total
 * @returns {Part[]}
 */
export function knowledgeCountParts(readCount, editedCount, total) {
  return [
    [String(readCount), "value"],
    [" (", "label"],
    [`${pct(readCount, total)}%`, "value"],
    [") · ", "label"],
    [String(editedCount), "value"],
    [" (", "label"],
    [`${pct(editedCount, total)}%`, "value"],
    [")", "label"],
  ]
}

/**
 * A nudge row, `● reflect? (dirtiness)`: the dot in the warning colour, the name in the normal one, the reason muted.
 * @param {string} name
 * @param {string} reason
 * @returns {Part[]}
 */
export function nudgeParts(name, reason) {
  return [
    ["●", "warning"],
    [` ${name}?`, "value"],
    [` (${reason})`, "label"],
  ]
}

/** A row's segments as the one string the terminal shows (what the tests measure). */
export const rowText = (parts) => parts.map(([text]) => text).join("")
