import test from 'node:test';
import assert from 'node:assert/strict';
import { MallangAdventureEngine } from '../engine.js';
import { buildLevel } from '../levels.js';

test('all 5 worlds build cleanly with platforms, mystery blocks, mobs, and goal flag', () => {
  for (let i = 0; i < 5; i++) {
    const lv = buildLevel(i);
    assert.ok(lv.platforms.length >= 12);
    assert.ok(lv.blocks.length >= 4);
    assert.ok(lv.mobs.length >= 4);
    assert.ok(lv.goalX > 2000);
  }
});

test('run, double-jump, squish slam, and slime ASMR events fire cleanly', () => {
  const events = [];
  const engine = new MallangAdventureEngine(e => events.push(e));
  engine.startWorld(0);

  engine.setMove('right', true);
  for (let i = 0; i < 15; i++) engine.step(0.016);
  assert.ok(engine.state.x > 110, 'Chusi runs right');

  // Ground jump + MapleStory double-jump!
  assert.equal(engine.pressJump(), true);
  engine.step(0.05);
  assert.equal(engine.pressJump(), true, 'double-jump works in mid-air');
  assert.equal(engine.state.airJumps, 0);

  // Squish slam back onto slime ground!
  assert.equal(engine.triggerSlam(), true);
  for (let i = 0; i < 40; i++) engine.step(0.02);
  assert.ok(events.some(e => e.type === 'slime_jump'));
  assert.ok(events.some(e => e.type === 'slime_land' && e.isSlam));
});

test('heart res converts otaku and reaching goal clears world', () => {
  const events = [];
  const engine = new MallangAdventureEngine(e => events.push(e));
  engine.startWorld(0);

  // Fire heart res right in front of a mob
  const mob = engine.state.level.mobs[0];
  engine.state.x = mob.x - 40;
  engine.state.y = mob.y - 16;
  engine.state.facing = 1;
  assert.equal(engine.fireHeart(), true);
  for (let i = 0; i < 15; i++) engine.step(0.016);
  assert.ok(mob.squished || mob.converted);

  // Move to goal flag
  engine.state.x = engine.state.level.goalX;
  engine.step(0.016);
  assert.equal(engine.state.mode, 'clear');
  assert.ok(events.some(e => e.type === 'world_clear'));
});
