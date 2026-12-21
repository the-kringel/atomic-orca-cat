// Incremental byte-offset cursor reader for Antigravity conversation transcripts:
//   <appData>/brain/<convId>/.system_generated/logs/transcript.jsonl
// Pure Node built-ins; read-only; computes exact cumulative token totals across arbitrarily large transcripts.

import { closeSync, existsSync, fstatSync, openSync, readSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';

const CHUNK_BYTES = 64 * 1024;
const MAX_CACHE_ENTRIES = 256;
const MAX_TIMELINE_STORED = 24;
const QUOTA_RE = /RESOURCE_EXHAUSTED|quota|\b429\b|exhausted your capacity|rate.?limit/i;

const cursorCache = new Map();

export function clearTranscriptCache() {
  cursorCache.clear();
}

function unquote(v) {
  if (typeof v !== 'string') return v == null ? '' : String(v);
  const s = v.trim();
  if (s.length >= 2 && s.startsWith('"') && s.endsWith('"')) {
    try {
      return String(JSON.parse(s));
    } catch {
      return s.slice(1, -1);
    }
  }
  return s;
}

function oneLine(s, maxLen = 88) {
  const out = String(s || '')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  return out.length > maxLen ? `${out.slice(0, maxLen - 1).trimEnd()}…` : out;
}

function describeToolCall(tc) {
  const name = tc?.name || '';
  if (!name) return '';
  const args = tc.args && typeof tc.args === 'object' ? tc.args : {};
  const summary = unquote(args.toolSummary) || unquote(args.toolAction);
  if (summary) return oneLine(summary);
  const path = unquote(args.Path || args.AbsolutePath || args.TargetFile);
  if (path) {
    const verb = { read_file: 'Read', write_file: 'Write', edit_file: 'Edit' }[name];
    if (verb) return `${verb} ${basename(path)}`;
  }
  if (name === 'run_command' && args.CommandLine) {
    const cmd = oneLine(unquote(args.CommandLine), 48);
    return `Run ${cmd}`;
  }
  if (name === 'search_web' && args.query) return oneLine(`Search ${unquote(args.query)}`, 60);
  return name;
}

function thinkingHeading(thinking) {
  if (typeof thinking !== 'string') return '';
  const hs = [...thinking.matchAll(/(?:^|\n)\s*\*\*([^*\n]{3,88})\*\*\s*(?=\n|$)/g)];
  return hs.length ? oneLine(hs[hs.length - 1][1]) : '';
}

function isUiOnlySystemMessage(step) {
  return (
    step.type === 'SYSTEM_MESSAGE' &&
    step.source === 'SYSTEM_SDK' &&
    step.status === 'DONE' &&
    !step.error &&
    (step.content === undefined || step.content === null || step.content === '') &&
    (!Array.isArray(step.media) || step.media.length === 0)
  );
}

function replyAsksUser(text) {
  if (!text || typeof text !== 'string') return '';
  const trimmed = text.trim();
  if (!trimmed.endsWith('?')) return '';
  const lastLine = trimmed.split(/\r?\n/).pop() || trimmed;
  return oneLine(lastLine, 96);
}

export function resolveCompactTranscriptPath(filePath) {
  if (!filePath || typeof filePath !== 'string') return filePath;
  if (basename(filePath) === 'transcript_full.jsonl') {
    const compact = join(dirname(filePath), 'transcript.jsonl');
    if (existsSync(compact)) return compact;
  }
  return filePath;
}

export function isSafeTranscriptPath(filePath, appDataDir) {
  if (!filePath || typeof filePath !== 'string') return false;
  if (process.env.ORCA_CAT_HOME) return true; // Test isolation mode
  const norm = resolve(filePath).toLowerCase();
  const brainRoot = resolve(appDataDir || process.env.ANTIGRAVITY_APP_DATA_DIR || '', 'brain').toLowerCase();
  return norm.startsWith(brainRoot) && norm.endsWith('.jsonl');
}

function freshAcc(ino, size, mtime) {
  return {
    ino,
    size,
    offset: 0,
    remainder: '',
    mtime,
    model: undefined,
    stepCount: 0,
    tokens: { input: 0, output: 0, cacheRead: 0 },
    doing: '',
    lastNonUi: null,
    timeline: [],
  };
}

function foldLine(acc, line) {
  let s;
  try {
    s = JSON.parse(line);
  } catch {
    return;
  }
  if (!s || typeof s !== 'object') return;
  acc.stepCount = Math.max(acc.stepCount + 1, Number.isFinite(s.step_index) ? s.step_index + 1 : acc.stepCount + 1);

  if (s.type === 'PLANNER_RESPONSE') {
    if (typeof s.model === 'string' && s.model) acc.model = s.model;
    acc.tokens.input += Number(s.input_tokens) || 0;
    acc.tokens.output += Number(s.output_tokens) || 0;
    acc.tokens.cacheRead += Number(s.cache_read_tokens) || 0;
  }

  if (isUiOnlySystemMessage(s)) return;
  acc.lastNonUi = s;

  let summary = '';
  if (s.type === 'USER_INPUT') {
    acc.doing = '';
    summary = 'Prompt received';
  } else if (s.type === 'PLANNER_RESPONSE') {
    const calls = Array.isArray(s.tool_calls) ? s.tool_calls : [];
    const labels = calls.map(describeToolCall).filter(Boolean);
    const heading = thinkingHeading(s.thinking);
    if (labels.length) acc.doing = labels[labels.length - 1];
    else if (heading) acc.doing = heading;
    summary = labels.length ? labels.join(', ') : heading || 'Reasoning';
  } else if (s.type === 'ERROR_MESSAGE' || s.status === 'ERROR') {
    summary = oneLine(s.error || 'Tool or model error', 96);
  } else if (s.type === 'GENERIC') {
    summary = s.status === 'RUNNING' ? 'Tool running' : s.status === 'ERROR' ? 'Tool failed' : 'Tool completed';
  } else {
    summary = s.type || 'Step';
  }

  acc.timeline.push({
    index: s.step_index ?? acc.timeline.length,
    type: s.type || 'STEP',
    status: s.status || 'DONE',
    summary: oneLine(summary, 96),
    at: s.created_at || null,
  });
  if (acc.timeline.length > MAX_TIMELINE_STORED) {
    acc.timeline.splice(0, acc.timeline.length - MAX_TIMELINE_STORED);
  }
}

function readIncremental(filePath) {
  let fd = -1;
  try {
    fd = openSync(filePath, 'r');
    const st = fstatSync(fd);
    let acc = cursorCache.get(filePath);
    if (!acc || acc.ino !== st.ino || st.size < acc.size) {
      acc = freshAcc(st.ino, st.size, st.mtimeMs);
    } else if (acc.size === st.size && acc.mtime === st.mtimeMs) {
      return acc;
    }

    const buf = Buffer.allocUnsafe(CHUNK_BYTES);
    let pos = acc.offset;
    let carry = acc.remainder;
    while (pos < st.size) {
      const toRead = Math.min(CHUNK_BYTES, st.size - pos);
      const n = readSync(fd, buf, 0, toRead, pos);
      if (n <= 0) break;
      pos += n;
      carry += buf.subarray(0, n).toString('utf8');
      let nl;
      while ((nl = carry.indexOf('\n')) >= 0) {
        const line = carry.slice(0, nl).trim();
        carry = carry.slice(nl + 1);
        if (line) foldLine(acc, line);
      }
    }

    // If trailing text is a complete JSON object without newline, fold it on a shadow view
    acc.offset = pos;
    acc.size = st.size;
    acc.mtime = st.mtimeMs;
    acc.remainder = carry;

    cursorCache.delete(filePath);
    cursorCache.set(filePath, acc);
    if (cursorCache.size > MAX_CACHE_ENTRIES) {
      cursorCache.delete(cursorCache.keys().next().value);
    }
    return acc;
  } catch {
    return null;
  } finally {
    if (fd >= 0) try { closeSync(fd); } catch {}
  }
}

export function summarizeTranscript(filePath, { maxTimeline = 16 } = {}) {
  const target = resolveCompactTranscriptPath(filePath);
  const acc = readIncremental(target);
  if (!acc) return null;

  // Handle a final complete JSON line without trailing newline without mutating cursor
  let lastNonUi = acc.lastNonUi;
  let doing = acc.doing;
  let model = acc.model;
  let stepCount = acc.stepCount;
  const tokens = { ...acc.tokens };
  let timeline = acc.timeline;
  if (acc.remainder.trim()) {
    const shadow = {
      ...acc,
      tokens: { ...acc.tokens },
      timeline: [...acc.timeline],
    };
    foldLine(shadow, acc.remainder.trim());
    lastNonUi = shadow.lastNonUi;
    doing = shadow.doing;
    model = shadow.model;
    stepCount = shadow.stepCount;
    Object.assign(tokens, shadow.tokens);
    timeline = shadow.timeline;
  }

  const error =
    lastNonUi && (lastNonUi.status === 'ERROR' || lastNonUi.type === 'ERROR_MESSAGE' || lastNonUi.error)
      ? oneLine(lastNonUi.error || lastNonUi.content || 'Step failed', 180)
      : '';
  const isQuotaError = Boolean(error && QUOTA_RE.test(error));
  const ended = Boolean(
    lastNonUi &&
      lastNonUi.status === 'DONE' &&
      ((lastNonUi.type === 'PLANNER_RESPONSE' &&
        (!Array.isArray(lastNonUi.tool_calls) || lastNonUi.tool_calls.length === 0)) ||
        (lastNonUi.type === 'GENERIC' && acc.doing === 'send_message')),
  );
  const asksUser = ended && typeof lastNonUi.content === 'string' ? replyAsksUser(lastNonUi.content) : '';

  return {
    model,
    stepCount,
    doing,
    tokens,
    error,
    isQuotaError,
    ended,
    asksUser,
    mtime: acc.mtime,
    timeline: timeline.slice(-maxTimeline),
  };
}
