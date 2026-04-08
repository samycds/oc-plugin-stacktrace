// @ts-nocheck
/** @jsxImportSource @opentui/solid */
import type { TuiThemeCurrent } from "@opencode-ai/plugin/tui"
import { createMemo, For, Show } from "solid-js"

type Part = {
  text: string
  on: boolean
}

const split = (tip: string): Part[] => {
  const list: Part[] = []
  const exp = /\{highlight\}(.*?)\{\/highlight\}/g
  const hit = Array.from(tip.matchAll(exp))
  const out = hit.reduce(
    (state, item) => {
      const start = item.index ?? 0
      if (start > state.i) {
        state.list.push({
          text: tip.slice(state.i, start),
          on: false,
        })
      }
      state.list.push({
        text: item[1] ?? "",
        on: true,
      })
      state.i = start + item[0].length
      return state
    },
    {
      list,
      i: 0,
    },
  )

  if (out.i < tip.length) {
    out.list.push({
      text: tip.slice(out.i),
      on: false,
    })
  }

  return out.list
}

const msgs = [
  "Type {highlight}@{/highlight} then a filename to load it into your prompt context.",
  "Start with {highlight}!{/highlight} to run shell commands like {highlight}!git status{/highlight}.",
  "Press {highlight}Ctrl+P{/highlight} to open the command palette.",
  "Run {highlight}/review{/highlight} to audit recent changes before committing.",
  "Use {highlight}/models{/highlight} or {highlight}Ctrl+X M{/highlight} to switch AI models.",
  "Press {highlight}Ctrl+X N{/highlight} to start a fresh session.",
  "Use {highlight}/sessions{/highlight} or {highlight}Ctrl+X L{/highlight} to resume prior work.",
  "Run {highlight}/compact{/highlight} when context fills up -- clear lines to keep playing.",
  "Press {highlight}Shift+Enter{/highlight} for multi-line input. Stack your pieces carefully.",
  "Press {highlight}Escape{/highlight} to halt output mid-stream. Sometimes you need to pause.",
  "Run {highlight}/status{/highlight} or {highlight}Ctrl+X S{/highlight} to check system health.",
  "Configure settings in {highlight}.opencode/tui.json{/highlight} and {highlight}opencode.jsonc{/highlight}.",
  "Use {highlight}/connect{/highlight} to add providers. More engines, higher scores.",
  "Store reusable commands in {highlight}.opencode/command/{/highlight} for repeat plays.",
  "Create agent profiles in {highlight}.opencode/agent/{/highlight} for specialized strategies.",
  "Every clean commit is a line clear. Keep the stack low and the score high.",
  "Prepare for the future: run {highlight}/help{/highlight} to review all available moves.",
]

const Roll = (props: { theme: TuiThemeCurrent }) => {
  const list = createMemo(() => split(msgs[Math.floor(Math.random() * msgs.length)] ?? msgs[0]!))
  return (
    <box flexDirection="row" maxWidth="100%">
      <text flexShrink={0} style={{ fg: props.theme.warning }}>
        {"● TIP "}
      </text>
      <text flexShrink={1}>
        <For each={list()}>
          {(part) => <span style={{ fg: part.on ? props.theme.text : props.theme.textMuted }}>{part.text}</span>}
        </For>
      </text>
    </box>
  )
}

export const Tips = (props: { theme: TuiThemeCurrent; show: boolean }) => {
  return (
    <box height={4} minHeight={0} width="100%" maxWidth={75} alignItems="center" paddingTop={3} flexShrink={1}>
      <Show when={props.show}>
        <Roll theme={props.theme} />
      </Show>
    </box>
  )
}
