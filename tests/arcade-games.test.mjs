import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Shooter = require('../www/js/games/shooter.js');
const IdleMiner = require('../www/js/games/idle.js');
const Tycoon = require('../www/js/games/tycoon.js');
const Reflex = require('../www/js/games/reflex.js');

test('StarViper shooter spawns enemies, handles bullets, powerups, and Nova Bomb', () => {
  const run = Shooter.createRunState();
  run.running = true;
  assert.equal(Shooter.checkCircleHit(0, 0, 10, 15, 0, 10), true);
  assert.equal(Shooter.checkCircleHit(0, 0, 5, 50, 0, 5), false);

  Shooter.applyPowerup(run, 'spread');
  Shooter.applyPowerup(run, 'shield');
  assert.equal(run.player.weaponLevel, 2);
  assert.equal(run.player.shield, 1);

  // Add 3 weak enemies and clear with Nova Bomb
  run.enemies.push(
    Shooter.spawnEnemyForWave(1, false, () => 0.1),
    Shooter.spawnEnemyForWave(1, false, () => 0.2)
  );
  const bomb = Shooter.triggerNovaBomb(run);
  assert.equal(bomb.used, true);
  assert.equal(bomb.killed, 2);
  assert.equal(run.enemies.length, 0);
  assert.ok(run.score >= 60);

  // Step simulation forward 2 seconds
  for (let i = 0; i < 40; i++) {
    Shooter.stepSimulation(run, 0.05, {}, () => 0.5);
  }
  assert.ok(run.bullets.length > 0 || run.enemies.length > 0);
});

test('Orbit Miner idle upgrades, sector unlocks, and offline earnings work', () => {
  const s = IdleMiner.createDefaultState();
  const baseIps = IdleMiner.getIncomePerSecond(s);
  assert.ok(baseIps > 0);

  s.credits = 5000;
  assert.equal(IdleMiner.buyUpgrade(s, 'fleet').ok, true);
  assert.equal(s.upgrades.fleet, 2);
  assert.ok(IdleMiner.getIncomePerSecond(s) > baseIps);

  assert.equal(IdleMiner.unlockOrSelectSector(s, 1).ok, true);
  assert.equal(s.sectorIndex, 1);
  assert.equal(s.unlockedSectors, 2);

  s.lastTickAt = Date.now() - 3600 * 1000; // 1 hour ago
  const off = IdleMiner.computeOfflineEarnings(s);
  assert.ok(off.earned > 1000);
});

test('Bistro Tycoon shop cycles, managers, VIP Rush, and Franchise work', () => {
  const s = Tycoon.createDefaultState();
  assert.equal(Tycoon.startShop(s, 'coffee'), true);
  const tick1 = Tycoon.stepTick(s, 2.0); // exceeds 1.5s duration
  assert.ok(tick1.earned >= 4);
  assert.ok(tick1.completed.includes('coffee'));

  s.cash = 1000;
  assert.equal(Tycoon.hireManager(s, 'coffee').ok, true);
  assert.ok(Tycoon.getAutomatedCashPerSec(s) > 0);

  const normalPayout = Tycoon.getShopPayout(s, Tycoon.SHOPS[0]);
  assert.equal(Tycoon.activateRush(s), true);
  assert.equal(Tycoon.getShopPayout(s, Tycoon.SHOPS[0]), normalPayout * 2);

  s.runEarned = Tycoon.FRANCHISE_THRESHOLD * 4;
  const f = Tycoon.expandFranchise(s);
  assert.equal(f.ok, true);
  assert.equal(s.franchiseStars, 6);
  assert.ok(Tycoon.getFranchiseMult(s) > 3);
});

test('Neon Reflex runner lane steering, coins, shields, and collisions work', () => {
  const run = Reflex.createRunState();
  run.running = true;
  assert.equal(run.lane, 1);
  assert.equal(Reflex.shiftLane(run, -1), true);
  assert.equal(run.lane, 0);
  assert.equal(Reflex.shiftLane(run, -1), false); // clamped at 0

  run.shield = true;
  run.obstacles.push({ lane: 0, y: run.playerY, h: 28 });
  let shieldBroken = false;
  Reflex.stepSimulation(run, 0.016, { onShieldBreak: () => { shieldBroken = true; } }, () => 0.5);
  assert.equal(shieldBroken, true);
  assert.equal(run.shield, false);
  assert.equal(run.over, false);

  // Now hit without shield -> game over
  run.obstacles.push({ lane: 0, y: run.playerY, h: 28 });
  let died = false;
  Reflex.stepSimulation(run, 0.016, { onGameOver: () => { died = true; } }, () => 0.5);
  assert.equal(died, true);
  assert.equal(run.over, true);
});
