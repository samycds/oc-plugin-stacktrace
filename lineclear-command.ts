// @ts-nocheck
import type { TuiPlugin } from "@opencode-ai/plugin/tui"

type Api = Parameters<TuiPlugin>[0]

const FLASH_MS = 140
const FLASH_GAP_MS = 110
const BUILD_ATTACK_MS = 90
const BUILD_FADE_MS = 680
const ART_FADE_MS = BUILD_FADE_MS
const ART_HOLD_MS = 6_000
const FADE_OUT_MS = 1_000

const BUILD_START_MS = FLASH_MS + FLASH_GAP_MS
const ART_FADE_START_MS = BUILD_START_MS + BUILD_ATTACK_MS
const ART_FADE_END_MS = ART_FADE_START_MS + ART_FADE_MS
const LOGO_FADE_START_MS = ART_FADE_START_MS + 200
const LOGO_FADE_END_MS = LOGO_FADE_START_MS + 500
const FADE_OUT_START_MS = ART_FADE_END_MS + ART_HOLD_MS
const SEQUENCE_END_MS = FADE_OUT_START_MS + FADE_OUT_MS

const TETRIS_ART = [
  "              @@              ",
  "             @@               ",
  "                              ",
  "    ####                      ",
  "                    [][]      ",
  "         $$$$       [][]      ",
  "                              ",
  "  &&       %%                 ",
  "  &&&&     %%                 ",
  "           %%                 ",
  "                              ",
  "      !!!!!!!!                ",
]

const OPENCODE_LOGO = [
  "  █▀▀█ █▀▀█ █▀▀█ █▀▀▄ █▀▀▀ █▀▀█ █▀▀▄ █▀▀▀",
  "  █  █ █▀▀▀ █▀▀▀ █  █ █    █  █ █  █ █▀▀▀",
  "  ▀▀▀▀ ▀    ▀▀▀▀ ▀  ▀ ▀▀▀▀ ▀▀▀▀ ▀▀▀  ▀▀▀▀",
]

const TETRIS_LABEL = "- - -  T E T R I S  - - -"

const artRows = TETRIS_ART.map((line) => Array.from(line, (c) => c.codePointAt(0) ?? 32))
const artWidth = Math.max(...artRows.map((r) => r.length))
const logoRows = OPENCODE_LOGO.map((line) => Array.from(line, (c) => c.codePointAt(0) ?? 32))
const logoWidth = Math.max(...logoRows.map((r) => r.length))
const labelCodes = Array.from(TETRIS_LABEL, (c) => c.codePointAt(0) ?? 32)

const PIECE_COLORS: [number, number, number][] = [
  [0.0, 0.83, 1.0],
  [1.0, 0.82, 0.0],
  [0.69, 0.31, 1.0],
  [1.0, 0.47, 0.0],
  [0.13, 0.91, 0.41],
  [1.0, 0.16, 0.28],
  [0.19, 0.50, 1.0],
]

const isInk = (cp: number) => {
  return cp !== 32 && cp !== 9 && cp !== 10
}

const clamp01 = (v: number) => v < 0 ? 0 : v > 1 ? 1 : v

type ArtGlyph = { x: number; y: number; cp: number; rowNorm: number; colNorm: number; phase: number }
type LogoGlyph = { x: number; y: number; cp: number }

const createLineClearPostProcess = (onDone: () => void) => {
  let elapsed = 0
  let finished = false

  let artLayoutW = -1
  let artLayoutH = -1
  let artGlyphs: ArtGlyph[] = []

  let logoLayoutW = -1
  let logoLayoutH = -1
  let logoGlyphs: LogoGlyph[] = []
  let labelGlyphs: LogoGlyph[] = []

  const totalHeight = artRows.length + 2 + 1 + logoRows.length

  const ensureArtLayout = (w: number, h: number) => {
    if (w === artLayoutW && h === artLayoutH) return
    artLayoutW = w
    artLayoutH = h
    const glyphs: ArtGlyph[] = []
    const sx = Math.floor((w - artWidth) * 0.5)
    const topY = Math.max(1, Math.floor((h - totalHeight) * 0.5))
    const rows = Math.max(1, artRows.length - 1)
    const cols = Math.max(1, artWidth - 1)
    for (let r = 0; r < artRows.length; r++) {
      const y = topY + r
      if (y < 0 || y >= h) continue
      const line = artRows[r]
      for (let c = 0; c < line.length; c++) {
        const x = sx + c
        if (x < 0 || x >= w) continue
        if (!isInk(line[c])) continue
        const hash = ((x * 73856093) ^ (y * 19349663)) >>> 0
        glyphs.push({
          x, y, cp: line[c],
          rowNorm: r / rows,
          colNorm: c / cols,
          phase: ((hash & 1023) / 1023) * Math.PI * 2,
        })
      }
    }
    artGlyphs = glyphs
  }

  const ensureLogoLayout = (w: number, h: number) => {
    if (w === logoLayoutW && h === logoLayoutH) return
    logoLayoutW = w
    logoLayoutH = h

    const topY = Math.max(1, Math.floor((h - totalHeight) * 0.5))
    const labelY = topY + artRows.length + 1
    const logoStartY = labelY + 2

    const lGlyphs: LogoGlyph[] = []
    const lsx = Math.floor((w - labelCodes.length) * 0.5)
    for (let c = 0; c < labelCodes.length; c++) {
      const x = lsx + c
      if (x < 0 || x >= w) continue
      if (!isInk(labelCodes[c])) continue
      lGlyphs.push({ x, y: labelY, cp: labelCodes[c] })
    }
    labelGlyphs = lGlyphs

    const glyphs: LogoGlyph[] = []
    const sx = Math.floor((w - logoWidth) * 0.5)
    for (let r = 0; r < logoRows.length; r++) {
      const y = logoStartY + r
      if (y < 0 || y >= h) continue
      const line = logoRows[r]
      for (let c = 0; c < line.length; c++) {
        const x = sx + c
        if (x < 0 || x >= w) continue
        if (!isInk(line[c])) continue
        glyphs.push({ x, y, cp: line[c] })
      }
    }
    logoGlyphs = glyphs
  }

  const artAlpha = () => {
    if (elapsed < ART_FADE_START_MS) return 0
    if (elapsed >= ART_FADE_END_MS) return 1
    return clamp01((elapsed - ART_FADE_START_MS) / ART_FADE_MS)
  }

  const logoAlpha = () => {
    if (elapsed < LOGO_FADE_START_MS) return 0
    if (elapsed >= LOGO_FADE_END_MS) return 1
    return clamp01((elapsed - LOGO_FADE_START_MS) / (LOGO_FADE_END_MS - LOGO_FADE_START_MS))
  }

  const glitchStrength = () => {
    let glitch = 0
    if (elapsed < FLASH_MS) {
      glitch = Math.sin(clamp01(elapsed / FLASH_MS) * Math.PI) * 0.12
    } else if (elapsed >= BUILD_START_MS && elapsed < ART_FADE_END_MS) {
      glitch = clamp01((elapsed - BUILD_START_MS) / 120) * 0.4
      const decay = clamp01((elapsed - BUILD_START_MS - 120) / 400)
      if (decay > 0) glitch = (1 - decay) * (1 - decay) * 0.4
    }
    const t = elapsed * 0.001
    const s1 = Math.pow(Math.max(0, Math.sin(t * 1.7 + 0.3)), 14) * 0.2
    const s2 = Math.pow(Math.max(0, Math.sin(t * 2.3 - 1.1)), 18) * 0.15
    return clamp01(glitch + s1 + s2)
  }

  const pieceCharColors: Record<number, [number, number, number]> = {
    35: PIECE_COLORS[0],  // # = I-piece cyan
    64: PIECE_COLORS[5],  // @ = S-piece red
    36: PIECE_COLORS[1],  // $ = T-piece yellow
    91: PIECE_COLORS[6],  // [ = O-piece blue
    93: PIECE_COLORS[6],  // ] = O-piece blue
    38: PIECE_COLORS[4],  // & = L-piece green
    37: PIECE_COLORS[2],  // % = J-piece purple
    33: PIECE_COLORS[3],  // ! = Z-piece orange
  }

  const drawArt = (buf: any, reveal: number) => {
    const w = buf.width
    const chars = buf.buffers.char
    const attrs = buf.buffers.attributes
    const fg = buf.buffers.fg
    const t = elapsed * 0.001

    for (const g of artGlyphs) {
      const idx = g.y * w + g.x
      const ci = idx * 4
      const color = pieceCharColors[g.cp]
      if (color) {
        chars[idx] = 9608
        attrs[idx] = 0
        const shimmer = (0.75 + Math.sin(t * 4.0 + g.phase) * 0.25) * reveal
        fg[ci] = color[0] * shimmer
        fg[ci + 1] = color[1] * shimmer
        fg[ci + 2] = color[2] * shimmer
      } else {
        chars[idx] = g.cp
        attrs[idx] = 0
        fg[ci] = 0.3 * reveal
        fg[ci + 1] = 0.35 * reveal
        fg[ci + 2] = 0.45 * reveal
      }
      fg[ci + 3] = 1
    }
  }

  const drawLogo = (buf: any, reveal: number) => {
    const w = buf.width
    const chars = buf.buffers.char
    const attrs = buf.buffers.attributes
    const fg = buf.buffers.fg

    for (const g of labelGlyphs) {
      const idx = g.y * w + g.x
      const ci = idx * 4
      chars[idx] = g.cp
      attrs[idx] = 0
      fg[ci] = 0.4 * reveal
      fg[ci + 1] = 0.5 * reveal
      fg[ci + 2] = 0.6 * reveal
      fg[ci + 3] = 1
    }

    for (const g of logoGlyphs) {
      const idx = g.y * w + g.x
      const ci = idx * 4
      chars[idx] = g.cp
      attrs[idx] = 0
      fg[ci] = 0.0 * reveal
      fg[ci + 1] = 0.83 * reveal
      fg[ci + 2] = 1.0 * reveal
      fg[ci + 3] = 1
    }
  }

  const applyGlitch = (buf: any, strength: number) => {
    const w = buf.width
    const h = buf.height
    const chars = buf.buffers.char
    const attrs = buf.buffers.attributes
    const fg = buf.buffers.fg
    const seed = (((elapsed / 40) | 0) * 7919) >>> 0

    for (let y = 0; y < h; y++) {
      const hash = ((y * 73856093) ^ seed) >>> 0
      if ((hash & 1023) / 1023 > strength) continue
      const rowStart = y * w
      const effect = (hash >> 10) & 3

      if (effect <= 1) {
        const maxShift = Math.ceil(strength * 5)
        const shift = ((hash >> 12) % (maxShift * 2 + 1)) - maxShift || 1
        if (shift > 0) {
          for (let x = w - 1; x >= shift; x--) {
            const di = rowStart + x, si = di - shift
            chars[di] = chars[si]; attrs[di] = attrs[si]
            const dc = di * 4, sc = si * 4
            fg[dc] = fg[sc]; fg[dc + 1] = fg[sc + 1]; fg[dc + 2] = fg[sc + 2]; fg[dc + 3] = fg[sc + 3]
          }
        } else {
          const s = -shift
          for (let x = 0; x < w - s; x++) {
            const di = rowStart + x, si = di + s
            chars[di] = chars[si]; attrs[di] = attrs[si]
            const dc = di * 4, sc = si * 4
            fg[dc] = fg[sc]; fg[dc + 1] = fg[sc + 1]; fg[dc + 2] = fg[sc + 2]; fg[dc + 3] = fg[sc + 3]
          }
        }
      } else if (effect === 2) {
        const colorIdx = (hash >> 14) % PIECE_COLORS.length
        const c = PIECE_COLORS[colorIdx]
        const boost = strength * 0.6
        for (let x = 0; x < w; x++) {
          const ci = (rowStart + x) * 4
          fg[ci] = clamp01(fg[ci] + c[0] * boost)
          fg[ci + 1] = clamp01(fg[ci + 1] + c[1] * boost)
          fg[ci + 2] = clamp01(fg[ci + 2] + c[2] * boost)
        }
      } else {
        for (let x = w - 1; x >= 2; x--) {
          fg[(rowStart + x) * 4 + 1] = fg[(rowStart + x - 2) * 4 + 1]
        }
      }
    }
  }

  return (buf: any, dt: number) => {
    if (finished) return

    elapsed += dt

    const width = buf.width as number
    const height = buf.height as number

    if (width <= 0 || height <= 0) {
      if (elapsed >= SEQUENCE_END_MS) {
        finished = true
        setTimeout(onDone, 0)
      }
      return
    }

    try {
      const chars = buf.buffers.char as Uint32Array
      const attrs = buf.buffers.attributes as Uint32Array
      const fg = buf.buffers.fg as Float32Array
      const bg = buf.buffers.bg as Float32Array | undefined
      const total = Math.min(width * height, chars.length)
      const fgLen = fg.length
      for (let i = 0; i < total; i++) {
        chars[i] = 32
        attrs[i] = 0
        const ci = i * 4
        if (ci + 3 < fgLen) {
          fg[ci] = 0; fg[ci + 1] = 0; fg[ci + 2] = 0; fg[ci + 3] = 1
        }
        if (bg && ci + 3 < bg.length) {
          bg[ci] = 0; bg[ci + 1] = 0; bg[ci + 2] = 0; bg[ci + 3] = 1
        }
      }

      if (elapsed < FLASH_MS) {
        const flash = Math.sin(clamp01(elapsed / FLASH_MS) * Math.PI) * 0.85
        for (let i = 0; i < total; i++) {
          const ci = i * 4
          if (ci + 2 < fgLen) {
            fg[ci] = flash * 0.8
            fg[ci + 1] = flash * 0.9
            fg[ci + 2] = flash
          }
        }
      }

      if (elapsed >= ART_FADE_START_MS) {
        ensureArtLayout(width, height)
        const reveal = artAlpha()
        drawArt(buf, reveal)
      }

      if (elapsed >= LOGO_FADE_START_MS) {
        ensureLogoLayout(width, height)
        const logoReveal = logoAlpha()
        if (logoReveal > 0) {
          drawLogo(buf, logoReveal)
        }
      }

      const glitch = glitchStrength()
      if (glitch > 0.01) {
        applyGlitch(buf, glitch)
      }
    } catch {}

    if (elapsed >= SEQUENCE_END_MS) {
      finished = true
      setTimeout(onDone, 0)
    }
  }
}

export const createLineClearCommand = (api: Api) => {
  let postProcess: ((buf: any, dt: number) => void) | undefined
  let requestedLive = false
  let running = false

  const stop = () => {
    running = false
    if (postProcess) {
      api.renderer.removePostProcessFn(postProcess)
      postProcess = undefined
    }

    if (requestedLive) {
      api.renderer.dropLive()
      requestedLive = false
    }
  }

  const run = () => {
    stop()
    running = true
    postProcess = createLineClearPostProcess(stop)
    api.renderer.addPostProcessFn(postProcess)
    api.renderer.requestLive()
    requestedLive = true
  }

  return {
    get active() { return running },
    command: {
      title: "/tetris",
      value: "/tetris",
      slash: {
        name: "tetris",
      },
      onSelect() {
        run()
      },
    },
    dispose() {
      stop()
    },
  }
}
