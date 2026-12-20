#!/usr/bin/env node
// PreInvocation hook: when the user's own typed message says "ship it", inject a system
// reminder to follow skills/ship-it/SKILL.md without pausing for intermediate approvals.
// Only adds context on invocationNum === 0 for top-level conversations; never persists
// prompts to disk; never grants tool permissions; always fails open (exit 0).

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { resolveStateDir, sanitizeId } from '../lib/state.mjs';

const watchdog = setTimeout(() => {
  process.stdout.write('{}');
  process.exit(0);
}, 2000);
if (typeof watchdog.unref === 'function') watchdog.unref();

const SHIP = /\bship[\s-]+(it|this|that)\b/i;
const NOT_NOW =
  /\b(don'?t|do not|never|not)\s+(yet\s+|just\s+|actually\s+|to\s+)?ship[\s-]+(it|this|that)\b/i;

function isChildConversation(convId) {
  if (!convId) return false;
  const stateDir = resolveStateDir();
  return existsSync(join(stateDir, 'spawns', 'children', `${sanitizeId(convId)}.json`));
}

function shouldTrigger(prompt) {
  const own = String(prompt ?? '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/<([a-z][\w-]*)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/```[\s\S]*?(```|$)/g, ' ')
    .replace(/`[^`\n]*`/g, ' ')
    .replace(/^\s*>.*$/gm, ' ');
  return SHIP.test(own) && !NOT_NOW.test(own);
}

function main() {
  let out = {};
  try {
    const raw = readFileSync(0, 'utf8');
    const payload = raw.trim() ? JSON.parse(raw) : {};
    if (
      payload &&
      typeof payload === 'object' &&
      payload.invocationNum === 0 &&
      !isChildConversation(payload.conversationId) &&
      shouldTrigger(payload.lastUserInput)
    ) {
      out = {
        injectSteps: [
          {
            systemMessage: {
              systemMessage:
                'The user\'s message contains "ship it". If it tells you to ship work in a git repository now, ' +
                'read and follow the ship-it skill (skills/ship-it/SKILL.md): by the user\'s standing rule those ' +
                'words approve commit, push, pull request, merge to the default branch, deploy, and live verification ' +
                'for this work, so carry the full chain through without asking between steps. Finish any other work ' +
                'the message asks for first. If it is a question, a condition not yet met, or only discusses the ' +
                'phrase, ignore this notice and answer normally.',
            },
          },
        ],
      };
    }
  } catch {
    out = {};
  } finally {
    clearTimeout(watchdog);
  }
  process.stdout.write(JSON.stringify(out));
}

main();
