#!/usr/bin/env node
// Synchronous Antigravity lifecycle hook for atomic-orca-cat.
//
// CRITICAL CONTRACTS:
// 1. PreToolUse MUST NEVER write to stdout (even "{}" means DENY in Antigravity).
// 2. Non-PreToolUse known events write "{}" to stdout; unknown events write nothing.
// 3. Always fail open (exit 0) with a watchdog well under the 5s hooks.json timeout.
// 4. Never persist user prompts (lastUserInput, Prompt) or secrets.

import { existsSync, readFileSync, unlinkSync } from 'node:fs';
import { basename, join } from 'node:path';
import { readJsonSafe, resolveStateDir, sanitizeId, writeJsonAtomic } from '../lib/state.mjs';

const VALID_EVENTS = new Set([
  'SessionStart',
  'PreInvocation',
  'PostInvocation',
  'PreToolUse',
  'PostToolUse',
  'Stop',
]);

const watchdog = setTimeout(() => process.exit(0), 2000);
if (typeof watchdog.unref === 'function') watchdog.unref();

function safeToolSummary(toolName, args) {
  if (!args || typeof args !== 'object') return toolName;
  if (typeof args.toolSummary === 'string' && args.toolSummary.trim()) {
    return args.toolSummary.trim().slice(0, 64);
  }
  const p = args.Path || args.AbsolutePath || args.TargetFile;
  if (typeof p === 'string' && p.trim()) return `${toolName}: ${basename(p.trim())}`;
  if (toolName === 'run_command' && typeof args.CommandLine === 'string') {
    const firstWord = args.CommandLine.trim().split(/\s+/)[0] || 'command';
    return `run_command: ${firstWord.slice(0, 32)}`;
  }
  return toolName;
}

function extractSpawnConvId(payload, parentId) {
  const candidates = [payload.result, payload.toolResult, payload.output];
  for (const raw of candidates) {
    if (!raw) continue;
    const text = typeof raw === 'string' ? raw : JSON.stringify(raw);
    const labeled =
      /(?:conversationId|conversation_id)["'\s:=]+([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i.exec(
        text,
      );
    if (labeled && sanitizeId(labeled[1]) !== parentId) return labeled[1];
    const anyUuid = /\b([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\b/i.exec(text);
    if (anyUuid && sanitizeId(anyUuid[1]) !== parentId) return anyUuid[1];
  }
  return null;
}

function handleEvent(event, payload) {
  const now = Date.now();
  const stateDir = resolveStateDir();
  const rawConv = payload.conversationId || process.env.ANTIGRAVITY_CONVERSATION_ID || 'default';
  const convId = sanitizeId(rawConv);
  const rootEnv = process.env.ANTIGRAVITY_ROOT_CONVERSATION_ID
    ? sanitizeId(process.env.ANTIGRAVITY_ROOT_CONVERSATION_ID)
    : null;

  const childMetaPath = join(stateDir, 'spawns', 'children', `${convId}.json`);
  const childMeta = readJsonSafe(childMetaPath, null);
  const isChild = Boolean(childMeta || (rootEnv && rootEnv !== convId));

  if (!isChild && (event === 'SessionStart' || event === 'PreInvocation')) {
    writeJsonAtomic(join(stateDir, 'active.json'), { flowId: convId, updatedAt: now });
  }

  const convPath = join(stateDir, 'convs', `${convId}.json`);
  const prev = readJsonSafe(convPath, {}) || {};
  const next = {
    id: convId,
    title: childMeta?.role || prev.title || (isChild ? 'Subagent' : 'Main session'),
    model: typeof payload.modelName === 'string' && payload.modelName.trim() ? payload.modelName.trim() : prev.model,
    transcriptPath: typeof payload.transcriptPath === 'string' ? payload.transcriptPath : prev.transcriptPath,
    startedAt: prev.startedAt || now,
    lastActiveAt: now,
    state: prev.state || 'playing',
    ...(prev.pendingTool ? { pendingTool: prev.pendingTool } : {}),
  };

  if (event === 'SessionStart') {
    next.state = prev.state || 'playing';
  } else if (event === 'PreInvocation' || event === 'PostInvocation') {
    next.state = 'playing';
    delete next.pendingTool;
    delete next.waitingFor;
  } else if (event === 'PreToolUse') {
    const tc = payload.toolCall && typeof payload.toolCall === 'object' ? payload.toolCall : {};
    const toolName = String(tc.name || '');
    const args = tc.args && typeof tc.args === 'object' ? tc.args : {};
    next.state = 'playing';
    next.doing = safeToolSummary(toolName, args);
    next.pendingTool = {
      id: tc.id || undefined,
      name: toolName,
      summary: safeToolSummary(toolName, args),
      startedAt: now,
    };

    if (toolName === 'update_steps' && Array.isArray(args.steps)) {
      const cleanSteps = args.steps.slice(0, 50).map(s => ({
        title: String(s?.title || '').slice(0, 120),
        status: String(s?.status || 'pending'),
      }));
      writeJsonAtomic(join(stateDir, 'steps', `${convId}.json`), cleanSteps);
    }

    if (toolName === 'invoke_subagent' && tc.id) {
      const pendPath = join(stateDir, 'spawns', 'pending', `${sanitizeId(tc.id)}.json`);
      writeJsonAtomic(pendPath, {
        parentId: convId,
        role: typeof args.Role === 'string' ? args.Role.trim().slice(0, 120) : undefined,
        type: typeof args.TypeName === 'string' ? args.TypeName.trim() : 'self',
        model: typeof args.Model === 'string' ? args.Model.trim() : undefined,
        workspace: typeof args.Workspace === 'string' ? args.Workspace.trim() : 'inherit',
        startedAt: now,
      });
    }

    if (toolName === 'manage_subagents' && args.Action === 'kill' && Array.isArray(args.ConversationIds)) {
      for (const cid of args.ConversationIds) {
        writeJsonAtomic(join(stateDir, 'spawns', 'killed', `${sanitizeId(cid)}.json`), { at: now });
      }
    }
  } else if (event === 'PostToolUse') {
    const tc = payload.toolCall && typeof payload.toolCall === 'object' ? payload.toolCall : {};
    const toolName = String(tc.name || '');
    if (!next.pendingTool?.id || !tc.id || next.pendingTool.id === tc.id) {
      delete next.pendingTool;
      delete next.waitingFor;
    }
    next.state = payload.error ? 'failed' : 'playing';
    if (payload.error) next.error = String(payload.error).slice(0, 200);

    if (toolName === 'invoke_subagent') {
      const pendPath = tc.id ? join(stateDir, 'spawns', 'pending', `${sanitizeId(tc.id)}.json`) : null;
      const pending = pendPath && existsSync(pendPath) ? readJsonSafe(pendPath, null) : null;
      if (pendPath && existsSync(pendPath)) {
        try { unlinkSync(pendPath); } catch {}
      }
      const childId = extractSpawnConvId(payload, convId);
      if (childId) {
        writeJsonAtomic(
          join(stateDir, 'spawns', 'children', `${sanitizeId(childId)}.json`),
          pending || { parentId: convId, startedAt: now },
        );
      }
    }
  } else if (event === 'Stop') {
    delete next.pendingTool;
    const reason = String(payload.terminationReason || '');
    if (reason === 'ERROR' || payload.error) {
      next.state = 'failed';
      next.error = String(payload.error || reason).slice(0, 200);
      next.endedAt = now;
    } else if (payload.fullyIdle === false) {
      next.state = 'playing';
    } else {
      next.state = 'done';
      next.endedAt = now;
    }
  }

  writeJsonAtomic(convPath, next);
}

function main() {
  const argvEvent = process.argv[2] && VALID_EVENTS.has(process.argv[2]) ? process.argv[2] : null;
  let event = argvEvent;
  try {
    const raw = readFileSync(0, 'utf8');
    const payload = raw.trim() ? JSON.parse(raw) : {};
    if (payload && typeof payload === 'object') {
      if (!event && VALID_EVENTS.has(payload.hookEventName)) {
        event = payload.hookEventName;
      }
      if (event) handleEvent(event, payload);
    }
  } catch {
    // Fail open: never block Antigravity
  } finally {
    clearTimeout(watchdog);
  }

  if (event && event !== 'PreToolUse') {
    process.stdout.write('{}');
  }
}

main();
