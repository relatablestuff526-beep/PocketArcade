(function (root, factory) {
  const mod = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = mod;
  root.PA = root.PA || {};
  root.PA.IdleMiner = mod;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (root) {
  const SECTORS = [
    { id: 0, name: 'Iron Belt', oreValue: 2, unlockCost: 0, color: '#94A3B8', accent: '#F59E0B' },
    { id: 1, name: 'Cobalt Ring', oreValue: 12, unlockCost: 600, color: '#38BDF8', accent: '#0EA5E9' },
    { id: 2, name: 'Titan Ice', oreValue: 65, unlockCost: 8500, color: '#67E8F9', accent: '#14B8A6' },
    { id: 3, name: 'Aurum Rift', oreValue: 380, unlockCost: 95000, color: '#FBBF24', accent: '#F97316' },
    { id: 4, name: 'Singularity Core', oreValue: 2400, unlockCost: 1200000, color: '#FB7185', accent: '#EF4444' }
  ];

  const UPGRADES = [
    { id: 'fleet', name: 'Mining Ship', desc: '+1 autonomous miner ship', baseCost: 25, growth: 1.48, max: 14, icon: '🛰️' },
    { id: 'laser', name: 'Plasma Beam', desc: '+35% ore extraction rate', baseCost: 35, growth: 1.24, max: 50, icon: '⚡' },
    { id: 'speed', name: 'Ion Thrusters', desc: '+22% ship cruise speed', baseCost: 45, growth: 1.26, max: 40, icon: '🚀' },
    { id: 'cargo', name: 'Cargo Pods', desc: '+45% payload per trip', baseCost: 60, growth: 1.25, max: 50, icon: '📦' },
    { id: 'refinery', name: 'Ore Refinery', desc: '+50% ore credit value', baseCost: 120, growth: 1.32, max: 40, icon: '🏭' }
  ];

  function createDefaultState() {
    return {
      credits: 0,
      lifetimeCredits: 0,
      sectorIndex: 0,
      unlockedSectors: 1,
      upgrades: {
        fleet: 1,
        laser: 1,
        speed: 1,
        cargo: 1,
        refinery: 1
      },
      lastTickAt: Date.now()
    };
  }

  function getUpgradeCost(upgradeId, level) {
    const u = UPGRADES.find((item) => item.id === upgradeId);
    if (!u) return Infinity;
    return Math.floor(u.baseCost * Math.pow(u.growth, Math.max(0, level - 1)));
  }

  function getIncomePerSecond(state) {
    const sector = SECTORS[state.sectorIndex] || SECTORS[0];
    const u = state.upgrades;
    const ships = Math.max(1, u.fleet || 1);
    const laserMult = 1 + ((u.laser || 1) - 1) * 0.35;
    const speedMult = 1 + ((u.speed || 1) - 1) * 0.22;
    const cargoMult = 1 + ((u.cargo || 1) - 1) * 0.45;
    const refineryMult = 1 + ((u.refinery || 1) - 1) * 0.5;
    return ships * sector.oreValue * laserMult * speedMult * cargoMult * refineryMult * 0.85;
  }

  function applyTick(state, deltaSec) {
    if (deltaSec <= 0) return 0;
    const gain = getIncomePerSecond(state) * deltaSec;
    state.credits += gain;
    state.lifetimeCredits += gain;
    state.lastTickAt = Date.now();
    return gain;
  }

  function computeOfflineEarnings(state, nowMs = Date.now()) {
    const elapsedSec = Math.min(86400, Math.max(0, (nowMs - (state.lastTickAt || nowMs)) / 1000));
    if (elapsedSec < 15) return { elapsedSec: 0, earned: 0 };
    const earned = Math.floor(getIncomePerSecond(state) * elapsedSec * 0.85);
    return { elapsedSec, earned };
  }

  function buyUpgrade(state, upgradeId) {
    const u = UPGRADES.find((item) => item.id === upgradeId);
    if (!u) return { ok: false };
    const lvl = state.upgrades[upgradeId] || 1;
    if (lvl >= u.max) return { ok: false, maxed: true };
    const cost = getUpgradeCost(upgradeId, lvl);
    if (state.credits < cost) return { ok: false, cost };
    state.credits -= cost;
    state.upgrades[upgradeId] = lvl + 1;
    return { ok: true, level: lvl + 1, cost };
  }

  function unlockOrSelectSector(state, sectorId) {
    const sector = SECTORS[sectorId];
    if (!sector) return { ok: false };
    if (sectorId < state.unlockedSectors) {
      state.sectorIndex = sectorId;
      return { ok: true, switched: true };
    }
    if (sectorId === state.unlockedSectors && state.credits >= sector.unlockCost) {
      state.credits -= sector.unlockCost;
      state.unlockedSectors += 1;
      state.sectorIndex = sectorId;
      return { ok: true, unlocked: true };
    }
    return { ok: false };
  }

  function manualMineBoost(state) {
    const gain = Math.max(2, Math.round(getIncomePerSecond(state) * 0.6 + SECTORS[state.sectorIndex].oreValue * 2));
    state.credits += gain;
    state.lifetimeCredits += gain;
    return gain;
  }

  function mount(container) {
    const Storage = root.PA.Storage;
    const Format = root.PA.Format;
    const SFX = root.PA.SFX;
    const Achievements = root.PA.Achievements;

    const state = Storage.getGame('idle', createDefaultState);

    container.innerHTML = `
      <div class="game-screen idle-screen">
        <div class="stat-strip">
          <div class="stat-box">
            <span class="stat-label">ORE CREDITS</span>
            <span class="stat-value accent-amber" id="idle-credits">0</span>
          </div>
          <div class="stat-box">
            <span class="stat-label">INCOME / SEC</span>
            <span class="stat-value accent-emerald" id="idle-ips">0/s</span>
          </div>
          <div class="stat-box">
            <span class="stat-label">SECTOR</span>
            <span class="stat-value accent-cyan" id="idle-sector-name">Iron Belt</span>
          </div>
        </div>

        <div class="canvas-stage idle-stage">
          <canvas id="idle-canvas" width="360" height="220" aria-label="Orbit Miner Live Fleet Canvas"></canvas>
          <button class="idle-boost-pill" id="idle-boost-btn" type="button">⛏️ Tap Asteroid for Bonus Ore</button>
        </div>

        <div class="sector-strip" id="idle-sectors"></div>

        <h2 class="section-heading">Fleet & Refinery Upgrades</h2>
        <div class="upgrade-list" id="idle-upgrades"></div>
      </div>
    `;

    const canvas = container.querySelector('#idle-canvas');
    const ctx = canvas.getContext('2d');
    const elCredits = container.querySelector('#idle-credits');
    const elIps = container.querySelector('#idle-ips');
    const elSectorName = container.querySelector('#idle-sector-name');
    const elSectors = container.querySelector('#idle-sectors');
    const elUpgrades = container.querySelector('#idle-upgrades');
    const elBoostBtn = container.querySelector('#idle-boost-btn');

    let rafId = null;
    let t = 0;
    let flashBoost = 0;

    const asteroids = Array.from({ length: 6 }, (_, i) => ({
      angle: (Math.PI * 2 * i) / 6,
      dist: 76 + (i % 2) * 20,
      radius: 12 + (i % 3) * 4,
      speed: 0.25 + (i % 3) * 0.08
    }));

    function drawFleet(dt) {
      t += dt;
      if (flashBoost > 0) flashBoost = Math.max(0, flashBoost - dt * 3);
      const sector = SECTORS[state.sectorIndex] || SECTORS[0];
      const cx = canvas.width / 2;
      const cy = canvas.height / 2;

      ctx.fillStyle = '#0D121A';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Orbit rings
      ctx.strokeStyle = 'rgba(148,163,184,0.14)';
      ctx.lineWidth = 1;
      [76, 96].forEach((r) => {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      });

      // Asteroids
      const astPos = asteroids.map((a) => {
        const ang = a.angle + t * a.speed;
        const x = cx + Math.cos(ang) * a.dist * 1.45;
        const y = cy + Math.sin(ang) * a.dist * 0.78;
        ctx.fillStyle = sector.color;
        ctx.beginPath();
        ctx.arc(x, y, a.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.arc(x - 3, y - 2, a.radius * 0.35, 0, Math.PI * 2);
        ctx.fill();
        return { x, y };
      });

      // Mining ships + laser beams
      const shipCount = Math.max(1, state.upgrades.fleet || 1);
      const speedFactor = 0.75 + (state.upgrades.speed - 1) * 0.08;
      for (let i = 0; i < shipCount; i++) {
        const target = astPos[i % astPos.length];
        const cycle = (t * speedFactor + i * 0.37) % 2;
        const progress = cycle < 1 ? cycle : 2 - cycle;
        const sx = cx + (target.x - cx) * (0.22 + progress * 0.64);
        const sy = cy + (target.y - cy) * (0.22 + progress * 0.64);

        if (progress > 0.72) {
          ctx.strokeStyle = sector.accent;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(target.x, target.y);
          ctx.stroke();
        }

        ctx.fillStyle = '#F4F2EC';
        ctx.beginPath();
        ctx.arc(sx, sy, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Mothership station
      ctx.fillStyle = flashBoost > 0 ? '#FBBF24' : '#E2E8F0';
      ctx.beginPath();
      ctx.arc(cx, cy, 18 + flashBoost * 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = sector.accent;
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fill();
    }

    function renderSectors() {
      elSectors.innerHTML = SECTORS.map((s) => {
        const unlocked = s.id < state.unlockedSectors;
        const nextUnlock = s.id === state.unlockedSectors;
        const active = s.id === state.sectorIndex;
        const canUnlock = nextUnlock && state.credits >= s.unlockCost;
        let label = s.name;
        if (!unlocked) label += ` (${Format.number(s.unlockCost)})`;
        return `
          <button type="button"
            class="sector-pill ${active ? 'active' : ''} ${canUnlock ? 'can-unlock' : ''}"
            data-sector="${s.id}"
            ${unlocked || canUnlock ? '' : 'disabled'}>
            ${unlocked ? '🪐' : '🔒'} ${label}
          </button>
        `;
      }).join('');
    }

    function renderUpgrades() {
      elUpgrades.innerHTML = UPGRADES.map((u) => {
        const lvl = state.upgrades[u.id] || 1;
        const maxed = lvl >= u.max;
        const cost = getUpgradeCost(u.id, lvl);
        const affordable = !maxed && state.credits >= cost;
        return `
          <button type="button" class="upgrade-card ${affordable ? 'affordable' : ''}" data-up="${u.id}" ${affordable ? '' : 'disabled'}>
            <div class="upgrade-icon">${u.icon}</div>
            <div class="upgrade-info">
              <div class="upgrade-title">${u.name} <span class="count-pill">Lv ${lvl}/${u.max}</span></div>
              <div class="upgrade-desc">${u.desc}</div>
            </div>
            <div class="upgrade-cost">
              <span class="cost-val">${maxed ? 'MAX' : Format.number(cost)}</span>
              <span class="cost-qty">${maxed ? '★' : 'UP'}</span>
            </div>
          </button>
        `;
      }).join('');
    }

    function renderStats() {
      elCredits.textContent = Format.number(state.credits);
      elIps.textContent = Format.number(getIncomePerSecond(state)) + '/s';
      elSectorName.textContent = SECTORS[state.sectorIndex].name;
      renderSectors();
      renderUpgrades();
    }

    elSectors.addEventListener('click', (e) => {
      const btn = e.target.closest('.sector-pill');
      if (!btn || btn.disabled) return;
      const res = unlockOrSelectSector(state, Number(btn.dataset.sector));
      if (res.ok) {
        SFX.play(res.unlocked ? 'trophy' : 'switch');
        if (state.unlockedSectors >= 2) Achievements.unlock('idle_sector2');
        Storage.save();
        renderStats();
      }
    });

    elUpgrades.addEventListener('click', (e) => {
      const btn = e.target.closest('.upgrade-card');
      if (!btn || btn.disabled) return;
      const res = buyUpgrade(state, btn.dataset.up);
      if (res.ok) {
        SFX.play('upgrade');
        if (state.upgrades.fleet >= 5) Achievements.unlock('idle_fleet');
        Storage.save();
        renderStats();
      }
    });

    function triggerManualMine() {
      const gain = manualMineBoost(state);
      flashBoost = 1;
      SFX.play('tap');
      elBoostBtn.textContent = `⛏️ +${Format.number(gain)} Ore Mined!`;
      if (state.lifetimeCredits >= 1000000) Achievements.unlock('idle_million');
      renderStats();
    }

    elBoostBtn.addEventListener('click', triggerManualMine);
    canvas.addEventListener('pointerdown', triggerManualMine);

    let lastTs = 0;
    let uiTimer = 0;
    function loop(ts) {
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.1, (ts - lastTs) / 1000);
      lastTs = ts;
      applyTick(state, dt);
      if (state.lifetimeCredits >= 1000000) Achievements.unlock('idle_million');
      drawFleet(dt);
      uiTimer += dt;
      if (uiTimer >= 0.25) {
        uiTimer = 0;
        renderStats();
      }
      rafId = requestAnimationFrame(loop);
    }

    renderStats();
    rafId = requestAnimationFrame(loop);
    const saveTimer = setInterval(() => Storage.save(), 3000);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      clearInterval(saveTimer);
      state.lastTickAt = Date.now();
      Storage.save();
    };
  }

  return {
    SECTORS,
    UPGRADES,
    createDefaultState,
    getUpgradeCost,
    getIncomePerSecond,
    applyTick,
    computeOfflineEarnings,
    buyUpgrade,
    unlockOrSelectSector,
    manualMineBoost,
    mount
  };
});
