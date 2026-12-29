(function (root, factory) {
  const mod = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = mod;
  root.PA = root.PA || {};
  root.PA.BlockBlast = mod;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (root) {
  const BOARD_SIZE = 10;

  const SHAPES = [
    { id: 'dot', cells: [[0, 0]], color: 1 },
    { id: 'h2', cells: [[0, 0], [0, 1]], color: 2 },
    { id: 'v2', cells: [[0, 0], [1, 0]], color: 2 },
    { id: 'h3', cells: [[0, 0], [0, 1], [0, 2]], color: 3 },
    { id: 'v3', cells: [[0, 0], [1, 0], [2, 0]], color: 3 },
    { id: 'h4', cells: [[0, 0], [0, 1], [0, 2], [0, 3]], color: 4 },
    { id: 'v4', cells: [[0, 0], [1, 0], [2, 0], [3, 0]], color: 4 },
    { id: 'sq2', cells: [[0, 0], [0, 1], [1, 0], [1, 1]], color: 5 },
    { id: 'sq3', cells: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]], color: 6 },
    { id: 'l3a', cells: [[0, 0], [1, 0], [1, 1]], color: 1 },
    { id: 'l3b', cells: [[0, 1], [1, 0], [1, 1]], color: 1 },
    { id: 'l4', cells: [[0, 0], [1, 0], [2, 0], [2, 1]], color: 4 },
    { id: 'j4', cells: [[0, 1], [1, 1], [2, 0], [2, 1]], color: 4 },
    { id: 't4', cells: [[0, 0], [0, 1], [0, 2], [1, 1]], color: 3 },
    { id: 'z4', cells: [[0, 0], [0, 1], [1, 1], [1, 2]], color: 6 },
    { id: 's4', cells: [[0, 1], [0, 2], [1, 0], [1, 1]], color: 5 }
  ];

  function createEmptyBoard() {
    return Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(0));
  }

  function randomTray(rng = Math.random) {
    return [0, 1, 2].map(() => {
      const s = SHAPES[Math.floor(rng() * SHAPES.length)];
      return { id: s.id, cells: s.cells.map((c) => c.slice()), color: s.color };
    });
  }

  function createInitialState(rng = Math.random) {
    return {
      board: createEmptyBoard(),
      tray: randomTray(rng),
      score: 0,
      best: 0,
      streak: 0,
      linesCleared: 0,
      over: false
    };
  }

  function canPlace(board, piece, row, col) {
    if (!piece) return false;
    for (const [dr, dc] of piece.cells) {
      const r = row + dr;
      const c = col + dc;
      if (r < 0 || r >= BOARD_SIZE || c < 0 || c >= BOARD_SIZE) return false;
      if (board[r][c] !== 0) return false;
    }
    return true;
  }

  function hasAnyValidPlacement(board, tray) {
    for (const piece of tray) {
      if (!piece) continue;
      for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
          if (canPlace(board, piece, r, c)) return true;
        }
      }
    }
    return false;
  }

  function placePiece(state, trayIdx, row, col, rng = Math.random) {
    const piece = state.tray[trayIdx];
    if (!piece || !canPlace(state.board, piece, row, col)) {
      return { ok: false, clearedLines: 0, points: 0 };
    }

    for (const [dr, dc] of piece.cells) {
      state.board[row + dr][col + dc] = piece.color;
    }
    state.tray[trayIdx] = null;

    // Detect full rows and columns
    const fullRows = [];
    const fullCols = [];
    for (let r = 0; r < BOARD_SIZE; r++) {
      if (state.board[r].every((v) => v !== 0)) fullRows.push(r);
    }
    for (let c = 0; c < BOARD_SIZE; c++) {
      let full = true;
      for (let r = 0; r < BOARD_SIZE; r++) {
        if (state.board[r][c] === 0) {
          full = false;
          break;
        }
      }
      if (full) fullCols.push(c);
    }

    const clearedCells = [];
    for (const r of fullRows) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        state.board[r][c] = 0;
        clearedCells.push([r, c]);
      }
    }
    for (const c of fullCols) {
      for (let r = 0; r < BOARD_SIZE; r++) {
        state.board[r][c] = 0;
        clearedCells.push([r, c]);
      }
    }

    const clearedLines = fullRows.length + fullCols.length;
    if (clearedLines > 0) {
      state.streak = (state.streak || 0) + 1;
      state.linesCleared = (state.linesCleared || 0) + clearedLines;
    } else {
      state.streak = 0;
    }

    const placePts = piece.cells.length * 10;
    const clearPts = clearedLines > 0 ? clearedLines * 100 * clearedLines * (1 + Math.min(3, state.streak - 1) * 0.5) : 0;
    const points = Math.round(placePts + clearPts);
    state.score += points;
    if (state.score > state.best) state.best = state.score;

    if (state.tray.every((p) => p === null)) {
      state.tray = randomTray(rng);
    }

    state.over = !hasAnyValidPlacement(state.board, state.tray);
    return { ok: true, clearedLines, points, clearedCells };
  }

  function mount(container) {
    const Storage = root.PA.Storage;
    const SFX = root.PA.SFX;
    const Achievements = root.PA.Achievements;
    const Format = root.PA.Format;

    const state = Storage.getGame('blockblast', () => createInitialState());
    if (!Array.isArray(state.board) || state.board.length !== BOARD_SIZE) {
      Object.assign(state, createInitialState());
    }

    let selectedIdx = state.tray.findIndex((p) => p !== null);
    let hoverCell = null;

    container.innerHTML = `
      <div class="game-screen bb-screen">
        <div class="stat-strip">
          <div class="stat-box">
            <span class="stat-label">SCORE</span>
            <span class="stat-value accent-amber" id="bb-score">0</span>
          </div>
          <div class="stat-box">
            <span class="stat-label">BEST</span>
            <span class="stat-value accent-emerald" id="bb-best">0</span>
          </div>
          <div class="stat-box">
            <span class="stat-label">STREAK</span>
            <span class="stat-value accent-coral" id="bb-streak">0x</span>
          </div>
        </div>

        <div class="toolbar-row">
          <span class="hint-inline" id="bb-status">Select a prism below, then tap or drag onto the grid.</span>
          <button class="btn btn-secondary btn-sm" id="bb-new" type="button">↻ Reset</button>
        </div>

        <div class="board-shell bb-board-wrap">
          <div class="bb-grid" id="bb-grid" role="grid" aria-label="Prism Match 10x10 Grid"></div>
          <div class="board-overlay hidden" id="bb-overlay">
            <h3>No Fits Left</h3>
            <p id="bb-over-msg">Final Score: 0</p>
            <button class="btn btn-amber" id="bb-retry" type="button">Play Again</button>
          </div>
        </div>

        <div class="bb-tray" id="bb-tray"></div>
      </div>
    `;

    const elGrid = container.querySelector('#bb-grid');
    const elTray = container.querySelector('#bb-tray');
    const elScore = container.querySelector('#bb-score');
    const elBest = container.querySelector('#bb-best');
    const elStreak = container.querySelector('#bb-streak');
    const elOverlay = container.querySelector('#bb-overlay');
    const elOverMsg = container.querySelector('#bb-over-msg');
    const elStatus = container.querySelector('#bb-status');

    function renderGrid() {
      const piece = selectedIdx >= 0 ? state.tray[selectedIdx] : null;
      const ghostSet = new Set();
      let ghostValid = false;
      if (piece && hoverCell) {
        ghostValid = canPlace(state.board, piece, hoverCell.r, hoverCell.c);
        for (const [dr, dc] of piece.cells) {
          const r = hoverCell.r + dr;
          const c = hoverCell.c + dc;
          if (r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE) {
            ghostSet.add(`${r},${c}`);
          }
        }
      }

      let html = '';
      for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
          const val = state.board[r][c];
          const key = `${r},${c}`;
          let cls = 'bb-cell';
          if (val) cls += ` bb-c${val}`;
          if (ghostSet.has(key)) cls += ghostValid ? ' bb-ghost-ok' : ' bb-ghost-bad';
          html += `<div class="${cls}" data-r="${r}" data-c="${c}"></div>`;
        }
      }
      elGrid.innerHTML = html;
    }

    function renderTray() {
      elTray.innerHTML = state.tray.map((piece, idx) => {
        if (!piece) {
          return `<div class="bb-slot empty"></div>`;
        }
        const maxR = Math.max(...piece.cells.map((c) => c[0])) + 1;
        const maxC = Math.max(...piece.cells.map((c) => c[1])) + 1;
        const occupied = new Set(piece.cells.map(([r, c]) => `${r},${c}`));
        let cellsHtml = '';
        for (let r = 0; r < maxR; r++) {
          for (let c = 0; c < maxC; c++) {
            const filled = occupied.has(`${r},${c}`);
            cellsHtml += `<span class="mini-cell ${filled ? `bb-c${piece.color}` : 'off'}"></span>`;
          }
        }
        const selected = idx === selectedIdx;
        return `
          <button type="button" class="bb-slot ${selected ? 'selected' : ''}" data-slot="${idx}" aria-label="Select prism ${idx + 1}">
            <div class="mini-grid" style="grid-template-columns:repeat(${maxC},14px);grid-template-rows:repeat(${maxR},14px)">
              ${cellsHtml}
            </div>
          </button>
        `;
      }).join('');
    }

    function renderAll() {
      elScore.textContent = Format.number(state.score);
      elBest.textContent = Format.number(state.best);
      elStreak.textContent = `${state.streak}x`;
      if (selectedIdx < 0 || !state.tray[selectedIdx]) {
        selectedIdx = state.tray.findIndex((p) => p !== null);
      }
      renderGrid();
      renderTray();
      if (state.over) {
        elOverlay.classList.remove('hidden');
        elOverMsg.textContent = `Final Score: ${state.score} • Lines: ${state.linesCleared}`;
      } else {
        elOverlay.classList.add('hidden');
      }
    }

    function tryPlaceAt(r, c) {
      if (selectedIdx < 0 || !state.tray[selectedIdx]) return;
      const res = placePiece(state, selectedIdx, r, c);
      if (!res.ok) {
        SFX.play('hit');
        elStatus.textContent = 'Does not fit there — pick another cell.';
        return;
      }
      hoverCell = null;
      if (res.clearedLines >= 2) {
        SFX.play('combo');
        Achievements.unlock('bb_combo');
        Storage.addTickets(res.clearedLines * 4);
        elStatus.textContent = `COMBO! Cleared ${res.clearedLines} lines (+${res.points})!`;
      } else if (res.clearedLines === 1) {
        SFX.play('clear');
        Storage.addTickets(2);
        elStatus.textContent = `Line Clear! +${res.points} pts`;
      } else {
        SFX.play('tap');
        elStatus.textContent = `+${res.points} pts`;
      }

      const globalStats = Storage.getState().stats;
      globalStats.totalLinesCleared = (globalStats.totalLinesCleared || 0) + res.clearedLines;
      if (globalStats.totalLinesCleared >= 5) Achievements.unlock('bb_clear5');
      if (state.score >= 1000) Achievements.unlock('bb_score1k');
      if (state.over) SFX.play('gameover');

      Storage.save();
      renderAll();
    }

    elTray.addEventListener('click', (e) => {
      const slot = e.target.closest('.bb-slot[data-slot]');
      if (!slot) return;
      selectedIdx = Number(slot.dataset.slot);
      SFX.play('switch');
      renderAll();
    });

    elGrid.addEventListener('pointermove', (e) => {
      const cell = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.bb-cell');
      if (!cell) return;
      const r = Number(cell.dataset.r);
      const c = Number(cell.dataset.c);
      if (!hoverCell || hoverCell.r !== r || hoverCell.c !== c) {
        hoverCell = { r, c };
        renderGrid();
      }
    });

    elGrid.addEventListener('pointerleave', () => {
      hoverCell = null;
      renderGrid();
    });

    elGrid.addEventListener('click', (e) => {
      const cell = e.target.closest('.bb-cell');
      if (!cell) return;
      tryPlaceAt(Number(cell.dataset.r), Number(cell.dataset.c));
    });

    function resetGame() {
      const best = state.best || 0;
      const fresh = createInitialState();
      fresh.best = best;
      Object.assign(state, fresh);
      selectedIdx = 0;
      hoverCell = null;
      elStatus.textContent = 'Fresh board ready!';
      SFX.play('switch');
      Storage.save();
      renderAll();
    }

    container.querySelector('#bb-new').addEventListener('click', resetGame);
    container.querySelector('#bb-retry').addEventListener('click', resetGame);

    renderAll();

    return () => {
      Storage.save();
    };
  }

  return {
    BOARD_SIZE,
    SHAPES,
    createEmptyBoard,
    randomTray,
    createInitialState,
    canPlace,
    hasAnyValidPlacement,
    placePiece,
    mount
  };
});
