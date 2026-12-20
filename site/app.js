// Atomic Orca Cat GitHub Pages interactivity:
// - 2-state color-scheme toggle (reverts to system default when matching OS)
// - Interactive Bohr-orbit Atomic Orbital Observatory preview with clickable pods
// - Shell-filtered Periodic Table Crew grid
// - Accessible Install tabs (hidden="until-found" + beforematch + arrow keys)

const CREW = [
  {
    id: 'orca',
    element: 'Ω',
    title: 'Orca Captain',
    seat: 'Main session',
    model: 'User selected',
    shell: 0,
    color: '#22d3ee',
    role: 'Conductor: plans tasks, owns design, writes 150–400 word briefs, reviews diffs adversarially, and closes the flow.',
  },
  {
    id: 'racer',
    element: 'He',
    title: 'Helium Comet',
    seat: 'racer',
    model: 'Gemini Helium (Low)',
    shell: 1,
    color: '#1d9e75',
    role: 'Mechanical edits, renames, config updates, boilerplate, and running builds or test commands.',
  },
  {
    id: 'spark',
    element: 'Ne·1',
    title: 'Neon Spark',
    seat: 'spark',
    model: 'Gemini Neon (Low)',
    shell: 1,
    color: '#84cc16',
    role: 'Fast Neon reasoning for small isolated features, targeted fixes, and quick second-opinion reviews.',
  },
  {
    id: 'chef',
    element: 'Ne·2',
    title: 'Plasma Chef',
    seat: 'chef',
    model: 'Gemini Neon (Medium)',
    shell: 2,
    color: '#378add',
    role: 'Default seat for standard features, known-cause bugs, and independent tester briefs.',
  },
  {
    id: 'engineer',
    element: 'Ne·3',
    title: 'Quantum Engineer',
    seat: 'engineer',
    model: 'Gemini Neon (High)',
    shell: 2,
    color: '#d97706',
    role: '5 named triggers only: invariants, concurrency, multi-module refactors, security/data-loss, unclear-cause bugs.',
  },
  {
    id: 'detective',
    element: 'Ne·4',
    title: 'Nebula Detective',
    seat: 'detective',
    model: 'Gemini Neon (XHigh)',
    shell: 2,
    color: '#ea580c',
    role: 'Exception seat for messy architecture or root causes that survived the Engineer.',
  },
  {
    id: 'astronaut',
    element: 'C',
    title: 'Carbon Voyager',
    seat: 'astronaut',
    model: 'Gemini Carbon (High)',
    shell: 3,
    color: '#a855f7',
    role: 'Top exception seat for very complex logic that survived the Detective, or delegated design features.',
  },
  {
    id: 'painter',
    element: '🍌',
    title: 'Cat Ross',
    seat: 'image-generator',
    model: 'Nano Banana',
    shell: 3,
    color: '#ec4899',
    role: 'Built-in image generation and editing for icons, sprite sheets, and hero artwork.',
  },
  {
    id: 'pirate',
    element: 'H',
    title: 'Void Corsair',
    seat: 'research / browser',
    model: 'flash / inherit',
    shell: 3,
    color: '#94a3b8',
    role: 'Built-in read-only codebase research, live browser checks, and unplanned helper scouts.',
  },
];

const CREW_BY_ID = Object.fromEntries(CREW.map(c => [c.id, c]));

const SCENARIOS = {
  feature: {
    orcaSprite: 'orca',
    alert: null,
    pods: [
      { id: 'racer', state: 'Done', tokens: '4.1k tok', step: 'Scaffolded route schema and config types' },
      { id: 'chef', state: 'Playing', tokens: '18.4k tok', step: 'Implementing OAuth token refresh handler and unit tests' },
      { id: 'spark', state: 'Playing', tokens: '7.2k tok', step: 'Updating client error boundary and retry copy' },
      { id: 'painter', state: 'Done', tokens: '2.0k tok', step: 'Generated empty-state illustration assets' },
    ],
    defaultSelected: 'chef',
  },
  escalation: {
    orcaSprite: 'orca_alert',
    alert: {
      title: 'Quantum Engineer waiting on race-condition repro',
      detail: 'Two return rounds completed on lock ordering. Escalate one rung to Nebula Detective [Ne·4].',
      escalateTo: 'detective',
    },
    pods: [
      { id: 'engineer', state: 'Waiting', tokens: '34.6k tok', step: 'Isolated deadlocking mutex across worker pool shutdown' },
      { id: 'chef', state: 'Done', tokens: '14.2k tok', step: 'Independent test pass reproduced hang in 3/10 runs' },
      { id: 'pirate', state: 'Playing', tokens: '6.8k tok', step: 'Scanning call sites for shared state writes' },
    ],
    defaultSelected: 'engineer',
  },
  quota: {
    orcaSprite: 'orca_sleep',
    alert: {
      title: 'Plasma Chef hit HTTP 429 quota limit',
      detail: 'Retry on the same seat after cooldown or escalate one rung to Quantum Engineer [Ne·3].',
      escalateTo: 'engineer',
    },
    pods: [
      { id: 'chef', state: 'Failed', tokens: '21.9k tok', step: 'HTTP 429 rate limit while running integration suite' },
      { id: 'racer', state: 'Done', tokens: '3.8k tok', step: 'Lint and typecheck passed cleanly' },
      { id: 'spark', state: 'Playing', tokens: '5.5k tok', step: 'Verifying fallback path when cache is cold' },
    ],
    defaultSelected: 'chef',
  },
  ship: {
    orcaSprite: 'orca_happy',
    alert: null,
    pods: [
      { id: 'racer', state: 'Done', tokens: '5.2k tok', step: 'All 28 tests, UI bundle, and site build passed' },
      { id: 'pirate', state: 'Done', tokens: '4.4k tok', step: 'Verified live GitHub Pages deployment in browser' },
      { id: 'astronaut', state: 'Done', tokens: '12.1k tok', step: 'Final security & secret scan passed with zero findings' },
    ],
    defaultSelected: 'pirate',
  },
};

/* ---------- Theme Toggle (Modern Web Guidance dark-mode-toggle) ---------- */
const metaScheme = document.querySelector('meta[name="color-scheme"]');
const themeBtn = document.getElementById('theme-toggle');

function systemScheme() {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyScheme(value) {
  if (metaScheme) metaScheme.content = value ?? 'light dark';
}

themeBtn?.addEventListener('click', () => {
  let stored = null;
  try { stored = localStorage.getItem('color-scheme'); } catch {}
  const rendered = stored || systemScheme();
  const target = rendered === 'dark' ? 'light' : 'dark';
  if (target === systemScheme()) {
    try { localStorage.removeItem('color-scheme'); } catch {}
    applyScheme('light dark');
  } else {
    try { localStorage.setItem('color-scheme', target); } catch {}
    applyScheme(target);
  }
});

window.addEventListener('storage', e => {
  if (e.key === 'color-scheme') applyScheme(e.newValue ?? 'light dark');
});

/* ---------- Interactive Bohr Orrery Preview ---------- */
let currentScenario = 'feature';
let selectedPodId = SCENARIOS.feature.defaultSelected;

const orreryStage = document.getElementById('orrery-stage');
const obsAlert = document.getElementById('obs-alert');
const obsAlertTitle = document.getElementById('obs-alert-title');
const obsAlertDetail = document.getElementById('obs-alert-detail');
const obsEscalateBtn = document.getElementById('obs-escalate-btn');
const obsInspectAlertBtn = document.getElementById('obs-inspect-alert-btn');

const inspAvatar = document.getElementById('insp-avatar');
const inspElem = document.getElementById('insp-elem');
const inspName = document.getElementById('insp-name');
const inspModel = document.getElementById('insp-model');
const inspStep = document.getElementById('insp-step');
const inspState = document.getElementById('insp-state');
const inspTokens = document.getElementById('insp-tokens');

function updateInspector(pod) {
  const c = CREW_BY_ID[pod.id] || CREW_BY_ID.orca;
  inspAvatar.src = `assets/sprites/${c.id}.webp`;
  inspAvatar.alt = c.title;
  inspElem.textContent = c.element;
  inspElem.style.setProperty('--c', c.color);
  inspName.textContent = c.title;
  inspModel.textContent = `${c.model} · ${c.shell === 0 ? 'Nucleus' : `Shell ${c.shell}`}`;
  inspStep.textContent = pod.step;
  inspState.textContent = pod.state;
  inspTokens.textContent = pod.tokens;
}

function renderOrrery() {
  const sc = SCENARIOS[currentScenario];
  const W = 560;
  const H = 250;
  const cx = W / 2;
  const cy = H / 2;
  const shells = [
    { rx: 88, ry: 48, label: 'He · Ne1' },
    { rx: 146, ry: 78, label: 'Ne2–4' },
    { rx: 204, ry: 102, label: 'C · Recon' },
  ];

  const byShell = new Map([[1, []], [2, []], [3, []]]);
  for (const pod of sc.pods) {
    const sh = Math.max(1, Math.min(3, CREW_BY_ID[pod.id]?.shell || 2));
    byShell.get(sh).push(pod);
  }

  const lines = [
    `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Interactive Bohr orbital diagram of active crew">`,
    `<defs><radialGradient id="nucGlow" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#38bdf8" stop-opacity=".28"/><stop offset="100%" stop-color="#38bdf8" stop-opacity="0"/></radialGradient></defs>`,
    `<rect width="${W}" height="${H}" rx="10" fill="#0b1020"/>`,
  ];

  for (const sh of shells) {
    lines.push(`<ellipse cx="${cx}" cy="${cy}" rx="${sh.rx}" ry="${sh.ry}" fill="none" stroke="#38bdf8" stroke-opacity=".2" stroke-width="1" stroke-dasharray="3 5"/>`);
  }
  lines.push(`<text x="${cx}" y="${cy + 58}" text-anchor="middle" font-family="IBM Plex Mono,monospace" font-size="9" fill="#64748b">He · Ne1</text>`);
  lines.push(`<text x="${cx}" y="${cy + 88}" text-anchor="middle" font-family="IBM Plex Mono,monospace" font-size="9" fill="#64748b">Ne2–4</text>`);
  lines.push(`<text x="${cx}" y="${cy + 114}" text-anchor="middle" font-family="IBM Plex Mono,monospace" font-size="9" fill="#64748b">C · Recon</text>`);

  // Nucleus
  lines.push(`<circle cx="${cx}" cy="${cy}" r="36" fill="url(#nucGlow)"/>`);
  lines.push(`<circle cx="${cx}" cy="${cy}" r="28" fill="#0f172a" stroke="#38bdf8" stroke-width="1.5" stroke-opacity=".8"/>`);
  lines.push(`<image href="assets/sprites/${sc.orcaSprite}.webp" x="${cx - 24}" y="${cy - 24}" width="48" height="48"/>`);

  // Orbiting pods
  for (const [shIdx, pods] of byShell) {
    const sh = shells[shIdx - 1];
    pods.forEach((pod, idx) => {
      const angle = ((idx + 0.35) / pods.length) * Math.PI * 2 - Math.PI / 2 + (shIdx - 1) * 0.65;
      const px = Math.round(cx + Math.cos(angle) * sh.rx);
      const py = Math.round(cy + Math.sin(angle) * sh.ry);
      const c = CREW_BY_ID[pod.id];
      const isAlert = pod.state === 'Waiting' || pod.state === 'Failed';
      const isSel = pod.id === selectedPodId;
      const ring = isAlert ? '#f5a524' : c.color;
      lines.push(`<line x1="${cx}" y1="${cy}" x2="${px}" y2="${py}" stroke="${ring}" stroke-opacity="${isAlert ? '.7' : '.32'}" stroke-width="${isAlert ? '1.6' : '1'}" stroke-dasharray="3 3"/>`);
      lines.push(
        `<g class="orb-pod" tabindex="0" role="button" data-pod-id="${pod.id}" aria-label="Inspect ${c.title}">` +
        `<circle class="pod-ring" cx="${px}" cy="${py}" r="${isSel ? 23 : 21}" fill="#0f172a" stroke="${ring}" stroke-width="${isSel ? 2.4 : 1.5}"/>` +
        `<image href="assets/sprites/${c.id}.webp" x="${px - 17}" y="${py - 17}" width="34" height="34"/>` +
        `<rect x="${px + 8}" y="${py - 24}" width="28" height="14" rx="7" fill="#0f172a" stroke="${ring}" stroke-width="1"/>` +
        `<text x="${px + 22}" y="${py - 14}" text-anchor="middle" font-family="IBM Plex Mono,monospace" font-size="8.5" font-weight="600" fill="${ring}">${c.element}</text>` +
        `</g>`,
      );
    });
  }

  lines.push('</svg>');
  orreryStage.innerHTML = lines.join('');

  for (const el of orreryStage.querySelectorAll('.orb-pod')) {
    const select = () => {
      selectedPodId = el.dataset.podId;
      const pod = sc.pods.find(p => p.id === selectedPodId);
      if (pod) updateInspector(pod);
      renderOrrery();
    };
    el.addEventListener('click', select);
    el.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        select();
      }
    });
  }

  if (sc.alert) {
    obsAlert.hidden = false;
    obsAlertTitle.textContent = sc.alert.title;
    obsAlertDetail.textContent = sc.alert.detail;
    const nextCrew = CREW_BY_ID[sc.alert.escalateTo];
    obsEscalateBtn.textContent = `Escalate → ${nextCrew.title}`;
  } else {
    obsAlert.hidden = true;
  }

  const activePod = sc.pods.find(p => p.id === selectedPodId) || sc.pods[0];
  if (activePod) updateInspector(activePod);
}

for (const btn of document.querySelectorAll('.scen-btn')) {
  btn.addEventListener('click', () => {
    currentScenario = btn.dataset.scenario;
    selectedPodId = SCENARIOS[currentScenario].defaultSelected;
    for (const b of document.querySelectorAll('.scen-btn')) {
      b.setAttribute('aria-pressed', String(b === btn));
    }
    renderOrrery();
  });
}

obsEscalateBtn?.addEventListener('click', () => {
  const sc = SCENARIOS[currentScenario];
  if (!sc.alert) return;
  const next = CREW_BY_ID[sc.alert.escalateTo];
  updateInspector({
    id: next.id,
    state: 'Queued',
    tokens: '0 tok',
    step: `Escalated from ${CREW_BY_ID[selectedPodId]?.title} with preserved brief and defect list`,
  });
});

obsInspectAlertBtn?.addEventListener('click', () => {
  const sc = SCENARIOS[currentScenario];
  const alertPod = sc.pods.find(p => p.state === 'Waiting' || p.state === 'Failed');
  if (alertPod) {
    selectedPodId = alertPod.id;
    renderOrrery();
  }
});

renderOrrery();

/* ---------- Periodic-Table Crew Grid ---------- */
const crewGrid = document.getElementById('crew-grid');
crewGrid.innerHTML = CREW.map(
  c => `<article class="crew-card" data-shell="${c.shell}">
    <div class="crew-thumb">
      <img src="assets/sprites/${c.id}.webp" alt="${c.title}" width="60" height="60" loading="lazy">
    </div>
    <div>
      <div class="crew-head">
        <span class="elem-badge" style="--c:${c.color}">${c.element}</span>
        <h3>${c.title}</h3>
      </div>
      <p class="crew-meta">${c.model} · ${c.shell === 0 ? 'Nucleus' : `Shell ${c.shell}`}</p>
      <p class="crew-role">${c.role}</p>
    </div>
  </article>`,
).join('');

for (const btn of document.querySelectorAll('.filter-btn')) {
  btn.addEventListener('click', () => {
    const shell = btn.dataset.shell;
    for (const b of document.querySelectorAll('.filter-btn')) {
      b.setAttribute('aria-pressed', String(b === btn));
    }
    for (const card of crewGrid.querySelectorAll('.crew-card')) {
      card.hidden = shell !== 'all' && card.dataset.shell !== shell;
    }
  });
}

/* ---------- Accessible Install Tabs (Modern Web Guidance) ---------- */
const tablist = document.querySelector('.tablist');
const tabs = [...document.querySelectorAll('[role="tab"]')];
const panels = [...document.querySelectorAll('[role="tabpanel"]')];

function selectTab(tab, moveFocus = false) {
  tabs.forEach((t, i) => {
    const active = t === tab;
    t.setAttribute('aria-selected', String(active));
    t.toggleAttribute('focusgroupstart', active);
    const panel = panels[i];
    if (panel) {
      if (active) {
        panel.removeAttribute('hidden');
        panel.setAttribute('tabindex', '0');
      } else {
        panel.setAttribute('hidden', 'until-found');
        panel.removeAttribute('tabindex');
      }
    }
  });
  if (moveFocus) tab.focus();
}

tabs.forEach(tab => {
  tab.addEventListener('click', () => selectTab(tab));
});

tablist?.addEventListener('keydown', e => {
  const idx = tabs.indexOf(document.activeElement);
  if (idx < 0) return;
  let next = -1;
  if (e.key === 'ArrowRight') next = (idx + 1) % tabs.length;
  else if (e.key === 'ArrowLeft') next = (idx - 1 + tabs.length) % tabs.length;
  else if (e.key === 'Home') next = 0;
  else if (e.key === 'End') next = tabs.length - 1;
  if (next >= 0) {
    e.preventDefault();
    selectTab(tabs[next], true);
  }
});

panels.forEach((panel, i) => {
  panel.addEventListener('beforematch', () => selectTab(tabs[i]));
});

/* ---------- Copy Buttons ---------- */
const copyStatus = document.getElementById('copy-status');
for (const btn of document.querySelectorAll('.copy-btn')) {
  btn.addEventListener('click', async () => {
    const text = btn.dataset.copy || '';
    try {
      await navigator.clipboard.writeText(text);
      const prev = btn.textContent;
      btn.textContent = 'Copied';
      if (copyStatus) copyStatus.textContent = 'Command copied to clipboard.';
      setTimeout(() => {
        btn.textContent = prev;
      }, 1600);
    } catch {
      if (copyStatus) copyStatus.textContent = 'Select and copy the command manually.';
    }
  });
}
