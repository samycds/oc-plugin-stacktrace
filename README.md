# Stacktrace — OpenCode Tetris Theme Plugin

A Tetris-inspired coding terminal that transforms OpenCode into a retro arcade experience. Watch tetrominoes fall behind your code, track your session stats like a high score board, and treat every clean build as a line clear.

## Demo

[![Stacktrace demo](./assets/preview.gif)](./assets/demo.mp4)

*Click the preview to watch the full demo video*

Because debugging is just another puzzle game — and every function is a piece that needs to fit.

## Features

### 🎮 Visual Effects
- **Falling pieces animation** — Multi-colored tetrominoes cascade in the background (on both home and session views)
- **CRT scanlines** — Subtle alternating-row dimming for authentic arcade monitor feel
- **Vignette effect** — Screen edges fade to black like looking into an arcade cabinet
- **Full-screen `/tetris` command** — Epic 4-line-clear animation with glitch effects
- **One-time boot sequence** — ST-OS terminal initialization on first load

### 📊 Game-Style Session Tracking
- **MATRIX MONITOR** sidebar showing:
  - Context/Output token usage bars
  - Cache hit rate
  - Session cost (SCORE)
  - **LINES** — Total assistant messages
  - **COMBO** — Max consecutive assistant responses
  - **LEVEL** — Scales with session length (1-20)
- **NEXT/HOLD** piece preview boxes with rotating tetrominoes

### 🎨 Arcade Cabinet Theme
- Deep void-black backgrounds (`#060810`)
- Cyan-tinted text for CRT phosphor feel
- Seven distinct Tetris piece colors (cyan, yellow, purple, orange, green, red, blue)
- Game-style menu selections (dark text on bright highlight)

### 🤖 ST-OS Terminal Persona
- AI assistant speaks in retro arcade terminal voice
- Uses block-puzzle metaphors naturally:
  - Bugs are "gaps in the matrix"
  - Refactoring is "clearing lines"
  - Clean builds are "TETRIS!" (4-line clears)
  - Deployments are "level ups"
- Categorizes code constructs as Tetris pieces (functions = I-piece, loops = O-piece, conditionals = T-piece, etc.)
- No emojis — ASCII-only, like a real arcade terminal

## Installation

### Local Installation

1. Clone or download this repository:

```bash
git clone https://github.com/samycds/oc-plugin-stacktrace.git
```

Or download and extract the ZIP from GitHub.

2. Add the plugin to your OpenCode TUI config:

Edit `~/.config/opencode/tui.json` (or `~/.opencode/tui.json` on some systems):

```json
{
  "$schema": "https://opencode.ai/tui.json",
  "plugin": [
    "/absolute/path/to/oc-plugin-stacktrace"
  ]
}
```

For example, if you cloned it to your projects folder:

```json
{
  "$schema": "https://opencode.ai/tui.json",
  "plugin": [
    "/Users/yourname/projects/oc-plugin-stacktrace"
  ]
}
```

3. Restart OpenCode

The plugin will auto-install the theme and boot sequence on first load.

### Future: Install from npm

Once published to npm, you'll be able to install with:

```bash
opencode plugin oc-plugin-stacktrace
```

Or via OpenCode command palette (`Ctrl+P` → `Install Plugin` → `oc-plugin-stacktrace`).

## Commands

- **Stacktrace settings** — Configure animation, vignette, scanlines, sidebar, and tips
- **/tetris** — Trigger the epic full-screen line-clear animation

## Configuration

Plugin options can be configured via `.opencode/tui.jsonc` or through the settings dialog.

### Server Options

- `enabled` (`boolean`, default `true`) — Enable AI persona
- `mode` (`"append" | "replace"`, default `"append"`) — How to inject system prompt
- `prompt` (`string`, optional) — Override default prompt with custom `prompt.txt`

### TUI Options

- `enabled` (`boolean`, default `true`) — Enable visual plugin
- `theme` (`string`, default `"stacktrace"`) — Theme name
- `set_theme` (`boolean`, default `true`) — Auto-apply theme on load
- `animate` (`boolean`, default `true`) — Falling pieces background animation
- `speed` (`number`, default `1.0`) — Animation speed multiplier (0.25 - 3.0)
- `vignette` (`number`, default `0.55`) — Screen edge darkening strength (0 - 1)
- `scanlines` (`boolean`, default `true`) — CRT scanline effect
- `sidebar` (`boolean`, default `true`) — Show NEXT/HOLD preview and MATRIX MONITOR
- `tips` (`boolean`, default `true`) — Show Tetris-themed tips on home screen

## How It Works

**Falling Pieces:**
- Spawn at random X positions with depth-based parallax (░ ▒ ▓ characters)
- Speed increases with session level (level = 1 + messages / 4, capped at 20)
- Home screen: 12 max pieces, full spawn rate
- Session view: 6 max pieces, 40% spawn rate (subtle ambient effect)

**Line-Clear Flash:**
- Triggers when AI completes a response
- Horizontal cyan sweep across bottom 4 rows (~300ms)

**/tetris Command:**
- Full-screen animation sequence (~5 seconds)
- Flash effect → Tetris art reveal → Logo glitch → Clean fade-out
- Hides all UI elements during playback

**Sidebar:**
- `Side` component (order 50): NEXT/HOLD piece boxes with 3-second rotation
- `MatrixContext` component (order 51): Session stats and token metrics
- Automatically replaces default `internal:sidebar-context` plugin

## Theme Colors

The Stacktrace theme uses classic Tetris piece colors:

| Piece | Color | Hex |
|-------|-------|-----|
| I-piece (cyan) | Primary | `#00D4FF` |
| O-piece (yellow) | Warning | `#FFD000` |
| T-piece (purple) | Secondary | `#B050FF` |
| L-piece (orange) | Variable | `#FF8C00` |
| S-piece (green) | Success | `#22E868` |
| Z-piece (red) | Error | `#FF3050` |
| J-piece (blue) | Info | `#3080FF` |

Background progression: `void` (#060810) → `well` (#0A0E18) → `shelf` (#10141E) → `rim` (#1A2030)

## Tips & Tricks

- Use `Ctrl+P` to open settings and tune animation speed, vignette, and scanlines to taste
- Disable `sidebar: false` if you prefer the default OpenCode sidebar
- The boot sequence only plays once — delete `stacktrace.boot_shown` from KV store to replay
- Session LEVEL affects falling piece speed — longer sessions = faster gravity
- Run `/tetris` after completing a big refactor to celebrate a "Tetris-grade clear"

## Requirements

- OpenCode `>=1.3.13`
- Tested on macOS 14+ (should work on Linux/Windows)

## Inspiration

Stacktrace combines the retro arcade aesthetics of Vault-Tec (CRT effects, monochrome themes) with the kinetic visual energy of The Matrix (falling objects, code rain) and wraps it in classic Tetris gameplay metaphors.

The goal: make coding feel like you're playing the highest-stakes puzzle game of your life — because you are.

## License

MIT

---

**STACK CLEAR**  
Keep building. Every piece counts.
