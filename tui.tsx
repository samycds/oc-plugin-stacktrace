// @ts-nocheck
/** @jsxImportSource @opentui/solid */
import { TargetChannel, VignetteEffect } from "@opentui/core"
import { useTerminalDimensions } from "@opentui/solid"
import type { TuiPlugin, TuiPluginModule, TuiSlotPlugin, TuiThemeCurrent } from "@opencode-ai/plugin/tui"
import { Show, createMemo, createSignal } from "solid-js"
import {
  SettingsDialog,
  createSettingKey,
  settingByField,
  type Field,
  type NumberField,
  type SettingsState,
  type ToggleField,
} from "./settings-dialog"
import { MatrixContext } from "./context"
import { createBootSequence } from "./boot-sequence"
import { createLineClearCommand } from "./lineclear-command"
import { Side } from "./side"
import { Tips } from "./tips"

const id = "stacktrace"

// ─── Logos ────────────────────────────────────────────────────────────────────

const home = [
  "█▀ ▀█▀ █▀█ █▀▀ █▄▀",
  "▄█  █  █▀█ █▄▄ █ █",
]

const home1 = [
  "█▀ ▀█▀ █▀█ █▀▀ █▄▀ ▀█▀ █▀█ █▀█ █▀▀ █▀▀",
  "▄█  █  █▀█ █▄▄ █ █  █  █▀▄ █▀█ █▄▄ ██▄",
  "",
  "---------  O P E N C O D E  ---------",
]

const home2 = [
  "",
  " ▄█▀▀  ▀█▀  ▄▀█▀▄  █▀▀▀  █ ▄▀  ▀█▀  █▀▀▄  ▄▀█▀▄  █▀▀▀  █▀▀▀",
  "  ▀█▄   █   █▀█▀█  █     █▀▄    █   █▀▀▄  █▀█▀█  █     █▀▀ ",
  " ▄▄█▀   █   █   █  █▄▄▄  █  █   █   █  █  █   █  █▄▄▄  █▄▄▄",
  "",
  "---------  O P E N C O D E  ---------",
  "",
]

const measure = (lines: string[]) => Math.max(...lines.map((l) => l.length))

const home1w = measure(home1)
const home2w = measure(home2)

// ─── Palette ─────────────────────────────────────────────────────────────────

const COLORS: [number, number, number][] = [
  [0.0,  0.83, 1.0],   // cyan   — I
  [1.0,  0.82, 0.0],   // yellow — O
  [0.69, 0.31, 1.0],   // purple — T
  [1.0,  0.47, 0.0],   // orange — L
  [0.13, 0.91, 0.41],  // green  — S
  [1.0,  0.16, 0.28],  // red    — Z
  [0.19, 0.50, 1.0],   // blue   — J
]

// ─── Shapes ──────────────────────────────────────────────────────────────────

const SHAPES: [number, number][][] = [
  [[0,0],[1,0],[2,0],[3,0]],        // I
  [[0,0],[1,0],[0,1],[1,1]],        // O
  [[0,0],[1,0],[2,0],[1,1]],        // T
  [[0,0],[1,0],[1,1],[2,1]],        // S
  [[0,1],[1,1],[1,0],[2,0]],        // Z
  [[0,0],[0,1],[1,1],[2,1]],        // L
  [[2,0],[0,1],[1,1],[2,1]],        // J
]
const SHAPE_WIDTHS = [4, 2, 3, 3, 3, 3, 3]

// ─── Depth tiers ─────────────────────────────────────────────────────────────

const DEPTH_TIERS = [
  { depth: 0.35, speedBase: 0.06, char: 0x2591 },  // far  — ░
  { depth: 0.58, speedBase: 0.12, char: 0x2592 },  // mid  — ▒
  { depth: 0.85, speedBase: 0.20, char: 0x2593 },  // near — ▓
]

// ─── Piece ───────────────────────────────────────────────────────────────────

type Piece = {
  x:      number
  y:      number
  drift:  number
  speed:  number
  depth:  number
  char:   number
  fadeIn: number
  color:  [number, number, number]
  shape:  [number, number][]
  rot:    number
}

const MAX_PIECES    = 12
const SPAWN_CHANCE  = 0.04
const FADE_IN_RATE  = 0.06
const FADE_OUT_ROWS = 6

function spawnPiece(w: number, speedMul: number): Piece {
  const shapeIndex = Math.floor(Math.random() * SHAPES.length)
  const maxX       = Math.max(1, w - SHAPE_WIDTHS[shapeIndex])
  const rawX       = (Math.random() + Math.random()) / 2
  const tier       = DEPTH_TIERS[Math.floor(Math.random() * DEPTH_TIERS.length)]
  return {
    x:      Math.floor(rawX * maxX),
    y:      -3,
    drift:  (Math.random() - 0.5) * 0.025,
    speed:  (tier.speedBase + (Math.random() - 0.5) * 0.025) * speedMul,
    depth:  tier.depth,
    char:   tier.char,
    fadeIn: 0,
    color:  COLORS[shapeIndex],
    shape:  SHAPES[shapeIndex],
    rot:    0,
  }
}

function renderPiece(p: Piece, fg: Float32Array, chars: Uint32Array, w: number, h: number): void {
  const ox = Math.floor(p.x)
  const oy = Math.floor(p.y)
  const ghostFade = oy < h - FADE_OUT_ROWS
    ? 1
    : Math.max(0, 1 - (oy - (h - FADE_OUT_ROWS)) / FADE_OUT_ROWS)
  const intensity = p.depth * p.fadeIn * ghostFade
  if (intensity < 0.01) return
  for (const [dx, dy] of p.shape) {
    const x = ox + dx
    const y = oy + dy
    if (x < 0 || x >= w || y < 0 || y >= h) continue
    const idx = y * w + x
    const ci  = idx * 4
    chars[idx] = p.char
    fg[ci]     = p.color[0] * intensity
    fg[ci + 1] = p.color[1] * intensity
    fg[ci + 2] = p.color[2] * intensity
    fg[ci + 3] = 1
  }
}

// ─── Config ──────────────────────────────────────────────────────────────────

type Api = Parameters<TuiPlugin>[0]

type Cfg = {
  enabled: boolean
  theme: string
} & SettingsState

const settingKey = createSettingKey(id)

const rec = (value: unknown) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return
  return Object.fromEntries(Object.entries(value))
}

const pick = (value: unknown, fallback: string) => {
  if (typeof value !== "string") return fallback
  if (!value.trim()) return fallback
  return value
}

const bool = (value: unknown, fallback: boolean) => {
  if (typeof value !== "boolean") return fallback
  return value
}

const num = (value: unknown, fallback: number) => {
  if (typeof value !== "number") return fallback
  return value
}

const clamp = (value: number, min: number, max: number) => {
  if (value < min) return min
  if (value > max) return max
  return value
}

const cfg = (opts: Record<string, unknown> | undefined): Cfg => {
  return {
    enabled: bool(opts?.enabled, true),
    theme: pick(opts?.theme, "stacktrace"),
    set: bool(opts?.set_theme, true),
    animate: bool(opts?.animate, true),
    speed: clamp(num(opts?.speed, 1.0), 0.25, 3.0),
    vignette: Math.max(0, num(opts?.vignette, 0)),
    scanlines: bool(opts?.scanlines, false),
    sidebar: bool(opts?.sidebar, true),
    tips: bool(opts?.tips, true),
  }
}

const withKV = (api: Api, value: Cfg): Cfg => {
  return {
    ...value,
    set: bool(api.kv.get(settingKey.set, value.set), value.set),
    animate: bool(api.kv.get(settingKey.animate, value.animate), value.animate),
    speed: clamp(num(api.kv.get(settingKey.speed, value.speed), value.speed), 0.25, 3.0),
    vignette: clamp(num(api.kv.get(settingKey.vignette, value.vignette), value.vignette), 0, 1),
    scanlines: bool(api.kv.get(settingKey.scanlines, value.scanlines), value.scanlines),
    sidebar: bool(api.kv.get(settingKey.sidebar, value.sidebar), value.sidebar),
    tips: bool(api.kv.get(settingKey.tips, value.tips), value.tips),
  }
}

// ─── Home component ──────────────────────────────────────────────────────────

const Home = (props: { theme: TuiThemeCurrent }) => {
  const dim = useTerminalDimensions()
  const [gap, setGap] = createSignal({ width: 0, height: 0 })

  const logo = createMemo(() => {
    const term = dim()
    const chrome = gap()
    const h = Math.max(0, term.height - chrome.height)
    const w = Math.max(0, term.width - chrome.width)
    if (h >= home2.length && w >= home2w) return home2
    if (h >= home1.length && w >= home1w) return home1
    return home
  })

  return (
    <box
      onSizeChange={function () {
        const term = dim()
        const own = { width: this.width, height: this.height }
        const next = {
          width: Math.max(0, term.width - own.width),
          height: Math.max(0, term.height - own.height),
        }
        const wide = own.width >= home1w
        setGap((prev) => {
          const width = wide ? (prev.width > 0 ? Math.min(prev.width, next.width) : next.width) : prev.width
          const height = prev.height > 0 ? Math.min(prev.height, next.height) : next.height
          if (prev.width === width && prev.height === height) return prev
          return { width, height }
        })
      }}
      flexDirection="column"
      alignItems="center"
    >
      {(() => {
        const lines = logo()
        return lines.map((line) => {
          const isSubtitle = line.includes("O P E N")
          const isEmpty = line.trim() === ""
          const fg = isSubtitle
            ? props.theme.textMuted
            : isEmpty
              ? props.theme.text
              : props.theme.primary
          return <text fg={fg}>{line}</text>
        })
      })()}
    </box>
  )
}

// ─── Prompt placeholders ─────────────────────────────────────────────────────

const tetrisPrompts = {
  normal: [
    "Audit the stack for gaps -- clear any misplaced blocks",
    "Refactor this module, line by line, until the matrix is clean",
    "Find the gap in this error trace and slot the fix in",
    "Optimize these queries -- aim for a Tetris-grade clear",
    "Review test coverage and fill every hole in the grid",
    "Plan this migration piece by piece, no hard drops",
    "Debug this crash -- there's a Z-piece where an I-piece should be",
    "T-spin this tricky logic into something elegant",
  ],
  shell: [
    "git log --oneline --graph --all",
    "npm run test -- --coverage",
    "grep -rn 'TODO\\|FIXME' src/",
    "docker compose up -d --build",
    "cargo clippy -- -W clippy::all",
    "python -m pytest -x --tb=short",
  ],
}

// ─── Slot registration ──────────────────────────────────────────────────────

const slot = (api: Api, value: () => Cfg): TuiSlotPlugin[] => {
  return [
    {
      slots: {
        home_logo(ctx) {
          return <Home theme={ctx.theme.current} />
        },
        home_prompt(ctx, slotValue) {
          type Prompt = (props: {
            workspaceID?: string
            hint?: JSX.Element
            placeholders?: { normal?: string[]; shell?: string[] }
          }) => JSX.Element
          if (!("Prompt" in api.ui)) return null
          const view = api.ui.Prompt
          if (typeof view !== "function") return null
          const Prompt = view as Prompt
          const theme = ctx.theme.current
          const Hint = (
            <box flexShrink={0} flexDirection="row" gap={1}>
              <text fg={theme.textMuted}>
                <span style={{ fg: theme.primary }}>{"█▀"}</span>{" "}
                <span style={{ fg: theme.accent }}>ST-OS</span>{" "}
                <span style={{ fg: theme.textMuted }}>{"// DROP PIECE"}</span>
              </text>
            </box>
          )
          return (
            <Prompt
              workspaceID={slotValue.workspace_id}
              hint={Hint}
              placeholders={{ normal: tetrisPrompts.normal, shell: tetrisPrompts.shell }}
            />
          )
        },
      },
    },
    {
      order: 50,
      slots: {
        sidebar_content(ctx) {
          return (
            <Show when={value().sidebar}>
              <Side theme={ctx.theme.current} />
            </Show>
          )
        },
      },
    },
    {
      order: 51,
      slots: {
        sidebar_content(ctx, input) {
          const sid = input?.session_id ?? ""
          return (
            <Show when={value().sidebar && sid}>
              <MatrixContext theme={ctx.theme.current} api={api} sessionId={sid} />
            </Show>
          )
        },
      },
    },
    {
      order: 100,
      slots: {
        home_bottom(ctx) {
          const hide = createMemo(() => api.kv.get("tips_hidden", false))
          const first = createMemo(() => api.state.session.count() === 0)
          const show = createMemo(() => !first() && !hide())
          return (
            <Show when={value().tips}>
              <Tips theme={ctx.theme.current} show={show()} />
            </Show>
          )
        },
      },
    },
  ]
}

// ─── Plugin ──────────────────────────────────────────────────────────────────

const tui: TuiPlugin = async (api, options) => {
  const bootCfg = cfg(rec(options))
  if (!bootCfg.enabled) return

  const [value, setValue] = createSignal(withKV(api, bootCfg))

  await api.theme.install("./stacktrace.json")
  if (value().set) {
    api.theme.set(value().theme)
  }

  // ── Tips management ──

  let tips = false
  const disableTips = async () => {
    if (tips) return
    const item = api.plugins.list().find((entry) => entry.id === "internal:home-tips")
    if (!item?.enabled || !item.active) return
    const ok = await api.plugins.deactivate("internal:home-tips")
    if (!ok) {
      api.ui.toast({ variant: "warning", message: "Custom tips enabled, but default tips could not be disabled." })
      return
    }
    tips = true
  }

  const restoreTips = async () => {
    if (!tips) return
    const ok = await api.plugins.activate("internal:home-tips")
    if (!ok) {
      api.ui.toast({ variant: "warning", message: "Failed to restore default home tips." })
      return
    }
    tips = false
  }

  // ── KV-backed settings ──

  const write = (key: Field, next: unknown) => {
    api.kv.set(settingKey[key], next)
  }

  const update = (key: Field, next: unknown) => {
    const prev = value()
    if (prev[key] === next) return
    const state = { ...prev, [key]: next }
    setValue(state)
    write(key, state[key])

    if (key === "set" && state.set) {
      api.theme.set(state.theme)
    }
    if (key === "animate" || key === "vignette" || key === "scanlines") {
      applyEffects()
    }
    if (key === "tips") {
      if (state.tips) void disableTips()
      else void restoreTips()
    }
  }

  const flip = (key: ToggleField) => update(key, !value()[key])

  const tune = (key: NumberField, dir: -1 | 1) => {
    const item = settingByField[key]
    if (!item || item.kind !== "number") return
    let next = value()[key] + (item.step ?? 1) * dir
    if (typeof item.min === "number") next = Math.max(item.min, next)
    if (typeof item.max === "number") next = Math.min(item.max, next)
    next = Number(next.toFixed(item.digits ?? 3))
    update(key, next)
  }

  const showSettings = () => {
    api.ui.dialog.replace(() => <SettingsDialog api={api} value={value} flip={flip} tune={tune} />)
  }

  // ── Line-clear flash state ──

  let lcFlashElapsed = -1
  const LC_FLASH_MS = 350
  const LC_FLASH_MATRIX = new Float32Array([
    1.0, 0.2, 0.2, 0.0,
    0.2, 1.0, 1.2, 0.0,
    0.6, 0.6, 1.4, 0.0,
    0,   0,   0,   1,
  ])

  const triggerLineClearFlash = () => { lcFlashElapsed = 0 }

  let prevMsgCount = -1
  const watchMessages = () => {
    try {
      const sid = api.state.session.current
      if (!sid) { prevMsgCount = -1; return }
      const msgs = api.state.session.messages(sid)
      const count = msgs.length
      if (prevMsgCount < 0) { prevMsgCount = count; return }
      if (count > prevMsgCount) {
        const last = msgs[count - 1]
        if (last?.role === "assistant") triggerLineClearFlash()
      }
      prevMsgCount = count
    } catch {}
  }

  // ── Vignette ──

  const vignette = new VignetteEffect()

  // ── Scanline state ──

  const SCAN_DIM = 0.7

  // ── Level scaling ──

  const getLevel = (): number => {
    const sid = api.state.session.current
    if (!sid) return 1
    const msgs = api.state.session.messages(sid)
    return Math.min(20, 1 + Math.floor(msgs.length / 4))
  }

  // ── Falling pieces post-process ──

  const lineClear = createLineClearCommand(api)
  const pieces: Piece[] = []

  let post: ((buf: any, dt: number) => void) | undefined
  let live = false

  const createEffects = () => {
    const state = value()
    const needsAnimate = state.animate
    const needsVignette = state.vignette > 0
    const needsScan = state.scanlines
    if (!needsAnimate && !needsVignette && !needsScan) return undefined

    return (buf: any, dt: number) => {
      if (lineClear.active) return

      const chars = buf.buffers.char as Uint32Array
      const fg    = buf.buffers.fg   as Float32Array
      const w     = buf.width  as number
      const h     = buf.height as number

      if (w <= 0 || h <= 0) return

      watchMessages()

      if (needsAnimate && !api.ui.dialog.open) {
        const isHome = api.route.current.name === "home"
        const maxPieces = isHome ? MAX_PIECES : 6
        const spawnRate = isHome ? SPAWN_CHANCE : SPAWN_CHANCE * 0.4
        const level = getLevel()
        const levelSpeedBoost = 1 + (level - 1) * 0.04
        const speedMul = value().speed * levelSpeedBoost
        const fillRatio = pieces.length / maxPieces
        if (pieces.length < maxPieces && Math.random() < spawnRate * (1 - fillRatio * 0.65)) {
          pieces.push(spawnPiece(w, speedMul))
        }

        for (const p of pieces) {
          p.y      += p.speed
          p.x      += p.drift
          p.fadeIn  = Math.min(1, p.fadeIn + FADE_IN_RATE)
          if (p.x < 0) { p.x = 0; p.drift = Math.abs(p.drift) }
          if (p.x > w - 2) { p.x = w - 2; p.drift = -Math.abs(p.drift) }
        }

        pieces.sort((a, b) => a.depth - b.depth)
        for (const p of pieces) renderPiece(p, fg, chars, w, h)

        for (let i = pieces.length - 1; i >= 0; i--) {
          if (pieces[i].y > h + 3) pieces.splice(i, 1)
        }
      }

      if (needsVignette) {
        vignette.strength = value().vignette
        vignette.apply(buf)
      }

      if (needsScan) {
        for (let y = 1; y < h; y += 2) {
          const rowStart = y * w * 4
          for (let x = 0; x < w; x++) {
            const ci = rowStart + x * 4
            if (ci + 2 < fg.length) {
              fg[ci]     *= SCAN_DIM
              fg[ci + 1] *= SCAN_DIM
              fg[ci + 2] *= SCAN_DIM
            }
          }
        }
      }

      if (lcFlashElapsed >= 0) {
        lcFlashElapsed += dt
        if (lcFlashElapsed < LC_FLASH_MS) {
          const progress = lcFlashElapsed / LC_FLASH_MS
          const sweepX = Math.floor(progress * w)
          const flashRows = 4
          const startY = Math.max(0, h - flashRows)
          const count = sweepX * flashRows
          const mask = new Float32Array(count * 3)
          let mi = 0
          for (let y = startY; y < h; y++) {
            for (let x = 0; x < sweepX; x++) {
              mask[mi++] = x
              mask[mi++] = y
              mask[mi++] = 1
            }
          }
          const strength = Math.sin(progress * Math.PI) * 0.7
          if (count > 0) buf.colorMatrix(LC_FLASH_MATRIX, mask, strength, TargetChannel.Both)
        } else {
          lcFlashElapsed = -1
        }
      }
    }
  }

  const applyEffects = () => {
    if (post) {
      api.renderer.removePostProcessFn(post)
      post = undefined
    }
    pieces.length = 0

    const state = value()
    const needsAny = state.animate || state.vignette > 0 || state.scanlines
    if (!needsAny) {
      if (live) { api.renderer.dropLive(); live = false }
      return
    }

    post = createEffects()
    if (post) api.renderer.addPostProcessFn(post)

    const needsLive = state.animate || state.scanlines
    if (needsLive && !live) {
      api.renderer.requestLive()
      live = true
    }
    if (!needsLive && live) {
      api.renderer.dropLive()
      live = false
    }
  }

  // ── Initialize ──

  if (value().tips) await disableTips()
  try { await api.plugins.deactivate("internal:sidebar-context") } catch {}
  applyEffects()

  let bootAnim: { dispose(): void } | undefined
  let disposed = false
  const bootShown = api.kv.get("stacktrace.boot_shown", false)
  if (!bootShown) {
    api.kv.set("stacktrace.boot_shown", true)
    setTimeout(() => { if (!disposed) bootAnim = createBootSequence(api) }, 100)
  }

  // ── Commands ──

  api.command.register(() => [
    {
      title: "Stacktrace settings",
      value: "stacktrace.settings",
      category: "System",
      onSelect() { showSettings() },
    },
    {
      title: api.kv.get("tips_hidden", false) ? "Show tips" : "Hide tips",
      value: "tips.toggle",
      keybind: "tips_toggle",
      category: "System",
      hidden: api.route.current.name !== "home" || !value().tips,
      onSelect() {
        if (!value().tips) return
        api.kv.set("tips_hidden", !api.kv.get("tips_hidden", false))
        api.ui.dialog.clear()
      },
    },
    lineClear.command,
  ])

  // ── Slots ──

  for (const item of slot(api, value)) {
    api.slots.register(item)
  }

  api.renderer.targetFps = 30
  api.renderer.maxFps    = 30

  // ── Lifecycle ──

  api.lifecycle.onDispose(async () => {
    disposed = true
    bootAnim?.dispose()
    lineClear.dispose()
    await restoreTips()
    if (post) api.renderer.removePostProcessFn(post)
    if (live) api.renderer.dropLive()
    api.theme.set("default")
  })
}

const plugin: TuiPluginModule & { id: string } = {
  id,
  tui,
}

export default plugin
