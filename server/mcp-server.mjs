#!/usr/bin/env node
// Zero-dependency stdio MCP server + MCP App host for atomic-orca-cat.
// Pure Node built-ins only; runs directly under Antigravity's bundled Node runtime.

import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { orrerySvg, spriteUri } from '../lib/art.mjs';
import { CAST } from '../lib/cast.mjs';
import {
  activeFlowId,
  hasScoreFields,
  loadStageSnapshot,
  mergeScore,
  readJsonSafe,
  resolveStateDir,
  sanitizeId,
  scoreText,
  writeJsonAtomic,
} from '../lib/state.mjs';
import { summarizeTranscript } from '../lib/transcript.mjs';
import { homedir } from 'node:os';

const __dirname = dirname(fileURLToPath(import.meta.url));
const STAGE_URI = 'ui://atomic-orca-cat/stage.html';
const DEFAULT_HTML = resolve(__dirname, '..', 'ui', 'stage.html');
const PHASES = ['plan', 'design', 'play', 'review', 'close'];
const KINDS = ['subagent', 'conversation', 'painter'];

function readStageHtml() {
  const target = process.env.ORCA_STAGE_HTML || DEFAULT_HTML;
  try {
    return readFileSync(target, 'utf8');
  } catch {
    return '<!doctype html><html><body><p>Stage UI not built. Run npm run build:ui.</p></body></html>';
  }
}

function enrichSnapshot(snap) {
  const c = snap.stage.counts;
  const conductor = snap.stage.rows.some(r => r.id === 'main' && r.state === 'waiting')
    ? 'waiting'
    : c.playing || c.waiting
      ? 'playing'
      : c.planned && !snap.score?.isFinished
        ? 'planned'
        : 'done';

  const avatars = {};
  for (const r of snap.stage.rows.slice(0, 40)) {
    avatars[r.id] = spriteUri(r.cast, r.state);
  }
  return {
    ...snap,
    conductor,
    conductorAvatar: spriteUri('orca', conductor),
    orrerySvg: orrerySvg(conductor, snap.stage.rows, 560),
    avatars,
  };
}

const TOOLS = [
  {
    name: 'score',
    title: 'Orca Score',
    description:
      "Report the /orca flow's plan to the Atomic Orbital Observatory (Orca Stage). Call after presenting the plan (title, phase, tasks), " +
      'each time a task is accepted (accepted), when the phase or plan changes, and once at close (finished: true). ' +
      'With no fields {} it reads the current plan and Observatory state back.',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Short name of the flow (a few words).' },
        phase: { type: 'string', enum: PHASES },
        tasks: {
          type: 'array',
          description: 'Planned tasks in order, numbered from 1.',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string', description: 'Task title reused verbatim as subagent Role.' },
              player: { type: 'string', enum: Object.keys(CAST) },
              kind: { type: 'string', enum: KINDS },
              after: { type: 'array', items: { type: 'integer' } },
            },
            required: ['title', 'player'],
          },
        },
        accepted: { type: 'integer', minimum: 0 },
        finished: { type: 'boolean' },
      },
    },
    _meta: {
      ui: { resourceUri: STAGE_URI },
      'com.google.antigravity/ui': {
        entrypoints: [
          { type: 'aux_pane', title: 'Orca Stage' },
          { type: 'global', title: 'Orca Stage' },
        ],
      },
    },
  },
  {
    name: 'stage_poll',
    title: 'Poll Orca Stage',
    description: 'App-only polling tool returning the current live Atomic Orbital Observatory (Orca Stage) snapshot.',
    inputSchema: {
      type: 'object',
      properties: { flowId: { type: 'string' } },
    },
    _meta: { ui: { visibility: ['app'] } },
  },
  {
    name: 'stage_inspect',
    title: 'Inspect Worker',
    description: 'App-only tool returning sanitized recent transcript steps for one worker.',
    inputSchema: {
      type: 'object',
      properties: {
        workerId: { type: 'string' },
        flowId: { type: 'string' },
      },
      required: ['workerId'],
    },
    _meta: { ui: { visibility: ['app'] } },
  },
  {
    name: 'stage_action',
    title: 'Stage Action',
    description: 'App-only tool for dismissing waits, switching flows, or resetting the Atomic Orbital Observatory (Orca Stage).',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['dismiss_wait', 'reset_flow', 'switch_flow'] },
        workerId: { type: 'string' },
        flowId: { type: 'string' },
      },
      required: ['action'],
    },
    _meta: { ui: { visibility: ['app'] } },
  },
];

async function handleToolCall(name, args = {}) {
  const stateDir = resolveStateDir();
  const now = Date.now();

  if (name === 'score') {
    const flowId = activeFlowId(stateDir);
    const scorePath = join(stateDir, 'scores', `${flowId}.json`);
    if (hasScoreFields(args)) {
      const prev = readJsonSafe(scorePath, null);
      const { score } = mergeScore(prev, args, now);
      writeJsonAtomic(scorePath, score);
      writeJsonAtomic(join(stateDir, 'active.json'), { flowId, updatedAt: now });
      const snap = enrichSnapshot(await loadStageSnapshot({ flowId, now, stateDir }));
      return {
        content: [
          {
            type: 'text',
            text: `ok: ${score.title} · ${score.phase} · ${score.accepted}/${score.tasks.length} accepted${score.isFinished ? ' · finished' : ''}`,
          },
        ],
        structuredContent: snap,
      };
    }
    const snap = enrichSnapshot(await loadStageSnapshot({ flowId, now, stateDir }));
    return {
      content: [{ type: 'text', text: scoreText(snap.score, snap.stage) }],
      structuredContent: snap,
    };
  }

  if (name === 'stage_poll') {
    const snap = enrichSnapshot(await loadStageSnapshot({ flowId: args.flowId, now, stateDir }));
    return {
      content: [{ type: 'text', text: snap.stage.headline }],
      structuredContent: snap,
    };
  }

  if (name === 'stage_inspect') {
    const rawId = sanitizeId(
      args.workerId === 'main' ? args.flowId || activeFlowId(stateDir) : args.workerId,
    );
    const conv = readJsonSafe(join(stateDir, 'convs', `${rawId}.json`), {});
    const appBase = process.env.ANTIGRAVITY_APP_DATA_DIR || join(homedir(), '.gemini', 'antigravity');
    const tPath =
      conv?.transcriptPath || join(appBase, 'brain', rawId, '.system_generated', 'logs', 'transcript.jsonl');
    const tr = summarizeTranscript(tPath, { maxTimeline: 16 });
    const detail = {
      workerId: args.workerId,
      rawId,
      conversationUri: /^[0-9a-f-]{8,}$/i.test(rawId) ? `conversation://${rawId}` : null,
      model: conv?.model || tr?.model || null,
      tokens: tr?.tokens || null,
      error: tr?.error || conv?.error || null,
      timeline: tr?.timeline || [],
    };
    return {
      content: [{ type: 'text', text: `Inspected ${rawId} (${detail.timeline.length} steps)` }],
      structuredContent: detail,
    };
  }

  if (name === 'stage_action') {
    const flowId = sanitizeId(args.flowId || activeFlowId(stateDir));
    if (args.action === 'dismiss_wait' && args.workerId) {
      const dPath = join(stateDir, 'dismissed.json');
      const dismissed = readJsonSafe(dPath, {});
      dismissed[sanitizeId(args.workerId)] = now;
      writeJsonAtomic(dPath, dismissed);
    } else if (args.action === 'reset_flow') {
      writeJsonAtomic(join(stateDir, 'scores', `${flowId}.json`), null);
    } else if (args.action === 'switch_flow' && args.flowId) {
      writeJsonAtomic(join(stateDir, 'active.json'), { flowId: sanitizeId(args.flowId), updatedAt: now });
    }
    const snap = enrichSnapshot(await loadStageSnapshot({ flowId, now, stateDir }));
    return {
      content: [{ type: 'text', text: `Action ${args.action} applied.` }],
      structuredContent: snap,
    };
  }

  throw new Error(`Unknown tool: ${name}`);
}

function send(msg) {
  process.stdout.write(`${JSON.stringify(msg)}\n`);
}

async function handleRequest(msg) {
  const { id, method, params } = msg;
  const reply = result => {
    if (id !== undefined) send({ jsonrpc: '2.0', id, result });
  };
  const replyError = (code, message) => {
    if (id !== undefined) send({ jsonrpc: '2.0', id, error: { code, message } });
  };

  try {
    if (method === 'initialize') {
      return reply({
        protocolVersion: params?.protocolVersion || '2025-03-26',
        capabilities: { tools: {}, resources: {} },
        serverInfo: { name: 'atomic-orca-cat-stage', version: '0.3.0' },
      });
    }
    if (method === 'notifications/initialized') return;
    if (method === 'ping') return reply({});
    if (method === 'tools/list') return reply({ tools: TOOLS });
    if (method === 'tools/call') {
      const res = await handleToolCall(params?.name, params?.arguments || {});
      return reply(res);
    }
    if (method === 'resources/list') {
      return reply({
        resources: [
          {
            uri: STAGE_URI,
            name: 'Orca Stage',
            mimeType: 'text/html;profile=mcp-app',
            _meta: { ui: { prefersBorder: false, csp: {} } },
          },
        ],
      });
    }
    if (method === 'resources/read') {
      if (params?.uri !== STAGE_URI) return replyError(-32002, `Resource not found: ${params?.uri}`);
      return reply({
        contents: [
          {
            uri: STAGE_URI,
            mimeType: 'text/html;profile=mcp-app',
            text: readStageHtml(),
            _meta: { ui: { prefersBorder: false, csp: {} } },
          },
        ],
      });
    }
    if (id !== undefined) return replyError(-32601, `Method not found: ${method}`);
  } catch (err) {
    return replyError(-32603, err?.message || 'Internal server error');
  }
}

const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', line => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    const msg = JSON.parse(trimmed);
    void handleRequest(msg);
  } catch {
    // Ignore malformed JSON lines
  }
});
