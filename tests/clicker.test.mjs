import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Clicker = require('../www/js/games/clicker.js');

test('AstroTap tapping, crits, upgrades, and passive EPS work accurately', () => {
  const s = Clicker.createDefaultState();
  const r1 = Clicker.applyTap(s, 1, () => 0.99); // non-crit
  assert.equal(r1.isCrit, false);
  assert.equal(r1.gain, 1);
  assert.equal(s.energy, 1);

  const r2 = Clicker.applyTap(s, 5, () => 0.01); // 5x fever + 3x crit = 15
  assert.equal(r2.isCrit, true);
  assert.equal(r2.gain, 15);
  assert.equal(s.energy, 16);

  // Buy Kinetic Gauntlet (cost 15)
  const buy1 = Clicker.buyUpgrade(s, 'glove', 1);
  assert.equal(buy1.ok, true);
  assert.equal(s.owned.glove, 1);
  assert.equal(Clicker.getStats(s).tapPower, 2);

  // Give energy to buy Spark Drone (+1 EPS)
  s.energy = 1000;
  const buyMax = Clicker.buyUpgrade(s, 'drone', 'max');
  assert.equal(buyMax.ok, true);
  assert.ok(buyMax.bought >= 10);
  assert.ok(Clicker.getStats(s).eps >= 10);

  const before = s.energy;
  const gained = Clicker.applyTick(s, 5);
  assert.ok(gained >= 50);
  assert.equal(s.energy, before + gained);
});

test('AstroTap Nova Prestige and offline earnings calculate properly', () => {
  const s = Clicker.createDefaultState();
  s.owned.solar = 5; // 40 EPS
  s.lastTickAt = Date.now() - 600 * 1000; // 10 minutes ago
  const off = Clicker.computeOfflineEarnings(s);
  assert.ok(off.elapsedSec >= 599);
  assert.equal(off.earned, Math.floor(40 * off.elapsedSec * 0.75));

  s.runEarned = Clicker.NOVA_THRESHOLD * 4;
  const pending = Clicker.computePendingShards(s);
  assert.equal(pending, 8);

  const res = Clicker.performNova(s);
  assert.equal(res.ok, true);
  assert.equal(s.starShards, 8);
  assert.equal(s.energy, 0);
  assert.equal(s.owned.solar, 0);
  assert.equal(Clicker.getPrestigeMultiplier(s), 3);
});
