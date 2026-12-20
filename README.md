<div align="center">

# atomic-orca-cat

![The Orca Captain's Atomic Orbital Observatory](docs/atomic-orca-cat.jpg)

**v0.3.0** · **Zero Runtime Dependencies** · **MIT License** · **[Live Project Page →](https://the-kringel.github.io/atomic-orca-cat/)**

**The Orca Captain conducts.** One Google Antigravity session plans the work, owns design, routes each task to the right Gemini atomic subagent seat (`racer`, `spark`, `chef`, `engineer`, `detective`, `astronaut`, `image-generator`, `research`/`browser`), runs adversarial review, ships releases end-to-end with `/ship-it`, and monitors every mission live inside the **Atomic Orbital Observatory** (`MCP App` side panel).

</div>

## Install

### Windows (PowerShell)

```powershell
git clone https://github.com/the-kringel/atomic-orca-cat.git
cd atomic-orca-cat
.\scripts\install-local.ps1
```

### macOS / Linux

```bash
git clone https://github.com/the-kringel/atomic-orca-cat.git
cd atomic-orca-cat
./scripts/install-local.sh
```

### Antigravity CLI (`agy`)

```bash
agy plugin install https://github.com/the-kringel/atomic-orca-cat
```

## Skills & Workflows

### `/orca <task>` — Multi-Agent Delivery Conductor

The Orca Captain reads what the task needs, presents a compact numbered plan (task, seat, kind, dependency order), calls `score` to open the **Atomic Orbital Observatory (Orca Stage)** in the side panel, and runs a structured 5-phase loop:

1. **Plan:** Break the request into scoped tasks with explicit dependencies and cheapest-fit seats.
2. **Design:** Own UI/UX decisions upfront (using `/generative_ui` for mockups, `/unslop` for visual polish, and `image-generator` for bespoke artwork).
3. **Play:** Delegate 150–400 word need-to-know briefs in parallel (`Workspace="branch"` for concurrent writers, max 4 writers).
4. **Review:** Adversarial diff review + an independent `chef` test pass for non-trivial changes; steer via `send_message` or escalate one rung along the ladder (`racer → spark → chef → engineer → detective → astronaut`).
5. **Close:** Live check when UI or real accounts are touched, secret scan before any push, and `score({ finished: true })`.

### `/ship-it` & Automatic `"ship it"` Release Chain

Type `/ship-it` — or simply say `"ship it"` in chat (detected automatically by the `PreInvocation` hook in `scripts/ship-it-hook.mjs`) — to run the full release chain without mid-flight approval prompts:

`Find Route → Check & Commit → Branch, Push & PR → Watch CI → Merge to Main → Deploy → Verify Live`

- **Safety stop-rails:** Never force-pushes, rewrites pushed history, bypasses branch protection (`--admin` / `--no-verify`), runs destructive production DB migrations, or merges in repositories you do not own.

## Atomic Orbital Observatory (`MCP App`)

Open **Orca Stage** anytime from the side panel `+` menu, **Plugins** in the left sidebar, or automatically when `/orca` calls `score`:

- **Interactive Bohr-Orbit Orrery (`orrerySvg`):** Concentric energy shells (`He · Ne1`, `Ne2–4`, `C · Recon`) orbiting the `Ω` Orca Captain nucleus with chibi pixel-art Atomic Neon Cat sprites and **click-to-inspect orbital pods**.
- **Actionable Quota & Failure Strip:** Surfaces waiting, failed, and HTTP 429 quota-limited workers with one-click **Escalate → `<Next Seat>`**, **Retry**, and **Inspect** actions.
- **Launch Bay (`Up next`):** Clearly separates `Ready` tasks from `Blocked by #N` tasks based on dependency edges.
- **Live Worker Inspector Drawer:** Displays sanitized recent tool/thinking steps, exact cumulative token usage, and a copyable `conversation://` URI.
- **Adaptive Light & Dark UI:** Follows Antigravity's theme automatically, uses smart adaptive polling (`1.5s` active / `6s` idle / `12s` hidden), and reports honest `Live` / `Reconnecting` status.

## The Atomic Orbital Crew

Every seat is a chibi pixel-art **Atomic Neon Cat** orbiting the Orca Nucleus across three Bohr energy shells mapped to Gemini's periodic-table model ecosystem:

![The Atomic Orbital Crew: Orca Nucleus, Gemini orbital shells, Cat Ross and Void Corsair](docs/cast.svg)

| | Element | Seat | Agent / Built-in | Model / Thinking | Shell & Role |
|---|---|---|---|---|---|
| <img src="docs/cast/orca.svg" width="36"> | `Ω` | **Orca Captain** | Main session | User's choice | **Nucleus:** plans, owns design, writes briefs, reviews, closes |
| <img src="docs/cast/racer.svg" width="36"> | `He` | **Helium Comet** (`racer`) | `racer.md` | `Gemini Helium (Low)` | **Shell 1:** Mechanical edits, renames, config, builds & tests |
| <img src="docs/cast/spark.svg" width="36"> | `Ne·1` | **Neon Spark** (`spark`) | `spark.md` | `Gemini Neon (Low)` | **Shell 1:** Fast Neon reasoning: small features, targeted fixes, quick second opinions |
| <img src="docs/cast/chef.svg" width="36"> | `Ne·2` | **Plasma Chef** (`chef`) | `chef.md` | `Gemini Neon (Medium)` | **Shell 2 (Default):** Standard features, known-cause bugs, independent test passes |
| <img src="docs/cast/engineer.svg" width="36"> | `Ne·3` | **Quantum Engineer** (`engineer`) | `engineer.md` | `Gemini Neon (High)` | **Shell 2 (5 triggers):** Invariants, concurrency, multi-module refactor, security/data-loss, unclear-cause investigation |
| <img src="docs/cast/detective.svg" width="36"> | `Ne·4` | **Nebula Detective** (`detective`) | `detective.md` | `Gemini Neon (XHigh)` | **Shell 2 (Exception):** After Engineer failed, or on request |
| <img src="docs/cast/astronaut.svg" width="36"> | `C` | **Carbon Voyager** (`astronaut`) | `astronaut.md` | `Gemini Carbon (High)` | **Shell 3 (Top exception):** After Detective failed, or on request |
| <img src="docs/cast/painter.svg" width="36"> | `🍌` | **Cat Ross** | `image-generator` | Nano Banana | **Shell 3:** Every task that generates or edits images |
| <img src="docs/cast/pirate.svg" width="36"> | `H` | **Void Corsair** | `research` / `browser` / `self` | `flash` / `inherit` | **Shell 3:** Wide read-only research, live browser checks, unplanned helpers |

**Escalation ladder:** `racer (He)` → `spark (Ne·1)` → `chef (Ne·2)` → `engineer (Ne·3)` → `detective (Ne·4)` → `astronaut (C)`

## How It Works

```mermaid
flowchart LR
    Orca["Main Session (/orca)"] -- "score()" --> MCP["stage MCP Server"]
    Agent["Subagents & Main"] -- "hooks.json" --> Hook["orca-hook.mjs + ship-it-hook.mjs"]
    Hook -- "writes" --> State["~/.gemini/antigravity/plugin_data/atomic-orca-cat"]
    Brain["transcript.jsonl (incremental cursor)"] --> MCP
    State --> MCP
    MCP -- "ui://atomic-orca-cat/stage.html" --> UI["Atomic Orbital Observatory (MCP App)"]
```

- **Zero-dependency runtime:** `server/mcp-server.mjs`, `scripts/orca-hook.mjs`, `scripts/ship-it-hook.mjs`, and `lib/*.mjs` use only Node.js built-ins. `ui/stage.html` and `lib/sprites-data.mjs` are pre-built so the installed plugin ships with zero `node_modules`.
- **Zero worker cooperation:** Workers never call reporting tools. Hooks + incremental 64 KB byte-offset `transcript.jsonl` streaming (for exact cumulative token counts) + 24h TTL state pruning keep the Observatory current automatically.
- **Privacy & safety:** Hooks never persist prompts or secrets, and `PreToolUse` writes **zero bytes** to `stdout` (failing open with exit `0`) so Antigravity's permission model stays intact.

## Developing & Assets

```bash
npm install
npm run build:ui       # Bundle ui/stage.html (esbuild)
npm run build:site     # Assemble GitHub Pages site into _site/
npm run gen:cast       # Regenerate docs/cast.svg and docs/cast/*.svg
npm test               # Run full Node test suite
```

To rebuild the 12 chibi crew sprites from `art/crew_sheet_{1,2,3}.jpg` (requires Python + Pillow/numpy at authoring time only):

```bash
python tools/build_sprites.py
```

See [docs/DESIGN.md](docs/DESIGN.md) for the full Claude-to-Antigravity architecture and transfer notes, or browse the interactive [GitHub Pages site](https://the-kringel.github.io/atomic-orca-cat/).

## Credits

- [`the-orca`](https://github.com/the-kringel/the-orca) by [the-kringel](https://github.com/the-kringel) & [`savvy-flow`](https://github.com/johnnyvizz/claude-kit/tree/main/plugins/savvy-flow) by [johnnyvizz](https://github.com/johnnyvizz)
- [`atomic-neon-cat`](https://github.com/the-kringel/atomic-neon-cat) (Atomic Neon Cat mascot aesthetics)

## License

MIT — see [LICENSE](LICENSE).
