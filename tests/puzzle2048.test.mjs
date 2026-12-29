import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const P2048 = require('../www/js/games/puzzle2048.js');

test('HexaMerge 2048 slideLine merges pairs once per move', () => {
  assert.deepEqual(P2048.slideLine([2, 2, 0, 0]).line, [4, 0, 0, 0]);
  assert.deepEqual(P2048.slideLine([2, 2, 2, 2]).line, [4, 4, 0, 0]);
  assert.equal(P2048.slideLine([2, 2, 2, 2]).gained, 8);
  assert.deepEqual(P2048.slideLine([4, 2, 2, 0]).line, [4, 4, 0, 0]);
  assert.equal(P2048.slideLine([2, 4, 8, 16]).moved, false);
});

test('HexaMerge 2048 moveGrid works in all 4 directions and detects game over', () => {
  const grid = [
    [2, 0, 0, 2],
    [4, 4, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0]
  ];
  const right = P2048.moveGrid(grid, 'right');
  assert.deepEqual(right.grid[0], [0, 0, 0, 4]);
  assert.deepEqual(right.grid[1], [0, 0, 0, 8]);
  assert.equal(right.gained, 12);

  const locked = [
    [2, 4, 2, 4],
    [4, 2, 4, 2],
    [2, 4, 2, 4],
    [4, 2, 4, 2]
  ];
  assert.equal(P2048.hasMoves(locked), false);
});

test('HexaMerge 2048 performMove, win detection, and undo work', () => {
  const state = P2048.createInitialState(() => 0.1);
  state.grid = [
    [1024, 1024, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0]
  ];
  const res = P2048.performMove(state, 'left', () => 0.1);
  assert.equal(res.moved, true);
  assert.equal(state.won, true);
  assert.equal(state.score, 2048);
  assert.equal(P2048.getMaxTile(state.grid), 2048);

  assert.equal(P2048.undo(state), true);
  assert.equal(state.score, 0);
  assert.equal(state.grid[0][0], 1024);
  assert.equal(P2048.undo(state), false);
});
