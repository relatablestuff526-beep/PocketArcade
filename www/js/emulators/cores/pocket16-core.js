(function (root, factory) {
  const mod = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = mod;
  root.PA = root.PA || {};
  root.PA.EmuPocket16 = mod;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (root) {
  const WIDTH = 256;
  const HEIGHT = 224;

  // 16-color rich fantasy-console palette
  const PAL = [
    '#0C1018', '#1E2738', '#3B4861', '#E2E8F0',
    '#EF4444', '#F97316', '#F59E0B', '#FDE047',
    '#10B981', '#14B8A6', '#0EA5E9', '#38BDF8',
    '#6366F1', '#EC4899', '#92400E', '#FFFBEB'
  ];

  function createCore() {
    let cartId = 'dungeon16';
    let state = null;
    const btn = { up: 0, down: 0, left: 0, right: 0, a: 0, b: 0, start: 0, select: 0 };
    let prevA = 0;

    function sfx(name) {
      if (root.PA && root.PA.SFX) root.PA.SFX.play(name);
    }

    function initCart(id) {
      cartId = id;
      if (id === 'dungeon16') {
        state = {
          tick: 0, room: 1, px: 120, py: 112, dir: 0, hp: 6, maxHp: 6,
          score: 0, keys: 0, swordTimer: 0, invuln: 0, over: false,
          chestTaken: false,
          enemies: [
            { x: 56, y: 64, vx: 1.1, vy: 0.7, hp: 2, kind: 'slime' },
            { x: 184, y: 152, vx: -0.9, vy: 1.0, hp: 2, kind: 'slime' },
            { x: 196, y: 60, vx: -1.3, vy: -0.6, hp: 3, kind: 'knight' }
          ]
        };
      } else if (id === 'outdrive16') {
        state = {
          tick: 0, dist: 0, speed: 2.2, maxSpeed: 6.5, px: 0, score: 0, timeLeft: 45 * 60,
          curve: 0, over: false,
          rivals: [
            { z: 0.25, lane: -0.55, color: 4 },
            { z: 0.58, lane: 0.55, color: 10 },
            { z: 0.88, lane: 0.0, color: 8 }
          ]
        };
      } else {
        // galaga16
        const aliens = [];
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 8; c++) {
            aliens.push({ x: 36 + c * 26, y: 34 + r * 20, row: r, alive: true, dive: 0 });
          }
        }
        state = {
          tick: 0, wave: 1, px: 128, hp: 3, score: 0, over: false,
          dir: 1, fireCd: 0, bullets: [], eBullets: [], aliens
        };
      }
    }

    function loadROM(bytes, meta = {}) {
      let id = meta.cartId || 'dungeon16';
      if (bytes && bytes.length > 0 && bytes.length < 4096) {
        try {
          const text = new TextDecoder().decode(bytes);
          if (text.startsWith('{')) {
            const parsed = JSON.parse(text);
            if (parsed.cartId) id = parsed.cartId;
          }
        } catch (_) {}
      }
      initCart(id);
    }

    function stepDungeon() {
      const s = state;
      if (s.over) {
        if (btn.start || (btn.a && !prevA)) initCart('dungeon16');
        return;
      }
      s.tick++;
      if (s.swordTimer > 0) s.swordTimer--;
      if (s.invuln > 0) s.invuln--;

      const spd = 2.0;
      if (btn.left) { s.px -= spd; s.dir = 3; }
      if (btn.right) { s.px += spd; s.dir = 1; }
      if (btn.up) { s.py -= spd; s.dir = 0; }
      if (btn.down) { s.py += spd; s.dir = 2; }
      s.px = Math.max(20, Math.min(WIDTH - 28, s.px));
      s.py = Math.max(36, Math.min(HEIGHT - 24, s.py));

      if (btn.a && !prevA && s.swordTimer === 0) {
        s.swordTimer = 12;
        sfx('shoot');
      }

      // Sword hitbox
      const sx = s.px + (s.dir === 1 ? 16 : s.dir === 3 ? -16 : 0);
      const sy = s.py + (s.dir === 2 ? 16 : s.dir === 0 ? -16 : 0);

      for (let i = s.enemies.length - 1; i >= 0; i--) {
        const e = s.enemies[i];
        e.x += e.vx;
        e.y += e.vy;
        if (e.x < 22 || e.x > WIDTH - 30) e.vx *= -1;
        if (e.y < 38 || e.y > HEIGHT - 28) e.vy *= -1;

        if (s.swordTimer > 4 && Math.hypot(e.x - sx, e.y - sy) < 20) {
          e.hp--;
          e.vx *= -1.1;
          e.vy *= -1.1;
          sfx('hit');
          if (e.hp <= 0) {
            s.score += e.kind === 'knight' ? 150 : 75;
            s.enemies.splice(i, 1);
            sfx('explosion');
            continue;
          }
        }
        if (s.invuln === 0 && Math.hypot(e.x - s.px, e.y - s.py) < 13) {
          s.hp--;
          s.invuln = 45;
          sfx('hit');
          if (s.hp <= 0) { s.over = true; sfx('gameover'); }
        }
      }

      // Open treasure chest when room cleared
      if (s.enemies.length === 0 && !s.chestTaken && Math.hypot(s.px - 124, s.py - 110) < 18) {
        s.chestTaken = true;
        s.keys++;
        s.score += 300;
        s.hp = Math.min(s.maxHp, s.hp + 1);
        sfx('powerup');
      }

      // Walk through top door once chest taken -> next dungeon floor!
      if (s.chestTaken && s.py <= 40 && Math.abs(s.px - 124) < 24) {
        s.room++;
        s.py = HEIGHT - 32;
        s.chestTaken = false;
        const count = Math.min(6, 2 + s.room);
        s.enemies = [];
        for (let i = 0; i < count; i++) {
          s.enemies.push({
            x: 42 + ((i * 47) % 172),
            y: 52 + ((i * 39) % 110),
            vx: (i % 2 ? 1 : -1) * (1.0 + s.room * 0.15),
            vy: (i % 3 ? 0.9 : -0.9) * (1.0 + s.room * 0.12),
            hp: i % 2 === 0 ? 3 : 2,
            kind: i % 2 === 0 ? 'knight' : 'slime'
          });
        }
        sfx('trophy');
      }
    }

    function stepOutDrive() {
      const s = state;
      if (s.over) {
        if (btn.start || (btn.a && !prevA)) initCart('outdrive16');
        return;
      }
      s.tick++;
      s.timeLeft = Math.max(0, s.timeLeft - 1);
      if (s.timeLeft === 0) { s.over = true; sfx('gameover'); return; }

      const accel = (btn.a || btn.up) ? 0.12 : btn.b ? -0.18 : 0.04;
      s.speed = Math.max(1.2, Math.min(s.maxSpeed, s.speed + accel));
      s.curve = Math.sin(s.dist * 0.008) * 1.1;
      if (btn.left) s.px -= 0.055;
      if (btn.right) s.px += 0.055;
      s.px -= s.curve * 0.008 * (s.speed / 4);
      s.px = Math.max(-1.05, Math.min(1.05, s.px));
      if (Math.abs(s.px) > 0.92) s.speed = Math.max(1.4, s.speed - 0.15);

      s.dist += s.speed;
      s.score = Math.floor(s.dist * 2);

      for (const r of s.rivals) {
        r.z -= s.speed * 0.0045;
        if (r.z < 0.05) {
          if (Math.abs(r.lane - s.px) < 0.32) {
            s.speed = 1.5;
            s.timeLeft = Math.max(0, s.timeLeft - 120);
            sfx('hit');
          } else {
            s.score += 100;
          }
          r.z = 1.0;
          r.lane = ((s.tick * 37) % 3 - 1) * 0.55;
        }
      }
    }

    function stepGalaga() {
      const s = state;
      if (s.over) {
        if (btn.start || (btn.a && !prevA)) initCart('galaga16');
        return;
      }
      s.tick++;
      if (btn.left) s.px = Math.max(16, s.px - 3.2);
      if (btn.right) s.px = Math.min(WIDTH - 16, s.px + 3.2);
      if (s.fireCd > 0) s.fireCd--;
      if ((btn.a || btn.up) && s.fireCd === 0) {
        s.bullets.push({ x: s.px, y: HEIGHT - 32 });
        s.fireCd = 11;
        sfx('shoot');
      }

      let edge = false;
      let aliveCount = 0;
      for (const a of s.aliens) {
        if (!a.alive) continue;
        aliveCount++;
        a.x += s.dir * (0.75 + s.wave * 0.12);
        if (a.x < 16 || a.x > WIDTH - 16) edge = true;
        if (s.tick % Math.max(24, 60 - s.wave * 4) === 0 && Math.random() < 0.18) {
          s.eBullets.push({ x: a.x, y: a.y + 8 });
        }
      }
      if (edge) {
        s.dir *= -1;
        for (const a of s.aliens) { if (a.alive) a.y += 6; }
      }
      if (aliveCount === 0) {
        s.wave++;
        s.score += 500;
        sfx('trophy');
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 8; c++) {
            s.aliens.push({ x: 36 + c * 26, y: 34 + r * 20, row: r, alive: true, dive: 0 });
          }
        }
      }

      for (let i = s.bullets.length - 1; i >= 0; i--) {
        const b = s.bullets[i];
        b.y -= 6;
        if (b.y < 8) { s.bullets.splice(i, 1); continue; }
        for (const a of s.aliens) {
          if (a.alive && Math.abs(a.x - b.x) < 10 && Math.abs(a.y - b.y) < 8) {
            a.alive = false;
            s.bullets.splice(i, 1);
            s.score += (4 - a.row) * 40;
            sfx('explosion');
            break;
          }
        }
      }
      for (let i = s.eBullets.length - 1; i >= 0; i--) {
        const eb = s.eBullets[i];
        eb.y += 3.2;
        if (eb.y > HEIGHT) { s.eBullets.splice(i, 1); continue; }
        if (Math.abs(eb.x - s.px) < 11 && Math.abs(eb.y - (HEIGHT - 22)) < 10) {
          s.eBullets.splice(i, 1);
          s.hp--;
          sfx('hit');
          if (s.hp <= 0) { s.over = true; sfx('gameover'); }
        }
      }
    }

    function stepFrame() {
      if (!state) initCart(cartId);
      if (cartId === 'dungeon16') stepDungeon();
      else if (cartId === 'outdrive16') stepOutDrive();
      else stepGalaga();
      prevA = btn.a;
    }

    function renderToCanvas(ctx) {
      if (!state) initCart(cartId);
      const s = state;
      if (cartId === 'dungeon16') {
        // Stone dungeon floor & walls
        ctx.fillStyle = PAL[1];
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
        ctx.fillStyle = PAL[2];
        ctx.fillRect(14, 30, WIDTH - 28, HEIGHT - 44);
        ctx.fillStyle = '#182230';
        ctx.fillRect(20, 36, WIDTH - 40, HEIGHT - 56);
        // Top door
        ctx.fillStyle = s.chestTaken ? PAL[8] : PAL[14];
        ctx.fillRect(112, 26, 32, 12);
        // Chest when enemies cleared
        if (s.enemies.length === 0 && !s.chestTaken) {
          ctx.fillStyle = PAL[6];
          ctx.fillRect(116, 104, 16, 12);
          ctx.fillStyle = PAL[7];
          ctx.fillRect(122, 108, 4, 4);
        }
        // Enemies
        for (const e of s.enemies) {
          ctx.fillStyle = e.kind === 'knight' ? PAL[4] : PAL[8];
          ctx.fillRect(Math.round(e.x) - 6, Math.round(e.y) - 6, 12, 12);
          ctx.fillStyle = PAL[15];
          ctx.fillRect(Math.round(e.x) - 3, Math.round(e.y) - 3, 2, 2);
          ctx.fillRect(Math.round(e.x) + 1, Math.round(e.y) - 3, 2, 2);
        }
        // Hero
        if (s.invuln === 0 || (s.tick & 4) === 0) {
          ctx.fillStyle = PAL[11];
          ctx.fillRect(Math.round(s.px) - 6, Math.round(s.py) - 6, 12, 12);
          ctx.fillStyle = PAL[7];
          ctx.fillRect(Math.round(s.px) - 4, Math.round(s.py) - 8, 8, 4);
        }
        // Sword arc
        if (s.swordTimer > 0) {
          const sx = s.px + (s.dir === 1 ? 12 : s.dir === 3 ? -18 : -4);
          const sy = s.py + (s.dir === 2 ? 12 : s.dir === 0 ? -18 : -4);
          ctx.fillStyle = PAL[15];
          ctx.fillRect(Math.round(sx), Math.round(sy), s.dir % 2 ? 14 : 8, s.dir % 2 ? 6 : 14);
        }
        // HUD
        ctx.fillStyle = PAL[0];
        ctx.fillRect(0, 0, WIDTH, 24);
        ctx.fillStyle = PAL[4];
        ctx.font = 'bold 10px monospace';
        ctx.fillText('HP:' + '♥'.repeat(Math.max(0, s.hp)), 8, 15);
        ctx.fillStyle = PAL[7];
        ctx.fillText(`FLR ${s.room}  PTS ${s.score}`, 120, 15);
      } else if (cartId === 'outdrive16') {
        // Sky & sunset horizon
        ctx.fillStyle = '#0F1B33';
        ctx.fillRect(0, 0, WIDTH, 92);
        ctx.fillStyle = PAL[5];
        ctx.beginPath();
        ctx.arc(128 - s.curve * 22, 86, 26, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = PAL[8];
        ctx.fillRect(0, 92, WIDTH, HEIGHT - 92);

        // Pseudo-3D road scanlines
        for (let y = 0; y < HEIGHT - 92; y++) {
          const p = (y + 1) / (HEIGHT - 92);
          const roadW = 24 + p * 195;
          const centerX = 128 + s.curve * (1 - p) * (1 - p) * 75 - s.px * p * 54;
          const stripe = Math.floor((1 / p) * 2 + s.dist * 0.18) & 1;
          ctx.fillStyle = stripe ? '#14532D' : '#166534';
          ctx.fillRect(0, 92 + y, WIDTH, 1);
          ctx.fillStyle = stripe ? PAL[4] : PAL[15];
          ctx.fillRect(centerX - roadW / 2 - 6 * p, 92 + y, roadW + 12 * p, 1);
          ctx.fillStyle = stripe ? '#272D3A' : '#1F2430';
          ctx.fillRect(centerX - roadW / 2, 92 + y, roadW, 1);
          if (stripe) {
            ctx.fillStyle = PAL[7];
            ctx.fillRect(centerX - 2 * p, 92 + y, Math.max(1, 4 * p), 1);
          }
        }
        // Rivals
        for (const r of s.rivals) {
          const p = Math.max(0.05, 1 - r.z);
          const y = 92 + p * (HEIGHT - 104);
          const roadW = 24 + p * 195;
          const cx = 128 + s.curve * (1 - p) * (1 - p) * 75 - s.px * p * 54 + r.lane * (roadW * 0.36);
          const w = 10 + p * 28;
          const h = 6 + p * 14;
          ctx.fillStyle = PAL[r.color];
          ctx.fillRect(cx - w / 2, y - h, w, h);
        }
        // Player sports car
        ctx.fillStyle = PAL[6];
        ctx.fillRect(108, HEIGHT - 30, 40, 18);
        ctx.fillStyle = PAL[4];
        ctx.fillRect(112, HEIGHT - 20, 8, 5);
        ctx.fillRect(136, HEIGHT - 20, 8, 5);
        ctx.fillStyle = PAL[15];
        ctx.font = 'bold 10px monospace';
        ctx.fillText(`SPD ${Math.round(s.speed * 42)}   TIME ${Math.ceil(s.timeLeft / 60)}s   ${s.score}`, 8, 16);
      } else {
        // Star Galaga 16
        ctx.fillStyle = PAL[0];
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
        ctx.fillStyle = PAL[2];
        for (let i = 0; i < 24; i++) {
          ctx.fillRect((i * 53) % WIDTH, ((i * 71 + s.tick * 2) % HEIGHT), 2, 2);
        }
        for (const a of s.aliens) {
          if (!a.alive) continue;
          ctx.fillStyle = PAL[4 + a.row * 2];
          ctx.fillRect(Math.round(a.x) - 7, Math.round(a.y) - 5, 14, 10);
          ctx.fillStyle = PAL[15];
          ctx.fillRect(Math.round(a.x) - 4, Math.round(a.y) - 2, 2, 2);
          ctx.fillRect(Math.round(a.x) + 2, Math.round(a.y) - 2, 2, 2);
        }
        ctx.fillStyle = PAL[7];
        for (const b of s.bullets) ctx.fillRect(b.x - 1, b.y - 6, 3, 8);
        ctx.fillStyle = PAL[13];
        for (const eb of s.eBullets) ctx.fillRect(eb.x - 2, eb.y - 2, 4, 6);
        // Player fighter
        ctx.fillStyle = PAL[11];
        ctx.fillRect(Math.round(s.px) - 9, HEIGHT - 22, 18, 8);
        ctx.fillStyle = PAL[15];
        ctx.fillRect(Math.round(s.px) - 3, HEIGHT - 28, 6, 10);
        ctx.fillStyle = PAL[15];
        ctx.font = 'bold 10px monospace';
        ctx.fillText(`WAVE ${s.wave}  HP:${'♥'.repeat(Math.max(0, s.hp))}  SCORE ${s.score}`, 8, 16);
      }

      if (s.over) {
        ctx.fillStyle = 'rgba(0,0,0,0.72)';
        ctx.fillRect(36, 86, WIDTH - 72, 52);
        ctx.fillStyle = PAL[6];
        ctx.font = 'bold 14px monospace';
        ctx.fillText('GAME OVER', 88, 108);
        ctx.fillStyle = PAL[15];
        ctx.font = '10px monospace';
        ctx.fillText('PRESS START OR A', 74, 126);
      }
    }

    function setButton(name, pressed) {
      if (name in btn) btn[name] = pressed ? 1 : 0;
    }

    function saveState() {
      return { cartId, state: JSON.parse(JSON.stringify(state)) };
    }

    function loadState(st) {
      if (!st || !st.state) return false;
      cartId = st.cartId || cartId;
      state = JSON.parse(JSON.stringify(st.state));
      return true;
    }

    return {
      system: 'p16',
      width: WIDTH,
      height: HEIGHT,
      loadROM,
      stepFrame,
      renderToCanvas,
      getState: () => state,
      setButton,
      saveState,
      loadState,
      reset: () => initCart(cartId),
      destroy() {}
    };
  }

  return { WIDTH, HEIGHT, createCore };
});
