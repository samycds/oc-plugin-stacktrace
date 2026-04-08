// @ts-nocheck
/** @jsxImportSource @opentui/solid */
import type { TuiThemeCurrent } from "@opencode-ai/plugin/tui"
import { createSignal, onCleanup } from "solid-js"

const PIECE_SHAPES: { grid: number[][]; color: string }[] = [
  { grid: [[1,1,1,1]],               color: "iCyan"    },  // I
  { grid: [[1,1],[1,1]],             color: "oYellow"  },  // O
  { grid: [[0,1,0],[1,1,1]],         color: "tPurple"  },  // T
  { grid: [[0,1,1],[1,1,0]],         color: "sGreen"   },  // S
  { grid: [[1,1,0],[0,1,1]],         color: "zRed"     },  // Z
  { grid: [[1,0],[1,0],[1,1]],       color: "lOrange"  },  // L
  { grid: [[0,1],[0,1],[1,1]],       color: "jBlue"    },  // J
]

const PIECE_COLORS: Record<string, string> = {
  iCyan:   "#00D4FF",
  oYellow: "#FFD000",
  tPurple: "#B050FF",
  sGreen:  "#22E868",
  zRed:    "#FF3050",
  lOrange: "#FF8C00",
  jBlue:   "#3080FF",
}

const BOX_W = 10

function renderPieceBox(grid: number[][], colorHex: string): { lines: string[]; fgs: string[] } {
  const ph = grid.length
  const pw = grid[0].length
  const padTop = Math.max(0, Math.floor((3 - ph) / 2))
  const padLeft = Math.max(0, Math.floor((BOX_W - 2 - pw * 2) / 2))

  const lines: string[] = []
  const fgs: string[] = []

  lines.push("┌" + "─".repeat(BOX_W - 2) + "┐")
  fgs.push("border")

  for (let y = 0; y < 3; y++) {
    let row = "│"
    const gy = y - padTop
    for (let x = 0; x < BOX_W - 2; x++) {
      const gx = Math.floor((x - padLeft) / 2)
      const isBlock = gy >= 0 && gy < ph && (x - padLeft) >= 0 && gx < pw && (x - padLeft) % 2 < 2 && grid[gy][gx] === 1
      row += isBlock ? "█" : " "
    }
    row += "│"
    lines.push(row)
    fgs.push(gy >= 0 && gy < ph ? "piece" : "border")
  }

  lines.push("└" + "─".repeat(BOX_W - 2) + "┘")
  fgs.push("border")

  return { lines, fgs }
}

export const Side = (props: { theme: TuiThemeCurrent }) => {
  const pick = () => Math.floor(Math.random() * PIECE_SHAPES.length)

  const [nextIdx, setNextIdx] = createSignal(pick())
  const [holdIdx, setHoldIdx] = createSignal(pick())

  const timer = setInterval(() => {
    let n = pick()
    while (n === nextIdx()) n = pick()
    setHoldIdx(nextIdx())
    setNextIdx(n)
  }, 3000)
  onCleanup(() => clearInterval(timer))

  const nextPiece = () => PIECE_SHAPES[nextIdx()]
  const holdPiece = () => PIECE_SHAPES[holdIdx()]

  const nextBox = () => renderPieceBox(nextPiece().grid, PIECE_COLORS[nextPiece().color])
  const holdBox = () => renderPieceBox(holdPiece().grid, PIECE_COLORS[holdPiece().color])

  return (
    <box
      paddingLeft={1}
      paddingRight={1}
      alignItems="center"
    >
      <box flexDirection="column" alignItems="center" gap={0}>
        <text fg={props.theme.primary} selectable={false}>
          <b>{"▸ NEXT"}</b>
        </text>
        {(() => {
          const { lines, fgs } = nextBox()
          return lines.map((line, i) => {
            const kind = fgs[i]
            const fg = kind === "piece" ? PIECE_COLORS[nextPiece().color] : props.theme.textMuted
            return <text fg={fg} selectable={false}>{line}</text>
          })
        })()}

        <text selectable={false}>{""}</text>

        <text fg={props.theme.textMuted} selectable={false}>
          <b>{"▸ HOLD"}</b>
        </text>
        {(() => {
          const { lines, fgs } = holdBox()
          return lines.map((line, i) => {
            const kind = fgs[i]
            const fg = kind === "piece" ? PIECE_COLORS[holdPiece().color] : props.theme.textMuted
            return <text fg={fg} selectable={false}>{line}</text>
          })
        })()}
      </box>
    </box>
  )
}
