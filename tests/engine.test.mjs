import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Format = require('../www/js/engine/format.js');
const Storage = require('../www/js/engine/storage.js');
const Achievements = require('../www/js/engine/achievements.js');

test('Format.number formats integers, decimals, and large suffixes cleanly', () => {
  assert.equal(Format.number(0), '0');
  assert.equal(Format.number(42), '42');
  assert.equal(Format.number(999), '999');
  assert.equal(Format.number(1500), '1.5K');
  assert.equal(Format.number(2500000), '2.5M');
  assert.equal(Format.number(1200000000), '1.2B');
  assert.equal(Format.number(5000000000000), '5T');
});

test('Format.currency and Format.duration handle edge cases', () => {
  assert.equal(Format.currency(0), '$0');
  assert.equal(Format.currency(450), '$450');
  assert.equal(Format.currency(12500), '$12.5K');
  assert.equal(Format.duration(0), '0s');
  assert.equal(Format.duration(45), '45s');
  assert.equal(Format.duration(130), '2m 10s');
  assert.equal(Format.duration(3665), '1h 1m');
});

test('Storage save, ticket addition, export/import, and reset work reliably', () => {
  Storage.resetAll();
  assert.equal(Storage.getState().tickets, 0);
  Storage.addTickets(75);
  assert.equal(Storage.getState().tickets, 75);

  const g = Storage.getGame('clicker', () => ({ energy: 500 }));
  assert.equal(g.energy, 500);
  const code = Storage.exportCode();
  assert.ok(code.length > 20);

  Storage.resetAll();
  assert.equal(Storage.getState().tickets, 0);

  const imported = Storage.importCode(code);
  assert.equal(imported.ok, true);
  assert.equal(Storage.getState().tickets, 75);
  assert.equal(Storage.getState().games.clicker.energy, 500);

  const bad = Storage.importCode('not-valid-base64!!!');
  assert.equal(bad.ok, false);
});

test('Achievements unlock once and award Arcade Tickets', () => {
  Storage.resetAll();
  const initialTickets = Storage.getState().tickets;
  assert.equal(Achievements.unlock('click_100'), true);
  assert.equal(Achievements.unlock('click_100'), false); // idempotent
  assert.equal(Storage.getState().tickets, initialTickets + 25);
  assert.equal(Achievements.getProgress().count, 1);
  assert.equal(Achievements.getProgress().total, 21);
});
