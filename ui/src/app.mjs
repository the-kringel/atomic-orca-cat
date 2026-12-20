import { App, applyDocumentTheme, applyHostStyleVariables } from '@modelcontextprotocol/ext-apps';
import { CAST, modelLabel, nextRung } from '../../lib/cast.mjs';

const STATE_COLOR = {
  planned: '#64748b',
  playing: '#0284c7',
  waiting: '#d97706',
  done: '#059669',
  failed: '#dc2626',
};
const STATE_WORD = {
  planned: 'Planned',
  playing: 'In orbit',
  waiting: 'Needs you',
  done: 'Docked',
  failed: 'Anomaly',
};
const STEP_GLYPH = { done: '☑', in_progress: '▶', pending: '☐', skipped: '↷', failed: '✗' };

const esc = s =>
  String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ageOf = ms => {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.round(s / 60);
  return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`;
};

const fmtTok = t => {
  if (!t) return '';
  const total = (t.input || 0) + (t.output || 0);
  if (!total) return '';
  return total >= 1000 ? `${(total / 1000).toFixed(1)}k tok` : `${total} tok`;
};

const state = {
  snap: null,
  lastRenderKey: '',
  selectedFlowId: null,
  isDoneOpen: false,
  isMainOpen: false,
  compactOrrery: false,
  inspected: null,
  copiedUri: false,
  polling: false,
  pollError: false,
  canMessage: false,
};

const root = document.getElementById('root');
const drawer = document.getElementById('drawer');
const app = new App({ name: 'Atomic Orca Cat Observatory', version: '0.3.0' }, {});

function applyContext(ctx) {
  if (ctx?.theme) {
    applyDocumentTheme(ctx.theme);
    document.documentElement.dataset.theme = ctx.theme;
  }
  if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
}

app.ontoolinput = () => {
  if (!state.snap) root.innerHTML = '<div class="empty">Initializing Atomic Orbital Observatory…</div>';
};

app.ontoolresult = result => {
  if (result?.structuredContent?.stage) {
    state.snap = result.structuredContent;
    state.pollError = false;
    if (!state.selectedFlowId) state.selectedFlowId = state.snap.flowId;
    render();
  }
};

app.onhostcontextchanged = ctx => applyContext(ctx);

function metaLine(r, now) {
  const seat = CAST[r.cast]?.title || CAST[r.cast]?.name || 'Void Corsair';
  const mdl = modelLabel(r.model);
  const age = r.startedAt ? ageOf((r.endedAt ?? now) - r.startedAt) : '';
  const tok = fmtTok(r.tokens);
  return [
    seat,
    mdl,
    r.effort,
    r.isStalled ? 'quiet 10m+' : STATE_WORD[r.state],
    r.branch,
    tok,
    age,
  ]
    .filter(Boolean)
    .join(' · ');
}

function renderRow(r, now, compact = false) {
  const avatarUrl = state.snap?.avatars?.[r.id];
  const art = avatarUrl
    ? `<img src="${esc(avatarUrl)}" alt="${esc(CAST[r.cast]?.name || r.cast)}" />`
    : `<span style="color:${STATE_COLOR[r.state]}">●</span>`;
  const elem = CAST[r.cast]?.element || 'H';
  const prefix = `${r.depth ? '↳ ' : ''}${r.taskNo ? `${r.taskNo}. ` : ''}`;

  let depChip = '';
  if (r.kind === 'planned') {
    depChip =
      r.isReady === false && Array.isArray(r.blockedBy) && r.blockedBy.length
        ? `<span class="badge-blocked">Blocked · after ${esc(r.blockedBy.join(', '))}</span>`
        : `<span class="badge-ready">Ready</span>`;
  }

  const actions =
    r.kind === 'planned'
      ? ''
      : [
          r.state === 'waiting'
            ? `<button class="btn primary" data-act="dismiss" data-id="${esc(r.rawId || r.id)}">Dismiss</button>`
            : '',
          `<button class="btn" data-act="inspect" data-id="${esc(r.rawId || r.id)}" data-title="${esc(r.title)}">Inspect</button>`,
          r.state === 'playing' && state.canMessage && r.id !== 'main'
            ? `<button class="btn ghost" data-act="stop" data-id="${esc(r.rawId || r.id)}" data-title="${esc(r.title)}">Stop</button>`
            : '',
        ].join('');

  return `
    <div class="row ${r.state} ${compact ? 'compact' : ''}">
      <div class="row-art">${art}</div>
      <div class="row-body">
        <div class="row-title-line">
          <span class="elem-tag">${esc(elem)}</span>
          <div class="row-title" title="${esc(r.title)}">${esc(prefix + r.title)}</div>
          ${depChip}
        </div>
        <div class="row-meta">${esc(metaLine(r, now))}</div>
        ${!compact && r.waitingFor ? `<div class="row-wait-msg">Waiting for ${esc(r.waitingFor)}</div>` : ''}
        ${!compact && r.doing && r.state !== 'waiting' ? `<div class="row-doing">${esc(r.doing)}</div>` : ''}
      </div>
      <div class="row-actions">${actions}</div>
    </div>
  `;
}

function renderAlerts(alerts) {
  if (!alerts?.length) return '';
  return `
    <div class="alert-strip" role="alert">
      ${alerts
        .map(r => {
          const next = nextRung(r.cast);
          const nextTitle = next ? CAST[next]?.title || next : '';
          const label = r.isQuotaError ? 'Quota limit hit' : 'Worker failed';
          return `
            <div class="alert-item">
              <div class="alert-msg"><strong>${esc(label)}:</strong> ${esc(r.title)}${r.error ? ` — ${esc(r.error)}` : ''}</div>
              <button class="btn" data-act="inspect" data-id="${esc(r.rawId || r.id)}" data-title="${esc(r.title)}">Inspect</button>
              ${
                state.canMessage
                  ? `<button class="btn" data-act="retry" data-id="${esc(r.rawId || r.id)}" data-title="${esc(r.title)}">Retry</button>`
                  : ''
              }
              ${
                state.canMessage && next
                  ? `<button class="btn primary" data-act="escalate" data-id="${esc(r.rawId || r.id)}" data-title="${esc(r.title)}" data-next="${esc(next)}">Escalate → ${esc(nextTitle)}</button>`
                  : ''
              }
            </div>
          `;
        })
        .join('')}
    </div>
  `;
}

function render(force = false) {
  const snap = state.snap;
  if (!snap) {
    root.innerHTML = '<div class="empty">No active mission yet. Run <code>/orca &lt;task&gt;</code> in chat to launch the Observatory.</div>';
    return;
  }
  const key = JSON.stringify({
    f: snap.flowId,
    sc: snap.score,
    st: snap.stage,
    ms: snap.mainSteps,
    d: state.isDoneOpen,
    m: state.isMainOpen,
    co: state.compactOrrery,
    pe: state.pollError,
  });
  if (!force && key === state.lastRenderKey) return;
  state.lastRenderKey = key;

  const { score, stage, mainSteps = [], flows = [], updatedAt } = snap;
  const now = updatedAt || Date.now();
  const c = stage.counts;
  const phase = score ? (score.isFinished ? 'Finished' : score.phase) : 'Ready';
  const phaseCls = phase === 'Finished' ? 'done' : phase === 'review' ? 'review' : '';
  const tokStr = fmtTok(stage.totalTokens);
  const tally = [
    `${c.playing} in orbit`,
    c.waiting ? `${c.waiting} need you` : '',
    `${c.accepted}/${c.total} accepted`,
    c.failed ? `${c.failed} anomaly` : '',
    tokStr,
  ]
    .filter(Boolean)
    .join(' · ');

  const waiting = stage.rows.filter(r => r.state === 'waiting');
  const playing = stage.rows.filter(r => r.state === 'playing');
  const failed = stage.rows.filter(r => r.state === 'failed');
  const planned = stage.rows.filter(r => r.state === 'planned');
  const done = stage.rows.filter(r => r.state === 'done');

  const curStep = mainSteps.find(s => s.status === 'in_progress') || mainSteps.find(s => s.status === 'pending');
  const doneSteps = mainSteps.filter(s => s.status === 'done').length;

  root.innerHTML = `
    <div class="stage-wrap">
      <header class="hdr">
        <div class="hdr-top">
          ${snap.conductorAvatar ? `<img class="hdr-cat" src="${esc(snap.conductorAvatar)}" alt="Orca Captain" />` : ''}
          <h1 class="hdr-title">${esc(score?.title || 'Atomic Orbital Observatory')}</h1>
          <span class="chip ${phaseCls}">${esc(phase)}</span>
          ${
            flows.length > 1
              ? `<select class="flow-sel" id="flow-sel">${flows
                  .map(f => `<option value="${esc(f.id)}" ${f.id === snap.flowId ? 'selected' : ''}>${esc(f.title)}</option>`)
                  .join('')}</select>`
              : ''
          }
          <button class="btn ghost" id="toggle-orrery">${state.compactOrrery ? 'Show orrery' : 'Compact'}</button>
          <span class="conn-badge"><span class="conn-dot ${state.pollError ? 'err' : ''}"></span>${state.pollError ? 'Reconnecting' : 'Live'}</span>
        </div>
        ${
          stage.bar.length
            ? `<div class="bar-row"><div class="seg-bar">${stage.bar
                .map(b => `<div class="seg ${b.state}" title="${esc(b.title)}"></div>`)
                .join('')}</div></div>`
            : ''
        }
        <div class="tally">${esc(tally)}</div>
      </header>

      ${!state.compactOrrery && snap.orrerySvg ? `<div class="orrery-box" id="orrery-box">${snap.orrerySvg}</div>` : ''}

      ${renderAlerts(stage.alerts)}

      ${
        mainSteps.length
          ? `<div class="checklist">
              <div class="checklist-top">
                <span style="color:var(--fg-2);font-size:11px">Main session</span>
                <span class="checklist-cur">${curStep ? `▶ ${esc(curStep.title)}` : 'All steps complete'}</span>
                <span style="color:var(--fg-2);font-size:11px;font-variant-numeric:tabular-nums">${doneSteps}/${mainSteps.length}</span>
                <button class="btn ghost" id="toggle-main">${state.isMainOpen ? 'Hide' : 'Show'}</button>
              </div>
              ${
                state.isMainOpen
                  ? `<div class="checklist-items">${mainSteps
                      .map(s => `<div class="${s.status === 'done' ? 'chk-done' : ''}">${STEP_GLYPH[s.status] || '☐'} ${esc(s.title)}</div>`)
                      .join('')}</div>`
                  : ''
              }
            </div>`
          : ''
      }

      ${!stage.rows.length ? '<div class="empty">All orbits clear. Planned tasks and active Gemini subagents appear here automatically.</div>' : ''}

      ${waiting.length ? `<div class="sec-hdr"><span class="sec-dot" style="background:${STATE_COLOR.waiting}"></span>Needs you <span class="sec-cnt">${waiting.length}</span></div><div class="card-list">${waiting.map(r => renderRow(r, now)).join('')}</div>` : ''}
      ${playing.length ? `<div class="sec-hdr"><span class="sec-dot" style="background:${STATE_COLOR.playing}"></span>In orbit <span class="sec-cnt">${playing.length}</span></div><div class="card-list">${playing.map(r => renderRow(r, now)).join('')}</div>` : ''}
      ${failed.length ? `<div class="sec-hdr"><span class="sec-dot" style="background:${STATE_COLOR.failed}"></span>Anomalies <span class="sec-cnt">${failed.length}</span></div><div class="card-list">${failed.map(r => renderRow(r, now)).join('')}</div>` : ''}
      ${planned.length ? `<div class="sec-hdr"><span class="sec-dot" style="background:${STATE_COLOR.planned}"></span>Launch bay <span class="sec-cnt">${planned.length}</span></div><div class="card-list">${planned.map(r => renderRow(r, now, true)).join('')}</div>` : ''}
      ${
        done.length
          ? `<div class="sec-hdr"><span class="sec-dot" style="background:${STATE_COLOR.done}"></span>Docked <span class="sec-cnt">${done.length}</span><button class="btn ghost" id="toggle-done" style="margin-left:auto">${state.isDoneOpen ? 'Hide' : 'Show'}</button></div>` +
            (state.isDoneOpen ? `<div class="card-list">${done.map(r => renderRow(r, now, true)).join('')}</div>` : '')
          : ''
      }
    </div>
  `;

  wireEvents();
}

function renderDrawer() {
  const d = state.inspected;
  if (!d) {
    drawer.classList.remove('open');
    drawer.innerHTML = '';
    return;
  }
  drawer.classList.add('open');
  drawer.innerHTML = `
    <div class="drawer-hdr">
      <strong style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(d.title || d.rawId)}</strong>
      <button class="btn ghost" id="close-drawer">✕</button>
    </div>
    <div class="drawer-meta">
      <span>${esc([modelLabel(d.model), fmtTok(d.tokens)].filter(Boolean).join(' · ') || 'No token stats yet')}</span>
      ${
        d.conversationUri
          ? `<button class="btn ghost" id="copy-uri">${state.copiedUri ? 'Copied' : 'Copy link'}</button>`
          : ''
      }
    </div>
    ${d.error ? `<div class="row waiting"><div class="row-wait-msg">${esc(d.error)}</div></div>` : ''}
    <div class="timeline">
      ${
        d.timeline?.length
          ? d.timeline
              .map(
                t => `<div class="tl-item"><div class="tl-top"><span>#${t.index} ${esc(t.type)}</span><span>${esc(t.status)}</span></div><div>${esc(t.summary)}</div></div>`,
              )
              .join('')
          : '<div class="empty">No transcript steps recorded yet.</div>'
      }
    </div>
    ${
      state.canMessage
        ? `<form class="steer-form" id="steer-form">
            <input class="steer-input" id="steer-input" placeholder="Send steering note via conductor…" />
            <button class="btn primary" type="submit">Steer</button>
          </form>`
        : ''
    }
  `;

  document.getElementById('close-drawer')?.addEventListener('click', () => {
    state.inspected = null;
    state.copiedUri = false;
    renderDrawer();
  });
  document.getElementById('copy-uri')?.addEventListener('click', async () => {
    if (!d.conversationUri) return;
    try {
      await navigator.clipboard.writeText(d.conversationUri);
      state.copiedUri = true;
      renderDrawer();
      setTimeout(() => {
        state.copiedUri = false;
        if (state.inspected) renderDrawer();
      }, 1500);
    } catch {}
  });
  document.getElementById('steer-form')?.addEventListener('submit', async ev => {
    ev.preventDefault();
    const inp = document.getElementById('steer-input');
    const txt = inp?.value?.trim();
    if (!txt) return;
    try {
      await app.sendMessage({
        role: 'user',
        content: [{ type: 'text', text: `Steer worker "${d.title || d.rawId}" (${d.rawId}): ${txt}` }],
      });
      inp.value = '';
    } catch {}
  });
}

async function openInspector(id, title) {
  const res = await app.callServerTool({
    name: 'stage_inspect',
    arguments: { workerId: id, ...(state.selectedFlowId ? { flowId: state.selectedFlowId } : {}) },
  });
  if (res?.structuredContent) {
    state.inspected = { ...res.structuredContent, title: title || id };
    state.copiedUri = false;
    renderDrawer();
  }
}

function wireEvents() {
  document.getElementById('toggle-done')?.addEventListener('click', () => {
    state.isDoneOpen = !state.isDoneOpen;
    render(true);
  });
  document.getElementById('toggle-main')?.addEventListener('click', () => {
    state.isMainOpen = !state.isMainOpen;
    render(true);
  });
  document.getElementById('toggle-orrery')?.addEventListener('click', () => {
    state.compactOrrery = !state.compactOrrery;
    render(true);
  });
  document.getElementById('flow-sel')?.addEventListener('change', async e => {
    state.selectedFlowId = e.target.value;
    const res = await app.callServerTool({
      name: 'stage_action',
      arguments: { action: 'switch_flow', flowId: state.selectedFlowId },
    });
    if (res?.structuredContent?.stage) {
      state.snap = res.structuredContent;
      render(true);
    }
  });
  document.getElementById('orrery-box')?.querySelectorAll('[data-worker-id]').forEach(node => {
    node.addEventListener('click', () => {
      const id = node.getAttribute('data-worker-id');
      const row = state.snap?.stage?.rows?.find(r => (r.rawId || r.id) === id);
      if (id) void openInspector(id, row?.title || id);
    });
  });
  root.querySelectorAll('[data-act]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const act = btn.dataset.act;
      const id = btn.dataset.id;
      const title = btn.dataset.title;
      if (act === 'inspect') {
        await openInspector(id, title);
      } else if (act === 'dismiss') {
        const res = await app.callServerTool({
          name: 'stage_action',
          arguments: { action: 'dismiss_wait', workerId: id, flowId: state.selectedFlowId },
        });
        if (res?.structuredContent?.stage) {
          state.snap = res.structuredContent;
          render(true);
        }
      } else if (act === 'stop' && state.canMessage) {
        await app.sendMessage({
          role: 'user',
          content: [{ type: 'text', text: `Stop worker "${title}" (${id}) if it is still running.` }],
        });
      } else if (act === 'retry' && state.canMessage) {
        await app.sendMessage({
          role: 'user',
          content: [{ type: 'text', text: `Retry failed task "${title}" (${id}) after reviewing its error.` }],
        });
      } else if (act === 'escalate' && state.canMessage && btn.dataset.next) {
        await app.sendMessage({
          role: 'user',
          content: [
            {
              type: 'text',
              text: `Escalate task "${title}" one rung up to seat \`${btn.dataset.next}\` with a defect brief.`,
            },
          ],
        });
      }
    });
  });
}

function nextPollDelayMs() {
  if (document.hidden) return 12000;
  const c = state.snap?.stage?.counts;
  if (!c || state.snap?.score?.isFinished || (c.playing === 0 && c.waiting === 0)) return 6000;
  return 1500;
}

async function pollLoop() {
  if (!state.polling) {
    state.polling = true;
    try {
      const res = await app.callServerTool({
        name: 'stage_poll',
        arguments: state.selectedFlowId ? { flowId: state.selectedFlowId } : {},
      });
      if (res?.structuredContent?.stage) {
        state.snap = res.structuredContent;
        state.pollError = false;
        render();
      }
      if (state.inspected?.rawId) {
        const det = await app.callServerTool({
          name: 'stage_inspect',
          arguments: {
            workerId: state.inspected.rawId,
            ...(state.selectedFlowId ? { flowId: state.selectedFlowId } : {}),
          },
        });
        if (det?.structuredContent) {
          state.inspected = { ...det.structuredContent, title: state.inspected.title };
          renderDrawer();
        }
      }
    } catch {
      state.pollError = true;
      render();
    } finally {
      state.polling = false;
    }
  }
  setTimeout(pollLoop, nextPollDelayMs());
}

async function boot() {
  await app.connect();
  const ctx = app.getHostContext();
  applyContext(ctx);
  state.canMessage = Boolean(app.getHostCapabilities()?.message);
  void pollLoop();
}

void boot();
