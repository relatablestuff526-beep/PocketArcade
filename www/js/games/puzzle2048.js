(function (root, factory) {
  const mod = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = mod;
  root.PA = root.PA || {};
  root.PA.Puzzle2048 = mod;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (root) {
  const SIZE = 4;

  function createEmptyGrid() {
    return Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
  }

  function cloneGrid(grid) {
    return grid.map((row) => row.slice());
  }

  function getEmptyCells(grid) {
    const empty = [];
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (grid[r][c] === 0) empty.push([r, c]);
      }
    }
    return empty;
  }

  function spawnTile(grid, rng = Math.random) {
    const empty = getEmptyCells(grid);
    if (empty.length === 0) return null;
    const [r, c] = empty[Math.floor(rng() * empty.length)];
    const val = rng() < 0.9 ? 2 : 4;
    grid[r][c] = val;
    return { r, c, val };
  }

  function createInitialState(rng = Math.random) {
    const grid = createEmptyGrid();
    spawnTile(grid, rng);
    spawnTile(grid, rng);
    return {
      grid,
      score: 0,
      best: 0,
      won: false,
      endless: false,
      over: false,
      undoState: null
    };
  }

  function slideLine(line) {
    const compact = line.filter((v) => v !== 0);
    const merged = [];
    let gained = 0;
    for (let i = 0; i < compact.length; i++) {
      if (i + 1 < compact.length && compact[i] === compact[i + 1]) {
        const val = compact[i] * 2;
        merged.push(val);
        gained += val;
        i++;
      } else {
        merged.push(compact[i]);
      }
    }
    while (merged.length < SIZE) merged.push(0);
    const moved = merged.some((v, idx) => v !== line[idx]);
    return { line: merged, gained, moved };
  }

  function moveGrid(grid, dir) {
    const next = cloneGrid(grid);
    let totalGained = 0;
    let movedAny = false;

    if (dir === 'left' || dir === 'right') {
      for (let r = 0; r < SIZE; r++) {
        const row = dir === 'right' ? next[r].slice().reverse() : next[r].slice();
        const res = slideLine(row);
        const finalRow = dir === 'right' ? res.line.reverse() : res.line;
        next[r] = finalRow;
        if (res.moved) movedAny = true;
        totalGained += res.gained;
      }
    } else if (dir === 'up' || dir === 'down') {
      for (let c = 0; c < SIZE; c++) {
        const col = [];
        for (let r = 0; r < SIZE; r++) col.push(next[r][c]);
        const line = dir === 'down' ? col.reverse() : col;
        const res = slideLine(line);
        const finalCol = dir === 'down' ? res.line.reverse() : res.line;
        for (let r = 0; r < SIZE; r++) next[r][c] = finalCol[r];
        if (res.moved) movedAny = true;
        totalGained += res.gained;
      }
    }

    return { grid: next, gained: totalGained, moved: movedAny };
  }

  function hasMoves(grid) {
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const v = grid[r][c];
        if (v === 0) return true;
        if (c + 1 < SIZE && grid[r][c + 1] === v) return true;
        if (r + 1 < SIZE && grid[r + 1][c] === v) return true;
      }
    }
    return false;
  }

  function getMaxTile(grid) {
    let m = 0;
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (grid[r][c] > m) m = grid[r][c];
      }
    }
    return m;
  }

  function performMove(state, dir, rng = Math.random) {
    if (state.over) return { moved: false, gained: 0, spawned: null };
    const res = moveGrid(state.grid, dir);
    if (!res.moved) return { moved: false, gained: 0, spawned: null };

    state.undoState = {
      grid: cloneGrid(state.grid),
      score: state.score
    };
    state.grid = res.grid;
    state.score += res.gained;
    if (state.score > state.best) state.best = state.score;
    const spawned = spawnTile(state.grid, rng);
    const maxTile = getMaxTile(state.grid);
    if (maxTile >= 2048 && !state.won) {
      state.won = true;
    }
    state.over = !hasMoves(state.grid);
    return { moved: true, gained: res.gained, spawned, maxTile };
  }

  function undo(state) {
    if (!state.undoState) return false;
    state.grid = cloneGrid(state.undoState.grid);
    state.score = state.undoState.score;
    state.over = false;
    state.undoState = null;
    return true;
  }

  function mount(container) {
    const Storage = root.PA.Storage;
    const SFX = root.PA.SFX;
    const Achievements = root.PA.Achievements;
    const Format = root.PA.Format;

    const state = Storage.getGame('puzzle2048', () => createInitialState());
    if (!Array.isArray(state.grid) || state.grid.length !== SIZE) {
      Object.assign(state, createInitialState());
    }

    container.innerHTML = `
      <div class="game-screen p2048-screen">
        <div class="stat-strip">
          <div class="stat-box">
            <span class="stat-label">SCORE</span>
            <span class="stat-value accent-amber" id="p2048-score">0</span>
          </div>
          <div class="stat-box">
            <span class="stat-label">BEST</span>
            <span class="stat-value accent-emerald" id="p2048-best">0</span>
          </div>
          <div class="stat-box">
            <span class="stat-label">MAX TILE</span>
            <span class="stat-value accent-cyan" id="p2048-max">2</span>
          </div>
        </div>

        <div class="toolbar-row">
          <button class="btn btn-secondary btn-sm" id="p2048-undo" type="button">↩ Undo</button>
          <button class="btn btn-secondary btn-sm" id="p2048-new" type="button">↻ New Game</button>
        </div>

        <div class="board-shell" id="p2048-board-wrap">
          <div class="grid-2048" id="p2048-grid" role="grid" aria-label="HexaMerge 2048 Board"></div>
          <div class="board-overlay hidden" id="p2048-overlay">
            <h3 id="p2048-overlay-title">Game Over</h3>
            <p id="p2048-overlay-msg">No more moves left.</p>
            <div class="overlay-actions">
              <button class="btn btn-amber" id="p2048-overlay-primary" type="button">Play Again</button>
              <button class="btn btn-secondary hidden" id="p2048-overlay-secondary" type="button">Endless Mode</button>
            </div>
          </div>
        </div>

        <div class="dpad-controls" aria-label="Direction Controls">
          <button class="dpad-btn up" data-dir="up" type="button" aria-label="Slide Up">▲</button>
          <div class="dpad-mid">
            <button class="dpad-btn left" data-dir="left" type="button" aria-label="Slide Left">◀</button>
            <button class="dpad-btn down" data-dir="down" type="button" aria-label="Slide Down">▼</button>
            <button class="dpad-btn right" data-dir="right" type="button" aria-label="Slide Right">▶</button>
          </div>
        </div>
        <p class="hint-text">Swipe anywhere on the board, tap arrows, or use keyboard keys.</p>
      </div>
    `;

    const elGrid = container.querySelector('#p2048-grid');
    const elScore = container.querySelector('#p2048-score');
    const elBest = container.querySelector('#p2048-best');
    const elMax = container.querySelector('#p2048-max');
    const elUndo = container.querySelector('#p2048-undo');
    const elNew = container.querySelector('#p2048-new');
    const elOverlay = container.querySelector('#p2048-overlay');
    const elOverlayTitle = container.querySelector('#p2048-overlay-title');
    const elOverlayMsg = container.querySelector('#p2048-overlay-msg');
    const elOverlayPrimary = container.querySelector('#p2048-overlay-primary');
    const elOverlaySecondary = container.querySelector('#p2048-overlay-secondary');
    const elBoardWrap = container.querySelector('#p2048-board-wrap');

    let lastSpawned = null;

    function render() {
      elScore.textContent = Format.number(state.score);
      elBest.textContent = Format.number(state.best);
      elMax.textContent = getMaxTile(state.grid);
      elUndo.disabled = !state.undoState;

      let html = '';
      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          const val = state.grid[r][c];
          const isNew = lastSpawned && lastSpawned.r === r && lastSpawned.c === c;
          const tier = val > 2048 ? 'super' : val;
          html += `<div class="tile-2048 val-${tier} ${isNew ? 'tile-pop' : ''}">${val || ''}</div>`;
        }
      }
      elGrid.innerHTML = html;

      if (state.won && !state.endless) {
        elOverlay.classList.remove('hidden');
        elOverlayTitle.textContent = '2048 Fused!';
        elOverlayMsg.textContent = `Score: ${state.score}. Keep going for higher tiles!`;
        elOverlayPrimary.textContent = 'New Game';
        elOverlaySecondary.classList.remove('hidden');
      } else if (state.over) {
        elOverlay.classList.remove('hidden');
        elOverlayTitle.textContent = 'Board Locked';
        elOverlayMsg.textContent = `Final Score: ${state.score}`;
        elOverlayPrimary.textContent = 'Try Again';
        elOverlaySecondary.classList.add('hidden');
      } else {
        elOverlay.classList.add('hidden');
      }
    }

    function handleMove(dir) {
      const res = performMove(state, dir);
      if (!res.moved) return;
      lastSpawned = res.spawned;
      SFX.play(res.gained > 0 ? 'merge' : 'tap');

      if (res.maxTile >= 128) Achievements.unlock('m2048_128');
      if (res.maxTile >= 512) Achievements.unlock('m2048_512');
      if (res.maxTile >= 2048) Achievements.unlock('m2048_2048');

      if (res.gained >= 64) Storage.addTickets(Math.min(10, Math.floor(res.gained / 64)));
      if (state.best > (Storage.getState().stats.totalBest2048 || 0)) {
        Storage.getState().stats.totalBest2048 = state.best;
      }
      if (state.over) SFX.play('gameover');

      Storage.save();
      render();
    }

    function resetGame() {
      const best = state.best || 0;
      const fresh = createInitialState();
      fresh.best = best;
      Object.assign(state, fresh);
      lastSpawned = null;
      SFX.play('switch');
      Storage.save();
      render();
    }

    elUndo.addEventListener('click', () => {
      if (undo(state)) {
        lastSpawned = null;
        SFX.play('switch');
        Storage.save();
        render();
      }
    });

    elNew.addEventListener('click', resetGame);
    elOverlayPrimary.addEventListener('click', resetGame);
    elOverlaySecondary.addEventListener('click', () => {
      state.endless = true;
      Storage.save();
      render();
    });

    container.querySelectorAll('.dpad-btn').forEach((btn) => {
      btn.addEventListener('click', () => handleMove(btn.dataset.dir));
    });

    let touchStart = null;
    const onPointerDown = (e) => {
      touchStart = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e) => {
      if (!touchStart) return;
      const dx = e.clientX - touchStart.x;
      const dy = e.clientY - touchStart.y;
      touchStart = null;
      if (Math.hypot(dx, dy) < 24) return;
      if (Math.abs(dx) > Math.abs(dy)) {
        handleMove(dx > 0 ? 'right' : 'left');
      } else {
        handleMove(dy > 0 ? 'down' : 'up');
      }
    };

    elBoardWrap.addEventListener('pointerdown', onPointerDown);
    elBoardWrap.addEventListener('pointerup', onPointerUp);

    const onKeyDown = (e) => {
      const map = {
        ArrowLeft: 'left', KeyA: 'left',
        ArrowRight: 'right', KeyD: 'right',
        ArrowUp: 'up', KeyW: 'up',
        ArrowDown: 'down', KeyS: 'down'
      };
      const dir = map[e.code];
      if (dir) {
        e.preventDefault();
        handleMove(dir);
      }
    };
    root.addEventListener('keydown', onKeyDown);

    render();

    return () => {
      root.removeEventListener('keydown', onKeyDown);
      Storage.save();
    };
  }

  return {
    SIZE,
    createEmptyGrid,
    cloneGrid,
    spawnTile,
    createInitialState,
    slideLine,
    moveGrid,
    hasMoves,
    getMaxTile,
    performMove,
    undo,
    mount
  };
});
