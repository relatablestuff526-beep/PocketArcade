(function (root, factory) {
  const mod = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = mod;
  root.PA = root.PA || {};
  root.PA.Shooter = mod;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (root) {
  const WIDTH = 360;
  const HEIGHT = 480;

  function createPersistentState() {
    return {
      bestScore: 0,
      bestWave: 1,
      totalKills: 0,
      bossesDefeated: 0
    };
  }

  function createRunState() {
    return {
      running: false,
      over: false,
      score: 0,
      wave: 1,
      waveKills: 0,
      waveTarget: 10,
      bossActive: false,
      shake: 0,
      time: 0,
      spawnTimer: 0,
      fireTimer: 0,
      player: {
        x: WIDTH / 2,
        y: HEIGHT - 62,
        targetX: WIDTH / 2,
        targetY: HEIGHT - 62,
        radius: 16,
        hp: 5,
        maxHp: 5,
        shield: 0,
        weaponLevel: 1,
        weaponTimer: 0,
        bombs: 2,
        invuln: 0
      },
      bullets: [],
      enemyBullets: [],
      enemies: [],
      powerups: [],
      particles: [],
      stars: Array.from({ length: 48 }, (_, i) => ({
        x: ((i * 73) % WIDTH),
        y: ((i * 131) % HEIGHT),
        speed: 25 + (i % 4) * 28,
        size: (i % 3 === 0) ? 2 : 1.2
      }))
    };
  }

  function checkCircleHit(ax, ay, ar, bx, by, br) {
    const dx = ax - bx;
    const dy = ay - by;
    const r = ar + br;
    return dx * dx + dy * dy <= r * r;
  }

  function spawnEnemyForWave(wave, isBoss = false, rng = Math.random) {
    if (isBoss) {
      const hp = 26 + wave * 12;
      return {
        type: 'boss',
        x: WIDTH / 2,
        y: -48,
        vx: 78,
        vy: 38,
        radius: 34,
        hp,
        maxHp: hp,
        score: 500 + wave * 100,
        shootTimer: 1.1,
        phase: 0
      };
    }

    const roll = rng();
    const x = 32 + rng() * (WIDTH - 64);
    if (wave >= 3 && roll > 0.72) {
      const hp = 4 + Math.floor(wave / 2);
      return {
        type: 'cruiser',
        x,
        y: -26,
        vx: 0,
        vy: 56 + wave * 4,
        radius: 20,
        hp,
        maxHp: hp,
        score: 90,
        shootTimer: 1.35,
        phase: rng() * Math.PI * 2
      };
    }
    if (wave >= 2 && roll > 0.38) {
      const hp = 2 + Math.floor(wave / 4);
      return {
        type: 'striker',
        x,
        y: -20,
        vx: (rng() < 0.5 ? -1 : 1) * (85 + wave * 5),
        vy: 96 + wave * 6,
        radius: 15,
        hp,
        maxHp: hp,
        score: 55,
        shootTimer: 1.6,
        phase: rng() * Math.PI * 2
      };
    }
    const hp = 1 + Math.floor(wave / 5);
    return {
      type: 'scout',
      x,
      y: -18,
      vx: 0,
      vy: 118 + wave * 7,
      radius: 13,
      hp,
      maxHp: hp,
      score: 30,
      shootTimer: 99,
      phase: 0
    };
  }

  function applyPowerup(run, kind) {
    const p = run.player;
    if (kind === 'spread') {
      p.weaponLevel = Math.min(3, p.weaponLevel + 1);
      p.weaponTimer = 14;
    } else if (kind === 'shield') {
      p.shield = Math.min(3, p.shield + 1);
    } else if (kind === 'heal') {
      p.hp = Math.min(p.maxHp, p.hp + 1);
    } else if (kind === 'bomb') {
      p.bombs = Math.min(4, p.bombs + 1);
    }
  }

  function triggerNovaBomb(run) {
    if (!run.running || run.over || run.player.bombs <= 0) return { used: false, killed: 0 };
    run.player.bombs -= 1;
    run.enemyBullets = [];
    run.shake = 12;
    let killed = 0;
    for (let i = run.enemies.length - 1; i >= 0; i--) {
      const e = run.enemies[i];
      e.hp -= 12;
      if (e.hp <= 0) {
        run.score += e.score;
        run.waveKills += 1;
        killed += 1;
        if (e.type === 'boss') run.bossActive = false;
        run.enemies.splice(i, 1);
      }
    }
    return { used: true, killed };
  }

  function spawnParticles(run, x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 45 + Math.random() * 140;
      run.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
        color,
        size: 2 + Math.random() * 2.5
      });
    }
  }

  function stepSimulation(run, dt, callbacks = {}, rng = Math.random) {
    if (!run.running || run.over) return;
    run.time += dt;
    if (run.shake > 0) run.shake = Math.max(0, run.shake - dt * 28);

    const p = run.player;
    p.x += (p.targetX - p.x) * Math.min(1, dt * 16);
    p.y += (p.targetY - p.y) * Math.min(1, dt * 16);
    p.x = Math.max(20, Math.min(WIDTH - 20, p.x));
    p.y = Math.max(60, Math.min(HEIGHT - 24, p.y));
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
    if (p.weaponTimer > 0) {
      p.weaponTimer -= dt;
      if (p.weaponTimer <= 0) p.weaponLevel = 1;
    }

    // Stars
    for (const s of run.stars) {
      s.y += s.speed * dt;
      if (s.y > HEIGHT) {
        s.y = -2;
        s.x = rng() * WIDTH;
      }
    }

    // Auto-fire
    run.fireTimer -= dt;
    const fireInterval = p.weaponLevel >= 3 ? 0.14 : 0.17;
    if (run.fireTimer <= 0) {
      run.fireTimer = fireInterval;
      if (p.weaponLevel === 1) {
        run.bullets.push({ x: p.x, y: p.y - 18, vx: 0, vy: -460, dmg: 1 });
      } else if (p.weaponLevel === 2) {
        run.bullets.push({ x: p.x - 10, y: p.y - 14, vx: -20, vy: -470, dmg: 1 });
        run.bullets.push({ x: p.x + 10, y: p.y - 14, vx: 20, vy: -470, dmg: 1 });
      } else {
        run.bullets.push({ x: p.x, y: p.y - 20, vx: 0, vy: -500, dmg: 1.2 });
        run.bullets.push({ x: p.x - 12, y: p.y - 12, vx: -75, vy: -460, dmg: 1 });
        run.bullets.push({ x: p.x + 12, y: p.y - 12, vx: 75, vy: -460, dmg: 1 });
      }
      if (callbacks.onShoot) callbacks.onShoot();
    }

    // Spawn enemies / Bosses
    const isBossWave = run.wave % 5 === 0;
    if (isBossWave && !run.bossActive && run.enemies.length === 0) {
      run.enemies.push(spawnEnemyForWave(run.wave, true, rng));
      run.bossActive = true;
    } else if (!run.bossActive) {
      run.spawnTimer -= dt;
      const rate = Math.max(0.32, 0.92 - run.wave * 0.055);
      if (run.spawnTimer <= 0) {
        run.spawnTimer = rate;
        run.enemies.push(spawnEnemyForWave(run.wave, false, rng));
      }
    }

    // Move player bullets
    for (let i = run.bullets.length - 1; i >= 0; i--) {
      const b = run.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -20 || b.x < -20 || b.x > WIDTH + 20) run.bullets.splice(i, 1);
    }

    // Move enemies & enemy fire
    for (let i = run.enemies.length - 1; i >= 0; i--) {
      const e = run.enemies[i];
      if (e.type === 'boss') {
        if (e.y < 82) e.y += e.vy * dt;
        else {
          e.x += e.vx * dt;
          if (e.x < 48 || e.x > WIDTH - 48) e.vx *= -1;
        }
        e.shootTimer -= dt;
        if (e.shootTimer <= 0) {
          e.shootTimer = 0.95;
          for (let k = -2; k <= 2; k++) {
            run.enemyBullets.push({ x: e.x + k * 10, y: e.y + 24, vx: k * 55, vy: 210 });
          }
        }
      } else {
        e.y += e.vy * dt;
        e.x += e.vx * dt;
        if (e.x < 18 || e.x > WIDTH - 18) e.vx *= -1;
        if (e.type === 'cruiser' || e.type === 'striker') {
          e.shootTimer -= dt;
          if (e.shootTimer <= 0) {
            e.shootTimer = e.type === 'cruiser' ? 1.45 : 1.9;
            run.enemyBullets.push({ x: e.x, y: e.y + 14, vx: 0, vy: 220 + run.wave * 8 });
          }
        }
      }

      if (e.y > HEIGHT + 40) {
        run.enemies.splice(i, 1);
        continue;
      }

      // Bullet vs Enemy collisions
      let destroyed = false;
      for (let j = run.bullets.length - 1; j >= 0; j--) {
        const b = run.bullets[j];
        if (checkCircleHit(e.x, e.y, e.radius, b.x, b.y, 4)) {
          e.hp -= b.dmg;
          run.bullets.splice(j, 1);
          spawnParticles(run, b.x, b.y, '#38BDF8', 4);
          if (e.hp <= 0) {
            destroyed = true;
            break;
          } else if (callbacks.onHit) {
            callbacks.onHit();
          }
        }
      }

      if (destroyed) {
        run.score += e.score;
        run.waveKills += 1;
        spawnParticles(run, e.x, e.y, e.type === 'boss' ? '#F59E0B' : '#EF4444', e.type === 'boss' ? 28 : 12);
        if (e.type === 'boss') {
          run.bossActive = false;
          run.wave += 1;
          run.waveKills = 0;
          run.waveTarget = 10 + run.wave * 3;
          run.shake = 14;
          if (callbacks.onBossKill) callbacks.onBossKill();
        } else {
          if (rng() < 0.14) {
            const kinds = ['spread', 'shield', 'heal', 'bomb'];
            const kind = kinds[Math.floor(rng() * kinds.length)];
            run.powerups.push({ x: e.x, y: e.y, vy: 95, kind, radius: 12 });
          }
          if (run.waveKills >= run.waveTarget && run.wave % 5 !== 0) {
            run.wave += 1;
            run.waveKills = 0;
            run.waveTarget = 10 + run.wave * 3;
          }
        }
        if (callbacks.onEnemyKill) callbacks.onEnemyKill(e);
        run.enemies.splice(i, 1);
        continue;
      }

      // Enemy vs Player collision
      if (p.invuln <= 0 && checkCircleHit(e.x, e.y, e.radius, p.x, p.y, p.radius - 2)) {
        damagePlayer(run, callbacks);
        if (e.type !== 'boss') {
          spawnParticles(run, e.x, e.y, '#EF4444', 10);
          run.enemies.splice(i, 1);
        }
      }
    }

    // Move enemy bullets
    for (let i = run.enemyBullets.length - 1; i >= 0; i--) {
      const eb = run.enemyBullets[i];
      eb.x += eb.vx * dt;
      eb.y += eb.vy * dt;
      if (eb.y > HEIGHT + 20 || eb.x < -20 || eb.x > WIDTH + 20) {
        run.enemyBullets.splice(i, 1);
        continue;
      }
      if (p.invuln <= 0 && checkCircleHit(eb.x, eb.y, 5, p.x, p.y, p.radius - 3)) {
        run.enemyBullets.splice(i, 1);
        damagePlayer(run, callbacks);
      }
    }

    // Move powerups
    for (let i = run.powerups.length - 1; i >= 0; i--) {
      const pu = run.powerups[i];
      pu.y += pu.vy * dt;
      if (pu.y > HEIGHT + 24) {
        run.powerups.splice(i, 1);
        continue;
      }
      if (checkCircleHit(pu.x, pu.y, pu.radius, p.x, p.y, p.radius + 6)) {
        applyPowerup(run, pu.kind);
        spawnParticles(run, pu.x, pu.y, '#10B981', 10);
        if (callbacks.onPowerup) callbacks.onPowerup(pu.kind);
        run.powerups.splice(i, 1);
      }
    }

    // Particles
    for (let i = run.particles.length - 1; i >= 0; i--) {
      const pt = run.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) run.particles.splice(i, 1);
    }
  }

  function damagePlayer(run, callbacks) {
    const p = run.player;
    run.shake = 9;
    p.invuln = 1.0;
    if (p.shield > 0) {
      p.shield -= 1;
      spawnParticles(run, p.x, p.y, '#38BDF8', 12);
      if (callbacks.onHit) callbacks.onHit();
      return;
    }
    p.hp -= 1;
    spawnParticles(run, p.x, p.y, '#EF4444', 16);
    if (p.hp <= 0) {
      run.over = true;
      run.running = false;
      if (callbacks.onGameOver) callbacks.onGameOver();
    } else if (callbacks.onHit) {
      callbacks.onHit();
    }
  }

  function mount(container) {
    const Storage = root.PA.Storage;
    const SFX = root.PA.SFX;
    const Achievements = root.PA.Achievements;
    const Format = root.PA.Format;

    const persist = Storage.getGame('shooter', createPersistentState);
    let run = createRunState();
    let rafId = null;
    let lastTs = 0;
    let keys = {};

    container.innerHTML = `
      <div class="game-screen shooter-screen">
        <div class="stat-strip">
          <div class="stat-box">
            <span class="stat-label">SCORE</span>
            <span class="stat-value accent-amber" id="sh-score">0</span>
          </div>
          <div class="stat-box">
            <span class="stat-label">WAVE</span>
            <span class="stat-value accent-cyan" id="sh-wave">1</span>
          </div>
          <div class="stat-box">
            <span class="stat-label">HULL</span>
            <span class="stat-value accent-coral" id="sh-hp">♥♥♥♥♥</span>
          </div>
        </div>

        <div class="canvas-stage shooter-stage">
          <canvas id="sh-canvas" width="${WIDTH}" height="${HEIGHT}" aria-label="StarViper Space Shooter Canvas"></canvas>
          <div class="board-overlay" id="sh-overlay">
            <h3 id="sh-overlay-title">STARVIPER</h3>
            <p id="sh-overlay-msg">Drag anywhere to fly. Auto-fire engaged. Collect power-ups & unleash Nova Bombs!</p>
            <button class="btn btn-amber" id="sh-start-btn" type="button">Launch Mission</button>
          </div>
        </div>

        <div class="shooter-controls">
          <button class="btn btn-coral" id="sh-bomb-btn" type="button">💥 Nova Bomb (<span id="sh-bombs">2</span>)</button>
          <div class="best-pill">Best: <strong id="sh-best">${Format.number(persist.bestScore)}</strong></div>
        </div>
      </div>
    `;

    const canvas = container.querySelector('#sh-canvas');
    const ctx = canvas.getContext('2d');
    const elScore = container.querySelector('#sh-score');
    const elWave = container.querySelector('#sh-wave');
    const elHp = container.querySelector('#sh-hp');
    const elBombs = container.querySelector('#sh-bombs');
    const elBest = container.querySelector('#sh-best');
    const elOverlay = container.querySelector('#sh-overlay');
    const elOverlayTitle = container.querySelector('#sh-overlay-title');
    const elOverlayMsg = container.querySelector('#sh-overlay-msg');
    const elStartBtn = container.querySelector('#sh-start-btn');
    const elBombBtn = container.querySelector('#sh-bomb-btn');

    function updateHud() {
      elScore.textContent = Format.number(run.score);
      elWave.textContent = `${run.wave}${run.bossActive ? ' BOSS' : ''}`;
      const hearts = '♥'.repeat(Math.max(0, run.player.hp));
      const shields = '◈'.repeat(Math.max(0, run.player.shield));
      elHp.textContent = (hearts || '0') + (shields ? ' ' + shields : '');
      elBombs.textContent = run.player.bombs;
      elBombBtn.disabled = !run.running || run.player.bombs <= 0;
      elBest.textContent = Format.number(persist.bestScore);
    }

    function draw() {
      ctx.save();
      if (run.shake > 0) {
        ctx.translate((Math.random() - 0.5) * run.shake, (Math.random() - 0.5) * run.shake);
      }

      // Deep space background
      ctx.fillStyle = '#0B0F17';
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      // Stars
      for (const s of run.stars) {
        ctx.fillStyle = s.size > 1.5 ? 'rgba(244,242,236,0.75)' : 'rgba(148,163,184,0.45)';
        ctx.fillRect(s.x, s.y, s.size, s.size * 2.2);
      }

      // Powerups
      const puColors = { spread: '#F59E0B', shield: '#0EA5E9', heal: '#10B981', bomb: '#EF4444' };
      const puGlyph = { spread: 'W', shield: 'S', heal: '+', bomb: 'B' };
      for (const pu of run.powerups) {
        ctx.beginPath();
        ctx.arc(pu.x, pu.y, pu.radius, 0, Math.PI * 2);
        ctx.fillStyle = puColors[pu.kind] || '#F59E0B';
        ctx.fill();
        ctx.fillStyle = '#0B0F17';
        ctx.font = 'bold 12px -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(puGlyph[pu.kind] || '*', pu.x, pu.y + 1);
      }

      // Player bullets
      ctx.fillStyle = '#38BDF8';
      for (const b of run.bullets) {
        ctx.fillRect(b.x - 2, b.y - 7, 4, 14);
      }

      // Enemy bullets
      ctx.fillStyle = '#FB7185';
      for (const eb of run.enemyBullets) {
        ctx.beginPath();
        ctx.arc(eb.x, eb.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Enemies
      for (const e of run.enemies) {
        ctx.save();
        ctx.translate(e.x, e.y);
        if (e.type === 'boss') {
          ctx.fillStyle = '#EF4444';
          ctx.beginPath();
          ctx.moveTo(0, 32);
          ctx.lineTo(-34, -10);
          ctx.lineTo(-18, -28);
          ctx.lineTo(18, -28);
          ctx.lineTo(34, -10);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#F59E0B';
          ctx.fillRect(-14, -10, 28, 10);
          // Boss HP bar
          ctx.fillStyle = 'rgba(0,0,0,0.6)';
          ctx.fillRect(-34, -38, 68, 6);
          ctx.fillStyle = '#10B981';
          ctx.fillRect(-34, -38, 68 * Math.max(0, e.hp / e.maxHp), 6);
        } else if (e.type === 'cruiser') {
          ctx.fillStyle = '#F97316';
          ctx.beginPath();
          ctx.moveTo(0, 20);
          ctx.lineTo(-19, -12);
          ctx.lineTo(19, -12);
          ctx.closePath();
          ctx.fill();
        } else if (e.type === 'striker') {
          ctx.fillStyle = '#F59E0B';
          ctx.beginPath();
          ctx.moveTo(0, 15);
          ctx.lineTo(-14, -10);
          ctx.lineTo(0, -4);
          ctx.lineTo(14, -10);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillStyle = '#EF4444';
          ctx.beginPath();
          ctx.moveTo(0, 13);
          ctx.lineTo(-11, -10);
          ctx.lineTo(11, -10);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // Player ship
      const p = run.player;
      if (p.invuln <= 0 || Math.floor(run.time * 16) % 2 === 0) {
        ctx.save();
        ctx.translate(p.x, p.y);
        // Thruster flame
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.moveTo(-6, 14);
        ctx.lineTo(6, 14);
        ctx.lineTo(0, 22 + Math.sin(run.time * 40) * 5);
        ctx.closePath();
        ctx.fill();
        // Wings & fuselage
        ctx.fillStyle = '#F4F2EC';
        ctx.beginPath();
        ctx.moveTo(0, -20);
        ctx.lineTo(16, 14);
        ctx.lineTo(5, 10);
        ctx.lineTo(0, 15);
        ctx.lineTo(-5, 10);
        ctx.lineTo(-16, 14);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#0EA5E9';
        ctx.beginPath();
        ctx.arc(0, -4, 4.5, 0, Math.PI * 2);
        ctx.fill();

        if (p.shield > 0) {
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, 23, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Particles
      for (const pt of run.particles) {
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    const callbacks = {
      onShoot: () => SFX.play('shoot'),
      onHit: () => SFX.play('hit'),
      onEnemyKill: () => {
        SFX.play('explosion');
        persist.totalKills = (persist.totalKills || 0) + 1;
        Storage.getState().stats.totalEnemiesDestroyed = persist.totalKills;
        if (persist.totalKills >= 50) Achievements.unlock('sh_kills50');
        if (run.wave >= 3) Achievements.unlock('sh_wave3');
      },
      onBossKill: () => {
        SFX.play('trophy');
        persist.bossesDefeated = (persist.bossesDefeated || 0) + 1;
        Storage.addTickets(20);
        Achievements.unlock('sh_boss');
      },
      onPowerup: () => SFX.play('powerup'),
      onGameOver: () => {
        SFX.play('gameover');
        if (run.score > persist.bestScore) persist.bestScore = run.score;
        if (run.wave > persist.bestWave) persist.bestWave = run.wave;
        const earnedTickets = Math.min(30, Math.floor(run.score / 250));
        if (earnedTickets > 0) Storage.addTickets(earnedTickets);
        Storage.save();
        elOverlayTitle.textContent = 'MISSION ENDED';
        elOverlayMsg.textContent = `Score: ${Format.number(run.score)} • Wave ${run.wave}${earnedTickets ? ` • +${earnedTickets} Tickets` : ''}`;
        elStartBtn.textContent = 'Fly Again';
        elOverlay.classList.remove('hidden');
        updateHud();
      }
    };

    function loop(ts) {
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      if (run.running) {
        const moveSpd = 260 * dt;
        if (keys.ArrowLeft || keys.KeyA) run.player.targetX -= moveSpd;
        if (keys.ArrowRight || keys.KeyD) run.player.targetX += moveSpd;
        if (keys.ArrowUp || keys.KeyW) run.player.targetY -= moveSpd;
        if (keys.ArrowDown || keys.KeyS) run.player.targetY += moveSpd;
        run.player.targetX = Math.max(20, Math.min(WIDTH - 20, run.player.targetX));
        run.player.targetY = Math.max(60, Math.min(HEIGHT - 24, run.player.targetY));

        stepSimulation(run, dt, callbacks);
        if (run.score > persist.bestScore) persist.bestScore = run.score;
        if (run.wave > persist.bestWave) persist.bestWave = run.wave;
        updateHud();
      }
      draw();
      rafId = requestAnimationFrame(loop);
    }

    function startMission() {
      run = createRunState();
      run.running = true;
      elOverlay.classList.add('hidden');
      SFX.play('powerup');
      updateHud();
    }

    function setPointerTarget(e) {
      if (!run.running) return;
      const rect = canvas.getBoundingClientRect();
      const sx = WIDTH / rect.width;
      const sy = HEIGHT / rect.height;
      run.player.targetX = (e.clientX - rect.left) * sx;
      run.player.targetY = (e.clientY - rect.top) * sy - 24;
    }

    let dragging = false;
    canvas.addEventListener('pointerdown', (e) => {
      dragging = true;
      setPointerTarget(e);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (dragging) setPointerTarget(e);
    });
    const stopDrag = () => { dragging = false; };
    root.addEventListener('pointerup', stopDrag);

    elStartBtn.addEventListener('click', startMission);
    elBombBtn.addEventListener('click', () => {
      const res = triggerNovaBomb(run);
      if (res.used) {
        SFX.play('explosion');
        updateHud();
      }
    });

    const onKeyDown = (e) => {
      keys[e.code] = true;
      if (e.code === 'Space' && run.running) {
        e.preventDefault();
        const res = triggerNovaBomb(run);
        if (res.used) SFX.play('explosion');
      }
    };
    const onKeyUp = (e) => { keys[e.code] = false; };
    root.addEventListener('keydown', onKeyDown);
    root.addEventListener('keyup', onKeyUp);

    updateHud();
    draw();
    rafId = requestAnimationFrame(loop);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      root.removeEventListener('pointerup', stopDrag);
      root.removeEventListener('keydown', onKeyDown);
      root.removeEventListener('keyup', onKeyUp);
      Storage.save();
    };
  }

  return {
    WIDTH,
    HEIGHT,
    createPersistentState,
    createRunState,
    checkCircleHit,
    spawnEnemyForWave,
    applyPowerup,
    triggerNovaBomb,
    stepSimulation,
    mount
  };
});
