// The Periodic-Table Atomic Cat Crew: every seat maps to a Gemini atomic model & orbital shell.
// Pure, zero dependencies, shared by the MCP server, Observatory UI, and docs/gen-cast.mjs.

export const CAST = {
  orca: {
    name: 'Orca Captain',
    title: 'Orca Captain',
    element: 'Ω',
    shell: 0,
    costume: 'orca space hoodie, glowing atom emblem, starlight baton',
    color: '#22d3ee',
    modelHint: 'Main Session',
    effortHint: 'conductor',
  },
  racer: {
    name: 'Helium Comet',
    title: 'Helium Comet',
    element: 'He',
    shell: 1,
    costume: 'emerald zero-G racing helmet and warp flag',
    color: '#1d9e75',
    modelHint: 'Helium',
    effortHint: 'low',
  },
  spark: {
    name: 'Neon Spark',
    title: 'Neon Spark',
    element: 'Ne·1',
    shell: 1,
    costume: 'neon-lime cyber headphones and plasma wand',
    color: '#84cc16',
    modelHint: 'Neon',
    effortHint: 'low',
  },
  chef: {
    name: 'Plasma Chef',
    title: 'Plasma Chef',
    element: 'Ne·2',
    shell: 2,
    costume: 'cosmic toque and golden star skillet',
    color: '#378add',
    modelHint: 'Neon',
    effortHint: 'medium',
  },
  engineer: {
    name: 'Quantum Engineer',
    title: 'Quantum Engineer',
    element: 'Ne·3',
    shell: 2,
    costume: 'orbital hard hat, HUD visor, quantum wrench',
    color: '#d97706',
    modelHint: 'Neon',
    effortHint: 'high',
  },
  detective: {
    name: 'Nebula Detective',
    title: 'Nebula Detective',
    element: 'Ne·4',
    shell: 2,
    costume: 'cyber-deerstalker and holographic magnifier',
    color: '#ea580c',
    modelHint: 'Neon',
    effortHint: 'xhigh',
  },
  astronaut: {
    name: 'Carbon Voyager',
    title: 'Carbon Voyager',
    element: 'C',
    shell: 3,
    costume: 'crystalline glass space helmet and starlight antenna',
    color: '#a855f7',
    modelHint: 'Carbon',
    effortHint: 'high',
  },
  painter: {
    name: 'Cat Ross',
    title: 'Cat Ross',
    element: '🍌',
    shell: 3,
    costume: 'cosmic afro, nebula palette and brush',
    color: '#ec4899',
    modelHint: 'Nano Banana',
    effortHint: 'image',
  },
  pirate: {
    name: 'Void Corsair',
    title: 'Void Corsair',
    element: 'H',
    shell: 3,
    costume: 'stellar tricorn, holo-eyepatch and starlight cutlass',
    color: '#94a3b8',
    modelHint: 'Scout',
    effortHint: 'helper',
  },
};

export const ESCALATION_LADDER = ['racer', 'spark', 'chef', 'engineer', 'detective', 'astronaut'];

export function nextRung(seatId) {
  const idx = ESCALATION_LADDER.indexOf(seatId);
  if (idx < 0 || idx >= ESCALATION_LADDER.length - 1) return null;
  return ESCALATION_LADDER[idx + 1];
}

const HELPERS = new Set(['research', 'browser', 'self', 'explore', 'plan']);
const SEAT_TYPES = new Set(['racer', 'spark', 'chef', 'engineer', 'detective', 'astronaut']);

export function effortOfModel(model) {
  if (!model || typeof model !== 'string') return undefined;
  const m = /\((low|medium|high|xhigh|extra)\)/i.exec(model);
  if (m) {
    const v = m[1].toLowerCase();
    return v === 'extra' ? 'xhigh' : v;
  }
  const dash = /-(low|medium|high|xhigh|extra)\b/i.exec(model);
  if (dash) {
    const v = dash[1].toLowerCase();
    return v === 'extra' ? 'xhigh' : v;
  }
  if (/flash[_-]?lite/i.test(model)) return 'low';
  if (/^flash$/i.test(model.trim())) return 'medium';
  if (/^pro$/i.test(model.trim())) return 'high';
  return undefined;
}

export function modelLabel(model) {
  if (!model || typeof model !== 'string') return undefined;
  const s = model.trim();
  if (!s) return undefined;
  const low = s.toLowerCase();
  if (low === 'image-generator' || low.includes('image')) return 'Nano Banana';
  if (low.includes('carbon')) return 'Carbon';
  if (low.includes('neon')) return 'Neon';
  if (low.includes('helium')) return 'Helium';
  if (low.includes('hydrogen')) return 'Hydrogen';
  if (low.includes('orchestrator')) return 'Orchestrator';
  if (low === 'flash_lite' || low === 'flash-lite') return 'Flash Lite';
  if (low === 'flash') return 'Flash';
  if (low === 'pro') return 'Pro';
  return s.replace(/^models\//i, '').replace(/^gemini-/i, 'Gemini ');
}

export function castOf({ model = '', effort, type, kind, isPainter } = {}) {
  if (isPainter || kind === 'painter') return 'painter';
  const t = String(type || '').toLowerCase();
  if (t === 'image-generator') return 'painter';
  if (SEAT_TYPES.has(t)) return t;
  if (HELPERS.has(t)) return 'pirate';

  const m = String(model || '').toLowerCase();
  const eff = (effort || effortOfModel(m) || '').toLowerCase();

  if (m.includes('image')) return 'painter';
  if (m.includes('carbon')) return 'astronaut';
  if (m.includes('helium') || m === 'flash_lite' || m === 'flash-lite') return 'racer';
  if (m.includes('neon')) {
    if (eff === 'xhigh') return 'detective';
    if (eff === 'high') return 'engineer';
    if (eff === 'low') return 'spark';
    return 'chef';
  }
  if (m === 'flash') return 'chef';
  if (m === 'pro') {
    if (eff === 'xhigh') return 'detective';
    return 'engineer';
  }
  return 'pirate';
}
