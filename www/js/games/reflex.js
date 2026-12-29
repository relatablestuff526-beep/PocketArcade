(function (root, factory) {
  const mod = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = mod;
  root.PA = root.PA || {};
  root.PA.Reflex = mod;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (root) {
  const WIDTH = 360;
  const HEIGHT = 440;
  const LANES = [80, 180, 280];

  function createPersistentState() {
    return {
      bestDistance: 0,
      totalCoins: 0
    };
  }

  function createRunState() {
    return {
      running: false,
      over: false,
      lane: 1,
      playerX: LANES[1],
      playerY: HEIGHT - 76,
      distance: 0,
      coins: 0,
      speed: 255,
      shield: false,
      spawnTimer: 0.5,
      roadOffset: 0,
      obstacles: [],
      pickups: []
    };
  }

  function shiftLane(run, delta) {
    if (!run.running || run.over) return false;
    const next = Math.max(0, Math.min(2, run.lane + delta));
    if (next === run.lane) return false;
    run.lane = next;
    return true;
  }

  function stepSimulation(run, dt, callbacks = {}, rng = Math.random) {
    if (!run.running || run.over) return;
    run.speed = Math.min(620, run.speed + dt * 9.5);
    run.distance += (run.speed * dt) / 14;
    run.roadOffset = (run.roadOffset + run.speed * dt) % 48;

    const targetX = LANES[run.lane];
    run.playerX += (targetX - run.playerX) * Math.min(1, dt * 18);

    run.spawnTimer -= dt;
    if (run.spawnTimer <= 0) {
      run.spawnTimer = Math.max(0.36, 0.96 - (run.speed - 255) / 650);
      const blockedLane = Math.floor(rng() * 3);
      run.obstacles.push({ lane: blockedLane, y: -32, h: 28 });

      // Optional second blocker on higher speed (always leaves 1 safe lane)
      if (run.speed > 340 && rng() < 0.35) {
        const second = (blockedLane + 1 + Math.floor(rng() * 2)) % 3;
        run.obstacles.push({ lane: second, y: -32, h: 28 });
      }

      // Coin or shield in open lane
      const safeLanes = [0, 1, 2].filter((l) => !run.obstacles.some((o) => o.y < 0 && o.lane === l));
      if (safeLanes.length > 0 && rng() < 0.72) {
        const pickLane = safeLanes[Math.floor(rng() * safeLanes.length)];
        const isShield = !run.shield && rng() < 0.14;
        run.pickups.push({ lane: pickLane, y: -32, kind: isShield ? 'shield' : 'coin' });
      }
    }

    for (let i = run.obstacles.length - 1; i >= 0; i--) {
      const o = run.obstacles[i];
      o.y += run.speed * dt;
      if (o.y > HEIGHT + 40) {
        run.obstacles.splice(i, 1);
        continue;
      }
      if (o.lane === run.lane && Math.abs(o.y - run.playerY) < 28) {
        if (run.shield) {
          run.shield = false;
          run.obstacles.splice(i, 1);
          if (callbacks.onShieldBreak) callbacks.onShieldBreak();
        } else {
          run.over = true;
          run.running = false;
          if (callbacks.onGameOver) callbacks.onGameOver();
          return;
        }
      }
    }

    for (let i = run.pickups.length - 1; i >= 0; i--) {
      const pk = run.pickups[i];
      pk.y += run.speed * dt;
      if (pk.y > HEIGHT + 40) {
        run.pickups.splice(i, 1);
        continue;
      }
      if (pk.lane === run.lane && Math.abs(pk.y - run.playerY) < 28) {
        if (pk.kind === 'shield') {
          run.shield = true;
          if (callbacks.onShield) callbacks.onShield();
        } else {
          run.coins += 1;
          if (callbacks.onCoin) callbacks.onCoin();
        }
        run.pickups.splice(i, 1);
      }
    }
  }

  function mount(container) {
    const Storage = root.PA.Storage;
    const SFX = root.PA.SFX;
    const Achievements = root.PA.Achievements;
    const Format = root.PA.Format;

    const persist = Storage.getGame('reflex', createPersistentState);
    let run = createRunState();
    let rafId = null;
    let lastTs = 0;

    container.innerHTML = `
      <div class="game-screen reflex-screen">
        <div class="stat-strip">
          <div class="stat-box">
            <span class="stat-label">DISTANCE</span>
            <span class="stat-value accent-amber" id="ref-dist">0m</span>
          </div>
          <div class="stat-box">
            <span class="stat-label">COINS</span>
            <span class="stat-value accent-emerald" id="ref-coins">0</span>
          </div>
          <div class="stat-box">
            <span class="stat-label">BEST</span>
            <span class="stat-value accent-cyan" id="ref-best">${Math.floor(persist.bestDistance)}m</span>
          </div>
        </div>

        <div class="canvas-stage reflex-stage">
          <canvas id="ref-canvas" width="${WIDTH}" height="${HEIGHT}" aria-label="Neon Reflex Runner Canvas"></canvas>
          <div class="board-overlay" id="ref-overlay">
            <h3 id="ref-overlay-title">NEON REFLEX</h3>
            <p id="ref-overlay-msg">Switch lanes fast to dodge barriers, grab coins & shields!</p>
            <button class="btn btn-amber" id="ref-start" type="button">Start Run</button>
          </div>
        </div>

        <div class="reflex-controls">
          <button class="btn btn-secondary reflex-steer" id="ref-left" type="button">◀ LEFT</button>
          <button class="btn btn-secondary reflex-steer" id="ref-right" type="button">RIGHT ▶</button>
        </div>
      </div>
    `;

    const canvas = container.querySelector('#ref-canvas');
    const ctx = canvas.getContext('2d');
    const elDist = container.querySelector('#ref-dist');
    const elCoins = container.querySelector('#ref-coins');
    const elBest = container.querySelector('#ref-best');
    const elOverlay = container.querySelector('#ref-overlay');
    const elOverlayTitle = container.querySelector('#ref-overlay-title');
    const elOverlayMsg = container.querySelector('#ref-overlay-msg');
    const elStart = container.querySelector('#ref-start');

    function updateHud() {
      elDist.textContent = `${Math.floor(run.distance)}m`;
      elCoins.textContent = run.coins;
      elBest.textContent = `${Math.floor(persist.bestDistance)}m`;
    }

    function draw() {
      ctx.fillStyle = '#0B1018';
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      // Road lanes
      ctx.fillStyle = '#141B26';
      ctx.fillRect(30, 0, WIDTH - 60, HEIGHT);

      // Lane dividers
      ctx.strokeStyle = 'rgba(244,242,236,0.18)';
      ctx.lineWidth = 3;
      ctx.setLineDash([22, 26]);
      ctx.lineDashOffset = -run.roadOffset;
      [130, 230].forEach((x) => {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, HEIGHT);
        ctx.stroke();
      });
      ctx.setLineDash([]);

      // Edge rails
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(26, 0, 4, HEIGHT);
      ctx.fillRect(WIDTH - 30, 0, 4, HEIGHT);

      // Pickups
      for (const pk of run.pickups) {
        const x = LANES[pk.lane];
        ctx.beginPath();
        ctx.arc(x, pk.y, 12, 0, Math.PI * 2);
        ctx.fillStyle = pk.kind === 'shield' ? '#0EA5E9' : '#FBBF24';
        ctx.fill();
        ctx.fillStyle = '#0B1018';
        ctx.font = 'bold 12px -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pk.kind === 'shield' ? 'S' : '$', x, pk.y + 1);
      }

      // Obstacles
      for (const o of run.obstacles) {
        const x = LANES[o.lane];
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(x - 32, o.y - 14, 64, 28);
        ctx.fillStyle = '#FCA5A5';
        ctx.fillRect(x - 24, o.y - 4, 48, 6);
      }

      // Player racer
      ctx.save();
      ctx.translate(run.playerX, run.playerY);
      ctx.fillStyle = '#10B981';
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(18, 16);
      ctx.lineTo(0, 10);
      ctx.lineTo(-18, 16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#F4F2EC';
      ctx.fillRect(-4, -10, 8, 14);
      if (run.shield) {
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    const callbacks = {
      onCoin: () => SFX.play('cash'),
      onShield: () => SFX.play('powerup'),
      onShieldBreak: () => SFX.play('hit'),
      onGameOver: () => {
        SFX.play('gameover');
        const dist = Math.floor(run.distance);
        if (dist > persist.bestDistance) persist.bestDistance = dist;
        persist.totalCoins = (persist.totalCoins || 0) + run.coins;
        Storage.getState().stats.totalReflexBest = persist.bestDistance;
        const tickets = Math.min(25, Math.floor(dist / 100) + Math.floor(run.coins / 3));
        if (tickets > 0) Storage.addTickets(tickets);
        Storage.save();
        elOverlayTitle.textContent = 'CRASHED!';
        elOverlayMsg.textContent = `${dist}m • ${run.coins} Coins${tickets ? ` • +${tickets} Tickets` : ''}`;
        elStart.textContent = 'Run Again';
        elOverlay.classList.remove('hidden');
        updateHud();
      }
    };

    function loop(ts) {
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      if (run.running) {
        stepSimulation(run, dt, callbacks);
        if (run.distance >= 500) Achievements.unlock('ref_500');
        if (run.distance > persist.bestDistance) persist.bestDistance = Math.floor(run.distance);
        updateHud();
      }
      draw();
      rafId = requestAnimationFrame(loop);
    }

    function steer(delta) {
      if (shiftLane(run, delta)) SFX.play('switch');
    }

    function startRun() {
      run = createRunState();
      run.running = true;
      elOverlay.classList.add('hidden');
      SFX.play('powerup');
      updateHud();
    }

    elStart.addEventListener('click', startRun);
    container.querySelector('#ref-left').addEventListener('pointerdown', (e) => { e.preventDefault(); steer(-1); });
    container.querySelector('#ref-right').addEventListener('pointerdown', (e) => { e.preventDefault(); steer(1); });

    canvas.addEventListener('pointerdown', (e) => {
      if (!run.running) return;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      steer(x < rect.width / 2 ? -1 : 1);
    });

    const onKeyDown = (e) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') steer(-1);
      if (e.code === 'ArrowRight' || e.code === 'KeyD') steer(1);
    };
    root.addEventListener('keydown', onKeyDown);

    updateHud();
    draw();
    rafId = requestAnimationFrame(loop);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      root.removeEventListener('keydown', onKeyDown);
      Storage.save();
    };
  }

  return {
    WIDTH,
    HEIGHT,
    LANES,
    createPersistentState,
    createRunState,
    shiftLane,
    stepSimulation,
    mount
  };
});
