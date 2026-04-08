// @ts-nocheck
/** @jsxImportSource @opentui/solid */
import { useKeyboard } from "@opentui/solid"
import type { TuiPlugin } from "@opencode-ai/plugin/tui"
import { createMemo, createSignal } from "solid-js"

type Api = Parameters<TuiPlugin>[0]

export type SettingsState = {
  set: boolean
  animate: boolean
  speed: number
  vignette: number
  scanlines: boolean
  sidebar: boolean
  tips: boolean
}

export type ToggleField = "set" | "animate" | "scanlines" | "sidebar" | "tips"
export type NumberField = "speed" | "vignette"
export type Field = ToggleField | NumberField

type SettingRow = {
  key: Field
  title: string
  description: string
  category: string
  kind: "toggle" | "number"
  step?: number
  min?: number
  max?: number
  digits?: number
}

const rows: SettingRow[] = [
  {
    key: "set",
    title: "Apply Stacktrace theme",
    description: "Set Tetris-piece color palette on void black",
    category: "Visual",
    kind: "toggle",
  },
  {
    key: "animate",
    title: "Falling pieces",
    description: "Animated tetromino pieces on home screen",
    category: "Visual",
    kind: "toggle",
  },
  {
    key: "speed",
    title: "Drop speed",
    description: "Piece fall speed multiplier (1.0 = normal)",
    category: "Visual",
    kind: "number",
    step: 0.25,
    min: 0.25,
    max: 3.0,
    digits: 2,
  },
  {
    key: "vignette",
    title: "Vignette",
    description: "Edge darkening depth (0 = off)",
    category: "Visual",
    kind: "number",
    step: 0.05,
    min: 0,
    max: 1,
    digits: 2,
  },
  {
    key: "scanlines",
    title: "CRT scanlines",
    description: "Subtle animated scanline sweep (off by default)",
    category: "Visual",
    kind: "toggle",
  },
  {
    key: "sidebar",
    title: "Matrix sidebar",
    description: "Tetromino art and context monitor panel",
    category: "Layout",
    kind: "toggle",
  },
  {
    key: "tips",
    title: "Game tips",
    description: "Custom home screen guidance tips",
    category: "Home",
    kind: "toggle",
  },
]

export const settingByField = Object.fromEntries(rows.map((item) => [item.key, item])) as Record<Field, SettingRow>

export const createSettingKey = (id: string) => {
  return {
    set: `${id}.setting.set_theme`,
    animate: `${id}.setting.animate`,
    speed: `${id}.setting.speed`,
    vignette: `${id}.setting.vignette`,
    scanlines: `${id}.setting.scanlines`,
    sidebar: `${id}.setting.sidebar`,
    tips: `${id}.setting.tips`,
  } as const
}

const status = (value: boolean) => {
  return value ? "ON" : "OFF"
}

const metric = (value: SettingsState, key: NumberField) => {
  const row = settingByField[key]
  return value[key].toFixed(row?.digits ?? 2)
}

export const SettingsDialog = (props: {
  api: Api
  value: () => SettingsState
  flip: (key: ToggleField) => void
  tune: (key: NumberField, dir: -1 | 1) => void
}) => {
  const [cur, setCur] = createSignal<Field>(rows[0]?.key ?? "set")
  const theme = createMemo(() => props.api.theme.current)

  const current = createMemo(() => settingByField[cur()] ?? settingByField.set)
  const options = createMemo(() => {
    const value = props.value()
    return rows.map((item) => {
      const footer = item.kind === "toggle" ? status(value[item.key]) : metric(value, item.key)
      return {
        title: item.title,
        value: item.key,
        description: item.description,
        category: item.category,
        footer,
      }
    })
  })

  useKeyboard((evt) => {
    const item = current()
    if (!item) return

    if (evt.name === "space" && item.kind === "toggle") {
      evt.preventDefault()
      evt.stopPropagation()
      props.flip(item.key)
      return
    }

    if (evt.name !== "left" && evt.name !== "right") return
    evt.preventDefault()
    evt.stopPropagation()
    if (item.kind === "toggle") {
      props.flip(item.key)
      return
    }
    props.tune(item.key, evt.name === "left" ? -1 : 1)
  })

  return (
    <box flexDirection="column">
      <props.api.ui.DialogSelect
        title="Stacktrace settings"
        placeholder="Filter settings"
        options={options()}
        current={cur()}
        onMove={(item) => setCur(item.value)}
        onSelect={(item) => {
          setCur(item.value)
          const next = settingByField[item.value]
          if (next?.kind === "toggle") {
            props.flip(next.key)
          }
        }}
      />
      <box paddingRight={2} paddingLeft={4} flexDirection="row" gap={2} paddingTop={1} paddingBottom={1} flexShrink={0}>
        <text>
          <span style={{ fg: theme().text }}>
            <b>toggle</b>{" "}
          </span>
          <span style={{ fg: theme().textMuted }}>space enter left/right</span>
        </text>
        <text>
          <span style={{ fg: theme().text }}>
            <b>adjust</b>{" "}
          </span>
          <span style={{ fg: theme().textMuted }}>left/right</span>
        </text>
      </box>
    </box>
  )
}
