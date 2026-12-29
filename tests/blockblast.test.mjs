import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const BB = require('../www/js/games/blockblast.js');

test('Prism Match validates placement bounds and overlap', () => {
  const board = BB.createEmptyBoard();
  const h3 = { id: 'h3', cells: [[0, 0], [0, 1], [0, 2]], color: 3 };
  assert.equal(BB.canPlace(board, h3, 0, 0), true);
  assert.equal(BB.canPlace(board, h3, 0, 8), false); // out of bounds
  board[0][1] = 1;
  assert.equal(BB.canPlace(board, h3, 0, 0), false); // collision
});

test('Prism Match clears simultaneous row + column and awards combo bonus', () => {
  const state = BB.createInitialState(() => 0);
  // Fill row 0 except (0,0), and col 0 except (0,0)
  for (let i = 1; i < BB.BOARD_SIZE; i++) {
    state.board[0][i] = 2;
    state.board[i][0] = 3;
  }
  state.tray = [{ id: 'dot', cells: [[0, 0]], color: 1 }, null, null];

  const res = BB.placePiece(state, 0, 0, 0, () => 0);
  assert.equal(res.ok, true);
  assert.equal(res.clearedLines, 2);
  assert.equal(state.board[0].every((v) => v === 0), true);
  assert.equal(state.board.every((row) => row[0] === 0), true);
  assert.ok(res.points > 400);
  assert.equal(state.streak, 1);
  // Tray should refill when all 3 slots are null
  assert.equal(state.tray.filter(Boolean).length, 3);
});

test('Prism Match detects game over when no piece fits', () => {
  const state = BB.createInitialState(() => 0);
  for (let r = 0; r < BB.BOARD_SIZE; r++) {
    for (let c = 0; c < BB.BOARD_SIZE; c++) {
      state.board[r][c] = 1;
    }
  }
  state.board[0][0] = 0; // only 1 cell free
  state.tray = [{ id: 'h2', cells: [[0, 0], [0, 1]], color: 2 }, null, null];
  assert.equal(BB.hasAnyValidPlacement(state.board, state.tray), false);
});
