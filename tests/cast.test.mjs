import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CAST, ESCALATION_LADDER, castOf, effortOfModel, modelLabel, nextRung } from '../lib/cast.mjs';

test('castOf maps Antigravity display names, raw IDs, and tier aliases', () => {
  assert.equal(castOf({ model: 'Gemini Helium (Low)' }), 'racer');
  assert.equal(castOf({ model: 'flash_lite' }), 'racer');
  assert.equal(castOf({ model: 'Gemini Neon (Low)' }), 'spark');
  assert.equal(castOf({ model: 'gemini-4-neon-low' }), 'spark');
  assert.equal(castOf({ model: 'Gemini Neon (Medium)' }), 'chef');
  assert.equal(castOf({ model: 'flash' }), 'chef');
  assert.equal(castOf({ model: 'Gemini Neon (High)' }), 'engineer');
  assert.equal(castOf({ model: 'pro' }), 'engineer');
  assert.equal(castOf({ model: 'Gemini Neon (XHigh)' }), 'detective');
  assert.equal(castOf({ model: 'gemini-4-neon-xhigh' }), 'detective');
  assert.equal(castOf({ model: 'Gemini Carbon (High)' }), 'astronaut');
  assert.equal(castOf({ type: 'image-generator' }), 'painter');
  assert.equal(castOf({ type: 'research' }), 'pirate');
  assert.equal(castOf({ type: 'browser' }), 'pirate');
  assert.equal(castOf({ model: 'unknown-model' }), 'pirate');
});

test('effortOfModel, modelLabel, atomic metadata, and escalation ladder', () => {
  assert.equal(effortOfModel('Gemini Neon (XHigh)'), 'xhigh');
  assert.equal(effortOfModel('gemini-4-neon-high'), 'high');
  assert.equal(effortOfModel('flash_lite'), 'low');
  assert.equal(modelLabel('Gemini Carbon (High)'), 'Carbon');
  assert.equal(modelLabel('image-generator'), 'Nano Banana');
  assert.ok(Object.keys(CAST).length === 9);
  for (const [id, entry] of Object.entries(CAST)) {
    assert.ok(typeof entry.element === 'string' && entry.element.length > 0, `${id} missing element`);
    assert.ok(typeof entry.shell === 'number' && entry.shell >= 0 && entry.shell <= 3, `${id} invalid shell`);
    assert.ok(typeof entry.title === 'string' && entry.title.length > 0, `${id} missing title`);
  }
  assert.deepEqual(ESCALATION_LADDER, ['racer', 'spark', 'chef', 'engineer', 'detective', 'astronaut']);
  assert.equal(nextRung('racer'), 'spark');
  assert.equal(nextRung('engineer'), 'detective');
  assert.equal(nextRung('astronaut'), null);
});
