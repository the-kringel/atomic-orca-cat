// Shared state management for atomic-orca-cat.
// Pure Node built-ins; Windows-safe atomic writes; merges score, hooks, transcripts, and ConversationService.

import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { CAST, effortOfModel } from './cast.mjs';
import { buildStage } from './stage.mjs';
import { summarizeTranscript } from './transcript.mjs';

const MAX_TASKS = 200;
const MAX_TITLE = 120;
const PENDING_WAIT_MS = 6000;
const PRUNE_INTERVAL_MS = 5 * 60 * 1000;
const DEFAULT_TTL_MS = 24 * 3600 * 1000;
const PENDING_TTL_MS = 3600 * 1000;
const PHASES = ['plan', 'design', 'play', 'review', 'close'];
const KINDS = ['subagent', 'conversation', 'painter'];
const SCORE_FIELDS = ['title', 'phase', 'tasks', 'accepted', 'finished'];

let lastPruneAt = 0;

export function pruneStaleState(stateDir = resolveStateDir(), now = Date.now(), ttlMs = DEFAULT_TTL_MS) {
  let removed = 0;
  const pruneDir = (sub, maxAge, checkFn) => {
    const dir = join(stateDir, ...sub);
    if (!existsSync(dir)) return;
    for (const f of readdirSync(dir)) {
      if (!f.endsWith('.json')) continue;
      const p = join(dir, f);
      const data = readJsonSafe(p, null);
      if (!data || checkFn(data, now, maxAge)) {
        try { unlinkSync(p); removed++; } catch {}
      }
    }
  };
  pruneDir(['convs'], ttlMs, (d, t, age) => (d.state === 'done' || d.state === 'failed') && t - (d.endedAt || d.lastActiveAt || 0) > age);
  pruneDir(['spawns', 'pending'], PENDING_TTL_MS, (d, t, age) => t - (d.startedAt || 0) > age);
  pruneDir(['spawns', 'children'], ttlMs, (d, t, age) => t - (d.startedAt || 0) > age);
  pruneDir(['spawns', 'killed'], ttlMs, (d, t, age) => t - (d.at || 0) > age);
  return removed;
}

const clip = (s, max) => (s.length > max ? `${s.slice(0, Math.max(1, max - 1))}…` : s);
const str = v => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);

export function resolveStateDir() {
  return process.env.ORCA_CAT_HOME || process.env.PLUGIN_DATA || join(homedir(), '.antigravity-orca-cat');
}

export function sanitizeId(raw) {
  return String(raw || 'default').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 80) || 'default';
}

export function readJsonSafe(filePath, fallback = null) {
  try {
    return JSON.parse(readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

export function writeJsonAtomic(filePath, data) {
  mkdirSync(dirname(filePath), { recursive: true });
  const json = JSON.stringify(data, null, 2);
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  const sleep = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
  try {
    writeFileSync(tmp, json, 'utf8');
    for (let i = 0; ; i++) {
      try {
        renameSync(tmp, filePath);
        return;
      } catch (err) {
        if (i >= 4 || !['EPERM', 'EBUSY', 'EACCES'].includes(err.code)) throw err;
        sleep(20 * (i + 1));
      }
    }
  } catch {
    try { unlinkSync(tmp); } catch {}
    try {
      writeFileSync(filePath, json, 'utf8');
    } catch {
      // Ignore write failures in fail-open telemetry
    }
  }
}

function taskOf(raw) {
  const t = raw && typeof raw === 'object' ? raw : {};
  const title = str(t.title);
  if (!title) return undefined;
  const player = typeof t.player === 'string' && t.player in CAST ? t.player : 'pirate';
  const kind = KINDS.includes(t.kind)
    ? t.kind
    : player === 'painter'
      ? 'painter'
      : 'subagent';
  const after = Array.isArray(t.after)
    ? t.after.filter(n => Number.isInteger(n) && n > 0).slice(0, 20)
    : [];
  return {
    title: clip(title, MAX_TITLE),
    player,
    kind,
    ...(after.length ? { after } : {}),
  };
}

export function mergeScore(prev, input, at = Date.now()) {
  const title = str(input?.title);
  const tasks = Array.isArray(input?.tasks)
    ? input.tasks.slice(0, MAX_TASKS).map(taskOf).filter(Boolean)
    : undefined;
  const isRenamed = Boolean(prev && title !== undefined && clip(title, MAX_TITLE) !== prev.title);
  const isOtherPlan = Boolean(
    prev && tasks !== undefined && !tasks.some(t => prev.tasks.some(p => p.title === t.title)),
  );
  const isNew = !prev || prev.isFinished || (isRenamed && isOtherPlan);

  let s =
    isNew || !prev
      ? {
          title: clip(title ?? 'Flow', MAX_TITLE),
          phase: 'plan',
          tasks: [],
          accepted: 0,
          isFinished: false,
          startedAt: at,
        }
      : { ...prev };

  if (isRenamed && !isNew && title !== undefined) s = { ...s, title: clip(title, MAX_TITLE) };
  if (PHASES.includes(input?.phase)) s = { ...s, phase: input.phase };
  if (tasks) s = { ...s, tasks };
  const accepted = num(input?.accepted);
  if (accepted !== undefined) s = { ...s, accepted: Math.max(0, Math.round(accepted)) };
  if (input?.finished === true) s = { ...s, isFinished: true, phase: 'close' };
  return { score: s, isNew };
}

export function hasScoreFields(input) {
  return SCORE_FIELDS.some(k => input && input[k] !== undefined);
}

const STATE_WORD = {
  planned: 'planned',
  playing: 'playing',
  waiting: 'needs you',
  done: 'done',
  failed: 'failed',
};

export function scoreText(score, stage) {
  if (!score) return 'No flow yet: call score with title, phase and tasks.';
  const head = `${score.title} · ${score.isFinished ? 'finished' : score.phase} · ${score.accepted}/${score.tasks.length} accepted`;
  const lines = score.tasks.map((t, i) => {
    const row = stage?.rows?.find(r => r.taskNo === i + 1);
    return [
      `${i + 1}. ${t.title}`,
      t.player,
      t.kind,
      t.after?.length ? `after ${t.after.join(', ')}` : undefined,
      row ? STATE_WORD[row.state] : 'planned',
    ]
      .filter(Boolean)
      .join(' · ');
  });
  return [head, ...lines].join('\n');
}

export function listFlows(stateDir = resolveStateDir()) {
  const scoresDir = join(stateDir, 'scores');
  const active = readJsonSafe(join(stateDir, 'active.json'), {});
  const out = [];
  if (existsSync(scoresDir)) {
    for (const name of readdirSync(scoresDir)) {
      if (!name.endsWith('.json')) continue;
      const id = name.slice(0, -5);
      const s = readJsonSafe(join(scoresDir, name));
      if (!s) continue;
      out.push({
        id,
        title: s.title || id,
        phase: s.isFinished ? 'finished' : s.phase || 'plan',
        startedAt: s.startedAt || 0,
        isActive: active?.flowId === id,
      });
    }
  }
  out.sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0));
  return out;
}

export function activeFlowId(stateDir = resolveStateDir()) {
  const active = readJsonSafe(join(stateDir, 'active.json'), {});
  if (active?.flowId) return sanitizeId(active.flowId);
  if (process.env.ANTIGRAVITY_CONVERSATION_ID) return sanitizeId(process.env.ANTIGRAVITY_CONVERSATION_ID);
  return 'default';
}

function defaultTranscriptPath(convId, appDataDir) {
  const base =
    appDataDir ||
    process.env.ANTIGRAVITY_APP_DATA_DIR ||
    join(homedir(), '.gemini', 'antigravity');
  return join(base, 'brain', convId, '.system_generated', 'logs', 'transcript.jsonl');
}

async function fetchChildConversations(rootId) {
  const addr = process.env.ANTIGRAVITY_LS_ADDRESS;
  const token = process.env.ANTIGRAVITY_CSRF_TOKEN;
  if (!addr || !token || !rootId) return [];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 800);
  try {
    const res = await fetch(`http://${addr}/product.v1.ConversationService/ListConversations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Connect-Protocol-Version': '1',
        'x-antigravity-csrf-token': token,
      },
      body: JSON.stringify({ parentConversationId: rootId, pageSize: 50 }),
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.conversations) ? data.conversations : [];
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export function loadSpawnsState(stateDir = resolveStateDir()) {
  const legacy = readJsonSafe(join(stateDir, 'spawns.json'), null);
  const byChild = { ...(legacy?.byChild || {}) };
  const killed = { ...(legacy?.killed || {}) };

  const childDir = join(stateDir, 'spawns', 'children');
  if (existsSync(childDir)) {
    for (const f of readdirSync(childDir)) {
      if (!f.endsWith('.json')) continue;
      const data = readJsonSafe(join(childDir, f));
      if (data) byChild[f.slice(0, -5)] = data;
    }
  }
  const killedDir = join(stateDir, 'spawns', 'killed');
  if (existsSync(killedDir)) {
    for (const f of readdirSync(killedDir)) {
      if (!f.endsWith('.json')) continue;
      const data = readJsonSafe(join(killedDir, f));
      if (data) killed[f.slice(0, -5)] = data.at || Date.now();
    }
  }
  return { byChild, killed };
}

export async function loadStageSnapshot({ flowId, now = Date.now(), stateDir = resolveStateDir(), appDataDir } = {}) {
  if (now - lastPruneAt > PRUNE_INTERVAL_MS) {
    lastPruneAt = now;
    try { pruneStaleState(stateDir, now); } catch {}
  }
  const targetFlow = sanitizeId(flowId || activeFlowId(stateDir));
  const score = readJsonSafe(join(stateDir, 'scores', `${targetFlow}.json`), null);
  const convsDir = join(stateDir, 'convs');
  const spawns = loadSpawnsState(stateDir);
  const dismissed = readJsonSafe(join(stateDir, 'dismissed.json'), {});
  const mainSteps = readJsonSafe(join(stateDir, 'steps', `${targetFlow}.json`), []);

  const convRecords = new Map();
  if (existsSync(convsDir)) {
    for (const file of readdirSync(convsDir)) {
      if (!file.endsWith('.json')) continue;
      const c = readJsonSafe(join(convsDir, file));
      if (c && c.id) convRecords.set(c.id, c);
    }
  }

  // Include child conversations from ConversationService if available, and reconcile live runState
  const lsConvs = await fetchChildConversations(targetFlow);
  const lsRunState = new Map();
  for (const lc of lsConvs) {
    if (!lc?.id) continue;
    const runState = lc.state?.runState;
    if (runState) lsRunState.set(lc.id, runState);
    if (convRecords.has(lc.id)) continue;
    const st = runState === 'RUN_STATE_RUNNING' ? 'playing' : 'done';
    convRecords.set(lc.id, {
      id: lc.id,
      kind: 'conversation',
      title: lc.annotations?.title || lc.state?.summary || 'Side conversation',
      state: st,
      parentId: lc.metadata?.parentConversationId || targetFlow,
      startedAt: lc.metadata?.createTime ? Date.parse(lc.metadata.createTime) : now,
      lastActiveAt: lc.state?.updateTime ? Date.parse(lc.state.updateTime) : now,
    });
  }

  // Ensure spawned children without conv file yet still appear
  for (const [childId, sp] of Object.entries(spawns.byChild || {})) {
    if (!convRecords.has(childId)) {
      convRecords.set(childId, {
        id: childId,
        kind: sp.type === 'image-generator' ? 'painter' : 'subagent',
        title: sp.role || sp.type || 'Subagent',
        type: sp.type,
        model: sp.model,
        parentId: sp.parentId,
        startedAt: sp.startedAt || now,
        lastActiveAt: sp.startedAt || now,
        state: 'playing',
      });
    }
  }

  const facts = [];
  for (const [id, rec] of convRecords) {
    const sp = spawns.byChild?.[id];
    const isMain = id === targetFlow;
    const isOurs =
      isMain ||
      sp?.parentId === targetFlow ||
      rec.parentId === targetFlow ||
      (rec.rootId && rec.rootId === targetFlow);

    // If no flow is pinned yet, show any recent conversations; if flow is pinned, keep ours or live
    if (!isOurs && score?.startedAt && (rec.lastActiveAt || 0) < score.startedAt) continue;

    const tPath = rec.transcriptPath || defaultTranscriptPath(id, appDataDir);
    const tr = summarizeTranscript(tPath);

    const model = rec.model || sp?.model || tr?.model;
    const effort = rec.effort || effortOfModel(model);
    const type = rec.type || sp?.type;
    const kind =
      rec.kind || (type === 'image-generator' ? 'painter' : 'subagent');

    let state = rec.state || 'playing';
    let waitingFor = rec.waitingFor;
    const isKilled = Boolean(spawns.killed?.[id]);
    const liveRun = lsRunState.get(id);

    if (isKilled && state !== 'done' && state !== 'failed') {
      state = 'done';
    } else if (state === 'playing' && ((liveRun && liveRun !== 'RUN_STATE_RUNNING') || tr?.ended)) {
      state = 'done';
    }
    if (tr?.error && (tr.ended || state === 'failed')) {
      state = 'failed';
    } else if (tr?.asksUser && !isKilled && !dismissed[id]) {
      state = 'waiting';
      waitingFor = tr.asksUser;
    } else if (rec.pendingTool && !dismissed[id]) {
      const pt = rec.pendingTool;
      if (pt.name === 'ask_question' || pt.name === 'exit_plan_mode') {
        state = 'waiting';
        waitingFor = pt.summary || (pt.name === 'ask_question' ? 'a question' : 'plan approval');
      } else if (
        ['run_command', 'edit_file', 'write_file'].includes(pt.name) &&
        now - (pt.startedAt || now) > PENDING_WAIT_MS &&
        (!tr?.mtime || tr.mtime <= pt.startedAt)
      ) {
        state = 'waiting';
        waitingFor = pt.summary || `approval for ${pt.name}`;
      }
    }

    // For main session, only surface a row if it is actively waiting
    if (isMain && state !== 'waiting') continue;

    facts.push({
      id: isMain ? 'main' : id,
      rawId: id,
      kind: isMain ? 'conversation' : kind,
      title: isMain ? 'Main session' : clip(sp?.role || rec.title || type || 'Subagent', MAX_TITLE),
      model,
      effort,
      type,
      state,
      doing: tr?.doing || rec.doing,
      waitingFor,
      parentId: isMain || sp?.parentId === targetFlow ? undefined : sp?.parentId || rec.parentId,
      startedAt: rec.startedAt || sp?.startedAt || now,
      endedAt:
        state === 'done' || state === 'failed'
          ? rec.endedAt || tr?.mtime || rec.lastActiveAt || rec.startedAt || now
          : undefined,
      lastActiveAt: Math.max(rec.lastActiveAt || 0, tr?.mtime || 0, rec.startedAt || 0) || now,
      tokens: tr?.tokens,
      error: tr?.error || rec.error,
      isQuotaError: Boolean(tr?.isQuotaError),
      branch: sp?.workspace === 'branch' ? 'branch' : undefined,
    });
  }

  const stage = buildStage({ now, score, facts });
  return {
    flowId: targetFlow,
    flows: listFlows(stateDir),
    score,
    stage,
    mainSteps: Array.isArray(mainSteps) ? mainSteps : [],
    updatedAt: now,
  };
}
