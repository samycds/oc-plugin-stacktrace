// @ts-nocheck
import { TargetChannel } from "@opentui/core"
import type { TuiPlugin } from "@opencode-ai/plugin/tui"

type Api = Parameters<TuiPlugin>[0]

const HIDE_MATRIX = new Float32Array([
  0, 0, 0, 0,
  0, 0, 0, 0,
  0, 0, 0, 0,
  0, 0, 0, 1,
])

const BOOT_LINES = [
  "STACKTRACE TERMINAL SYSTEM",
  "=============================",
  "",
  "ST-OS v4.0.1",
  "INITIALIZING...",
  "",
  "LOADING BLOCK MATRIX...... OK",
  "VERIFYING GRID ALIGNMENT.. OK",
  "CALIBRATING PIECE RNG..... OK",
  "STACK INTEGRITY........... NOMINAL",
  "",
  "=============================",
  "TERMINAL READY.",
  "=============================",
]

const LINE_DELAY_MS = 90
const CURSOR_BLINK_MS = 180
const HOLD_MS = 400
const FADE_MS = 500

const BUILD_END_MS = BOOT_LINES.length * LINE_DELAY_MS
const TOTAL_MS = BUILD_END_MS + HOLD_MS + FADE_MS

export const createBootSequence = (api: Api) => {
  let postProcess: ((buf: any, dt: number) => void) | undefined
  let requestedLive = false
  let elapsed = 0
  let finished = false

  const stop = () => {
    if (postProcess) {
      api.renderer.removePostProcessFn(postProcess)
      postProcess = undefined
    }
    if (requestedLive) {
      api.renderer.dropLive()
      requestedLive = false
    }
  }

  const lineCodes = BOOT_LINES.map((line) =>
    Array.from(line, (c) => c.codePointAt(0) ?? 32)
  )

  let fullMaskW = -1
  let fullMaskH = -1
  let fullMask = new Float32Array(0)

  const ensureFullMask = (w: number, h: number) => {
    if (w === fullMaskW && h === fullMaskH) return
    fullMaskW = w
    fullMaskH = h
    fullMask = new Float32Array(w * h * 3)
    let i = 0
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        fullMask[i++] = x
        fullMask[i++] = y
        fullMask[i++] = 1
      }
    }
  }

  postProcess = (buf: any, dt: number) => {
    if (finished) return

    elapsed += dt
    const w = buf.width
    const h = buf.height
    if (w <= 0 || h <= 0) return

    ensureFullMask(w, h)
    buf.colorMatrix(HIDE_MATRIX, fullMask, 1.0, TargetChannel.Both)

    const chars = buf.buffers.char
    const attrs = buf.buffers.attributes
    const fg = buf.buffers.fg
    const total = w * h
    for (let i = 0; i < total; i++) {
      chars[i] = 32
      attrs[i] = 0
    }

    const visibleLines = Math.min(BOOT_LINES.length, Math.floor(elapsed / LINE_DELAY_MS) + 1)
    const startY = Math.max(0, Math.floor((h - BOOT_LINES.length) / 2))
    const startX = Math.max(0, Math.floor((w - Math.max(...BOOT_LINES.map(l => l.length))) / 2))

    for (let i = 0; i < visibleLines; i++) {
      const codes = lineCodes[i]
      const y = startY + i
      if (y >= h) break

      const isLast = i === visibleLines - 1
      const lineElapsed = elapsed - i * LINE_DELAY_MS
      const charsToShow = isLast
        ? Math.min(codes.length, Math.floor(lineElapsed / 8))
        : codes.length

      for (let c = 0; c < charsToShow; c++) {
        const x = startX + c
        if (x >= w) break
        const idx = y * w + x
        const ci = idx * 4
        chars[idx] = codes[c]
        attrs[idx] = 0

        const isSeparator = codes[c] === 61
        const isOK = c >= codes.length - 2 && codes.length > 10
        if (isOK && codes[codes.length - 2] === 79) {
          fg[ci] = 0.13; fg[ci + 1] = 0.91; fg[ci + 2] = 0.41
        } else if (isSeparator) {
          fg[ci] = 0.3; fg[ci + 1] = 0.4; fg[ci + 2] = 0.5
        } else if (BOOT_LINES[i].startsWith("STACKTRACE") || BOOT_LINES[i].startsWith("TERMINAL")) {
          fg[ci] = 0.0; fg[ci + 1] = 0.83; fg[ci + 2] = 1.0
        } else {
          fg[ci] = 0.5; fg[ci + 1] = 0.6; fg[ci + 2] = 0.7
        }
        fg[ci + 3] = 1
      }

      if (isLast && charsToShow < codes.length) {
        const cursorX = startX + charsToShow
        if (cursorX < w) {
          const cursorOn = Math.floor(elapsed / CURSOR_BLINK_MS) % 2 === 0
          if (cursorOn) {
            const idx = y * w + cursorX
            const ci = idx * 4
            chars[idx] = 9608
            fg[ci] = 0.0; fg[ci + 1] = 0.83; fg[ci + 2] = 1.0; fg[ci + 3] = 1
          }
        }
      }
    }

    if (elapsed >= TOTAL_MS) {
      finished = true
      setTimeout(stop, 0)
    }
  }

  api.renderer.addPostProcessFn(postProcess)
  api.renderer.requestLive()
  requestedLive = true

  return {
    dispose() { stop() },
  }
}
