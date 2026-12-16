/** @jsxImportSource @opentui/solid */
// The status bar's components. Everything is read-only: it reads the session's stored messages, the disk and git, and
// draws. It never prompts, never posts a synthetic message, never calls a model — so it cannot change a request.
// The rows are the 1.x bar's (see format.js); context stays in opencode's own footer, the model in its message labels.
import type { Plugin } from "@opencode/plugin/tui"
import { relative } from "node:path"
import { createEffect, createSignal, For, on, onCleanup, onMount, Show, type JSX } from "solid-js"
import { gitParts, knowledgeCountParts, nudgeParts, sessionParts } from "./format.js"
import { gitDiffPatches, gitFileStats, truncateDiffLines } from "./git.js"
import { toMillis } from "./session.js"
import { computeSnapshot } from "./snapshot.js"

const REFRESH_MS = 3000

type Context = Plugin.Context
type Snapshot = Awaited<ReturnType<typeof computeSnapshot>>
type Edited = Snapshot["edited"]["files"][number]
type Knowledge = NonNullable<Snapshot["knowledge"]>

/** The theme, read through on every access. A theme switch changes the values inside `ctx.theme` in place, so
 *  anything copied out of it once would keep the old colours. */
function palette(ctx: Context) {
  return {
    get text() { return ctx.theme.text.base },
    get muted() { return ctx.theme.text.muted },
    get success() { return ctx.theme.text.feedback.success.base },
    get warning() { return ctx.theme.text.feedback.warning.base },
    get error() { return ctx.theme.text.feedback.error.base },
    get info() { return ctx.theme.text.feedback.info.base },
  }
}
type Palette = ReturnType<typeof palette>

/** The last snapshot per folder and session, so the bar does not blank out when opencode remounts it on navigation. */
const lastSnapshot = new Map<string, Snapshot>()

function dotColor(c: Palette, status: { ok: boolean; ins?: number; del?: number; ahead?: number; behind?: number }) {
  if (!status.ok) return c.error
  if (status.ins || status.del) return c.warning
  if (status.ahead || status.behind) return c.info
  return c.success
}

function lineColor(c: Palette, line: string) {
  if (line.startsWith("@@")) return c.info
  if (line.startsWith("+") && !line.startsWith("+++")) return c.success
  if (line.startsWith("-") && !line.startsWith("---")) return c.error
  return c.muted
}

// Dialog frame: width is a fixed constant per size clamped to the terminal, and there is no max height, so the
// content bounds itself with a scrollbox.
export const dialogSizeFor = (cols: number): "medium" | "large" | "xlarge" => {
  const usable = cols - 2
  return usable >= 116 ? "xlarge" : usable >= 88 ? "large" : "medium"
}
export const dialogRows = (rows: number) => rows - Math.round(rows / 4) - 1

function DiffBody(props: { c: Palette; text: string }) {
  return (
    <box flexDirection="column" gap={0}>
      <For each={truncateDiffLines(props.text.split("\n"))}>
        {(line) => (
          <text>
            <span style={{ fg: lineColor(props.c, line) }}>{line.length ? line : " "}</span>
          </text>
        )}
      </For>
    </box>
  )
}

type Row = { path: string; label: string; patch?: string }

/** A list of changed files; click one to open its diff under it. */
function ChangedFiles(props: { c: Palette; rows: Row[]; empty: string; height: number }) {
  const [open, setOpen] = createSignal<ReadonlySet<string>>(new Set())
  const toggle = (path: string) =>
    setOpen((prev) => {
      const next = new Set(prev)
      if (next.has(path)) next.delete(path)
      else next.add(path)
      return next
    })
  return (
    <scrollbox scrollY height={props.height} contentOptions={{ flexDirection: "column" }}>
      <Show
        when={props.rows.length > 0}
        fallback={
          <text>
            <span style={{ fg: props.c.muted }}>{props.empty}</span>
          </text>
        }
      >
        <box flexDirection="column" gap={0}>
          <For each={props.rows}>
            {(row) => (
              <box flexDirection="column" gap={0}>
                <text onMouseUp={() => row.patch && toggle(row.path)}>
                  <span style={{ fg: props.c.text }}>
                    <b>{row.path}</b>
                  </span>
                  <span style={{ fg: props.c.muted }}>{`  ${row.label}`}</span>
                </text>
                <Show when={row.patch && open().has(row.path) ? row.patch : undefined}>{(patch: () => string) => <DiffBody c={props.c} text={patch()} />}</Show>
              </box>
            )}
          </For>
        </box>
      </Show>
    </scrollbox>
  )
}

function KnowledgeFiles(props: { c: Palette; dir: string; read: string[]; edited: string[]; dirty: ReadonlySet<string>; height: number }) {
  const rel = (p: string) => relative(props.dir, p)
  const list = (title: string, files: string[], flag?: ReadonlySet<string>) => (
    <box flexDirection="column" gap={0}>
      <text>
        <span style={{ fg: props.c.text }}>{title}</span>
      </text>
      <Show
        when={files.length > 0}
        fallback={
          <text>
            <span style={{ fg: props.c.muted }}>{"none"}</span>
          </text>
        }
      >
        <For each={files}>
          {(p) => (
            <text>
              <span style={{ fg: props.c.text }}>{rel(p)}</span>
              <span style={{ fg: props.c.warning }}>{flag?.has(p) ? "  dirty" : ""}</span>
            </text>
          )}
        </For>
      </Show>
    </box>
  )
  return (
    <scrollbox scrollY height={props.height} contentOptions={{ flexDirection: "column" }}>
      {list("Read", props.read)}
      <text>{" "}</text>
      {list("Edited", props.edited, props.dirty)}
    </scrollbox>
  )
}

export function Bar(props: { ctx: Context; sessionID: string }) {
  const ctx = props.ctx
  const c = palette(ctx)
  const directory = (ctx.location?.directory ?? ctx.data.location.default().directory) as string
  const key = () => `${directory}\0${props.sessionID}`
  const [snap, setSnap] = createSignal<Snapshot | undefined>(lastSnapshot.get(key()))
  let inFlight = false
  const refresh = async () => {
    if (inFlight) return
    inFlight = true
    try {
      const sid = props.sessionID
      const result = await computeSnapshot({
        directory,
        messages: ctx.data.session.message.list(sid) ?? [],
        sessionCreated: toMillis(ctx.data.session.get(sid)?.time?.created),
      })
      lastSnapshot.set(`${directory}\0${sid}`, result)
      setSnap(result)
    } catch {
      /* keep the last good snapshot on screen rather than blanking it */
    } finally {
      inFlight = false
    }
  }

  // Messages are fetched once per session, not on every tick; reads after that are from the store.
  createEffect(
    on(
      () => props.sessionID,
      (sid) => {
        setSnap(lastSnapshot.get(`${directory}\0${sid}`))
        void Promise.allSettled([ctx.data.session.message.sync(sid)]).then(refresh)
      },
    ),
  )
  onMount(() => {
    const timer = setInterval(() => void refresh(), REFRESH_MS)
    onCleanup(() => clearInterval(timer))
  })

  // --- dialogs ---
  const openSized = (render: () => JSX.Element) => {
    ctx.ui.dialog.show(render, () => {})
    ctx.ui.dialog.set({ size: dialogSizeFor(Number(ctx.renderer?.terminalWidth) || 120) })
  }
  const height = () => dialogRows(Number(ctx.renderer?.terminalHeight) || 40)

  // A repo's own dialog reads git when it is clicked: the click asks what is in there now, not three seconds ago.
  const openRepo = async (path: string) => {
    const files = await gitFileStats(path)
    const patches = await gitDiffPatches(path, files.map((f) => f.path))
    const rows = files.map((f) => ({ path: f.path, label: `+${f.a} -${f.d}`, patch: patches[f.path] }))
    openSized(() => <ChangedFiles c={c} rows={rows} empty="no changes" height={height()} />)
  }
  const openEdited = () => {
    const files = snap()?.edited.files ?? []
    const rows = files.map((f: Edited) => ({
      path: relative(directory, f.path) || f.path,
      label: f.exact ? `+${f.ins} -${f.del}` : "rewritten — no line count",
      patch: f.patches.length ? f.patches.join("\n") : undefined,
    }))
    openSized(() => <ChangedFiles c={c} rows={rows} empty="nothing edited yet" height={height()} />)
  }
  const openKnowledge = () => {
    const k = snap()?.knowledge
    if (!k) return
    openSized(() => <KnowledgeFiles c={c} dir={k.dir} read={k.readFiles} edited={k.editedFiles} dirty={k.dirty} height={height()} />)
  }

  // --- rows (snap() is read at each JSX position so Solid tracks it) ---
  const toneColor = (tone: string, status?: Parameters<typeof dotColor>[1]) =>
    tone === "label" ? c.muted : tone === "warning" ? c.warning : tone === "dot" && status ? dotColor(c, status) : c.text
  const spans = (parts: ReadonlyArray<readonly [string, string]>, status?: Parameters<typeof dotColor>[1]) => (
    <For each={parts}>{([text, tone]) => <span style={{ fg: toneColor(tone, status) }}>{text}</span>}</For>
  )
  const gitLine = (status: any, label: string, onClick: () => void) => (
    <text onMouseUp={onClick} wrapMode="none" truncate>
      {spans(gitParts(status, label), status)}
    </text>
  )

  // The 1.x bar, top to bottom: the session's line counts, one row per repo, then — only with a knowledge/ — a blank
  // row, the knowledge repo, the read/edited counts, and the reflect? / curate? nudges.
  return (
    <box flexDirection="column" gap={0}>
      <Show when={snap()}>
        {(s: () => Snapshot) => (
          <text onMouseUp={openEdited} wrapMode="none" truncate>
            {spans(sessionParts(s().edited.ins, s().edited.del, s().edited.approximate))}
          </text>
        )}
      </Show>

      <For each={snap()?.repos ?? []}>{(r) => gitLine(r.status, r.label, () => void openRepo(r.path))}</For>

      <Show when={snap()?.knowledge}>
        {(k: () => Knowledge) => (
          <>
            <text>{" "}</text>
            <Show when={k().repo}>{(repo: () => NonNullable<Knowledge["repo"]>) => gitLine(repo().status, "", () => void openRepo(repo().path))}</Show>
            <text onMouseUp={openKnowledge} wrapMode="none" truncate>
              {spans(knowledgeCountParts(k().readFiles.length, k().editedFiles.length, k().total))}
            </text>
            <Show when={k().reflect}>
              {(reason: () => string) => <text wrapMode="none" truncate>{spans(nudgeParts("reflect", reason()))}</text>}
            </Show>
            <Show when={k().curate}>
              <text wrapMode="none" truncate>{spans(nudgeParts("curate", "dirtiness"))}</text>
            </Show>
          </>
        )}
      </Show>
    </box>
  )
}
