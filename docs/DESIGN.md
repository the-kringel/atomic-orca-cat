# `atomic-orca-cat`: Architecture & Transfer Design

`atomic-orca-cat` transfers [`the-orca`](https://github.com/the-kringel/the-orca) (Claude Code) to Google Antigravity's native plugin system while adopting [`atomic-neon-cat`](https://github.com/the-kringel/atomic-neon-cat)'s cozy hoodie-cat mascot aesthetic.

## Concept Mapping: Claude Code → Google Antigravity

| `the-orca` (Claude Code) | `atomic-orca-cat` (Antigravity) | Notes |
|---|---|---|
| `.claude-plugin/plugin.json` | `plugin.json` (`v1` schema) | Strict schema (`additionalProperties: false`); root `plugin.json` + `assets/logo.png` |
| `/the-orca:orca` (`SKILL.md`) | `/orca` (`skills/orca/SKILL.md`) | Antigravity exposes plugin skills directly as `/<skill-name>` |
| `agents/*.md` (Opus/Fable) | `agents/*.md` (Helium/Neon/Carbon) | `subagent: true`, `mainAgent: false`, `inheritMcp: false`, `inheritCustomizations: false`, explicit native tool allowlist |
| `bin/gemini-image.mjs` (Blob Ross) | Built-in `image-generator` subagent | Native Nano Banana integration; no external CLI wrapper needed |
| `Agent` + `SendMessage` + `TaskStop` | `invoke_subagent` + `send_message` + `manage_subagents` | Native `Workspace="branch"` worktrees (merged before `kill`) |
| `start_session` (`ccd_session`) | `ConversationService` (`CreateConversation`, `ListConversations`) | Optional side-conversation tabs over `ANTIGRAVITY_LS_ADDRESS` |
| `hooks/register.tsx` (function hooks + `$.ui` pane) | `server/mcp-server.mjs` + MCP App (`ui/stage.html`) | Official `aux_pane` & `global` entrypoints (`ui://atomic-orca-cat/stage.html`); auto-opens on `score` |
| Engine `tool.call` + `PermissionRequest` | `hooks.json` (`scripts/orca-hook.mjs`) + bounded `transcript.jsonl` tail | Zero-cooperation telemetry; `PreToolUse` prints **zero bytes** to stdout |

## Native Antigravity Constraints & Design Choices

1. **Zero-dependency runtime:** `server/mcp-server.mjs`, `scripts/orca-hook.mjs`, and `lib/*.mjs` import only `node:*` built-ins. The MCP App frontend (`@modelcontextprotocol/ext-apps`) is pre-bundled with `esbuild` into a single self-contained `ui/stage.html` so the installed plugin needs no `node_modules`.
2. **Model routing:** Antigravity `agents/*.md` frontmatter `model:` accepts tier aliases (`inherit`, `flash_lite`, `flash`, `pro`), while `invoke_subagent` accepts exact model + thinking strings (`Gemini Helium (Low)`, `Gemini Neon (Medium)`, `Gemini Neon (High)`, `Gemini Neon (XHigh)`, `Gemini Carbon (High)`). Frontmatter sets tier fallbacks and the `/orca` playbook passes exact `Model` values.
3. **Waiting detection (`✋ Needs you`):** Antigravity does not emit a separate `PermissionRequest` hook event. `lib/state.mjs` combines explicit `ask_question` / `exit_plan_mode` `PreToolUse` hooks, subagent final replies ending in `?`, and a >6s pending-tool heuristic for `run_command`/`edit_file`/`write_file`.
4. **Prompt-bar vs. Side Panel:** Antigravity has no official plugin API for injecting DOM into the desktop prompt bar (which is why `atomic-neon-cat` uses CDP in `atom_launch.py`). `atomic-orca-cat` uses only official plugin extension points (`mcp_config.json`, `hooks.json`, `skills/`, `agents/`) and coexists cleanly alongside `atomic-neon-cat`.
5. **Atomic Orbital Observatory (`v0.3.0`):** Replaces the theatre stage with an interactive Bohr-orbit SVG (`orrerySvg`) featuring chibi pixel-art WebP sprites pre-baked into `lib/sprites-data.mjs` (deduplicated via `<defs><image>` + `<use>`), click-to-inspect orbital pods, an actionable Quota/Failure Strip (one-click Escalate/Retry/Inspect), Ready vs. Blocked Launch Bay badges, incremental byte-offset `transcript.jsonl` streaming for exact cumulative tokens, TTL state pruning, and Light/Dark adaptive CSS.
