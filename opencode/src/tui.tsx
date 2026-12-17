/** @jsxImportSource @opentui/solid */
// arwyl-lite's TUI half: one status block at the bottom of the right panel (`sidebar.footer`), shown in every folder.
//
// It draws the 1.x bar's rows (statusline.tui.tsx, in git history on main) but its `session +A-D` one, top to bottom:
//   every folder:        one row per git repo under the folder (branch, ahead/behind, changes; click for the changed
//                        files and diffs)
//   only with knowledge/: a blank row, the knowledge repo when it is a repo of its own, the read/edited counts
//                        `4 (100%) · 3 (75%)`, and the reflect? / curate? nudges
// No model, context or cost: opencode's own footer shows the context figure and its message labels show the model.
//
// Unlike the server half (src/index.js), which is inert without a `knowledge/` folder, this half is not gated at
// setup: only its knowledge rows are, per refresh. It only reads — it cannot change a request or call a model.
// The host provides solid-js, @opentui/solid and @opencode/plugin to a path-loaded plugin; nothing is installed.
import type { Plugin } from "@opencode/plugin/tui"
import { ErrorBoundary } from "solid-js"
import { Bar } from "./statusbar/bar.tsx"

export default {
  id: "arwyl-lite-tui",
  setup(ctx: Plugin.Context) {
    if (typeof ctx.ui?.slot !== "function") return
    // One claim, in one place only. `sidebar.footer` is the host's pinned block under the scrolling panels (it does not
    // scroll with them), and the host's own footer claims it by append: a directory:branch line, and a getting-started
    // box until a provider is connected. `prepend` puts the bar just above those, so the directory line stays the last
    // line of the panel. Change this one word to `append` to put the bar below the directory line instead.
    ctx.ui.slot({
      prepend: "sidebar.footer",
      render: (input) => (
        <ErrorBoundary fallback={(error: unknown) => <text>{`arwyl-lite status bar failed: ${String(error)}`}</text>}>
          <Bar ctx={ctx} sessionID={input.sessionID} />
        </ErrorBoundary>
      ),
    })
  },
}
