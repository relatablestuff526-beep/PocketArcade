(function (root, factory) {
  const mod = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = mod;
  root.PA = root.PA || {};
  root.PA.Clicker = mod;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (root) {
  const UPGRADES = [
    { id: 'glove', name: 'Kinetic Gauntlet', desc: '+1 Tap Power', type: 'tap', baseCost: 15, power: 1, growth: 1.15, icon: '🥊' },
    { id: 'drone', name: 'Spark Drone', desc: '+1 Energy / sec', type: 'eps', baseCost: 30, power: 1, growth: 1.15, icon: '🤖' },
    { id: 'capacitor', name: 'Plasma Capacitor', desc: '+5 Tap Power', type: 'tap', baseCost: 140, power: 5, growth: 1.16, icon: '🔋' },
    { id: 'solar', name: 'Orbital Array', desc: '+8 Energy / sec', type: 'eps', baseCost: 320, power: 8, growth: 1.16, icon: '☀️' },
    { id: 'drill', name: 'Quantum Drill', desc: '+35 Energy / sec', type: 'eps', baseCost: 1800, power: 35, growth: 1.17, icon: '⚙️' },
    { id: 'lens', name: 'Photon Amplifier', desc: '+30 Tap Power', type: 'tap', baseCost: 4200, power: 30, growth: 1.17, icon: '🔬' },
    { id: 'fusion', name: 'Fusion Torus', desc: '+180 Energy / sec', type: 'eps', baseCost: 14500, power: 180, growth: 1.18, icon: '⚛️' },
    { id: 'hypernova', name: 'Hypernova Core', desc: '+950 Energy / sec', type: 'eps', baseCost: 85000, power: 950, growth: 1.2, icon: '🌌' }
  ];

  const NOVA_THRESHOLD = 25000;

  function createDefaultState() {
    const owned = {};
    UPGRADES.forEach((u) => { owned[u.id] = 0; });
    return {
      energy: 0,
      runEarned: 0,
      lifetimeEarned: 0,
      totalTaps: 0,
      starShards: 0,
      novas: 0,
      owned,
      lastTickAt: Date.now()
    };
  }

  function getPrestigeMultiplier(state) {
    return 1 + (state.starShards || 0) * 0.25;
  }

  function getUpgradeCost(upgrade, count) {
    return Math.floor(upgrade.baseCost * Math.pow(upgrade.growth, count));
  }

  function getBulkCost(upgrade, ownedCount, qty) {
    let total = 0;
    for (let i = 0; i < qty; i++) {
      total += getUpgradeCost(upgrade, ownedCount + i);
    }
    return total;
  }

  function getMaxAffordable(upgrade, ownedCount, energy) {
    let qty = 0;
    let spent = 0;
    while (qty < 100) {
      const next = getUpgradeCost(upgrade, ownedCount + qty);
      if (spent + next > energy) break;
      spent += next;
      qty++;
    }
    return { qty, cost: spent };
  }

  function getStats(state) {
    let baseTap = 1;
    let baseEps = 0;
    for (const u of UPGRADES) {
      const count = (state.owned && state.owned[u.id]) || 0;
      if (u.type === 'tap') baseTap += u.power * count;
      else baseEps += u.power * count;
    }
    const mult = getPrestigeMultiplier(state);
    return {
      tapPower: baseTap * mult,
      eps: baseEps * mult,
      prestigeMult: mult
    };
  }

  function computePendingShards(state) {
    if ((state.runEarned || 0) < NOVA_THRESHOLD) return 0;
    return Math.floor(Math.sqrt(state.runEarned / NOVA_THRESHOLD) * 4);
  }

  function applyTap(state, feverMult = 1, rng = Math.random) {
    const { tapPower } = getStats(state);
    const isCrit = rng() < 0.12;
    const gain = Math.max(1, Math.round(tapPower * feverMult * (isCrit ? 3 : 1)));
    state.energy += gain;
    state.runEarned += gain;
    state.lifetimeEarned += gain;
    state.totalTaps += 1;
    return { gain, isCrit };
  }

  function applyTick(state, deltaSec) {
    if (deltaSec <= 0) return 0;
    const { eps } = getStats(state);
    if (eps <= 0) return 0;
    const gain = eps * deltaSec;
    state.energy += gain;
    state.runEarned += gain;
    state.lifetimeEarned += gain;
    state.lastTickAt = Date.now();
    return gain;
  }

  function computeOfflineEarnings(state, nowMs = Date.now()) {
    const elapsedSec = Math.min(86400, Math.max(0, (nowMs - (state.lastTickAt || nowMs)) / 1000));
    if (elapsedSec < 15) return { elapsedSec: 0, earned: 0 };
    const { eps } = getStats(state);
    const earned = Math.floor(eps * elapsedSec * 0.75);
    return { elapsedSec, earned };
  }

  function buyUpgrade(state, upgradeId, qty = 1) {
    const u = UPGRADES.find((item) => item.id === upgradeId);
    if (!u) return { ok: false, bought: 0, cost: 0 };
    const ownedCount = state.owned[u.id] || 0;
    let countToBuy = qty;
    let cost = 0;
    if (qty === 'max') {
      const res = getMaxAffordable(u, ownedCount, state.energy);
      countToBuy = res.qty;
      cost = res.cost;
    } else {
      cost = getBulkCost(u, ownedCount, countToBuy);
    }
    if (countToBuy <= 0 || state.energy < cost) {
      return { ok: false, bought: 0, cost };
    }
    state.energy -= cost;
    state.owned[u.id] = ownedCount + countToBuy;
    return { ok: true, bought: countToBuy, cost };
  }

  function performNova(state) {
    const shards = computePendingShards(state);
    if (shards <= 0) return { ok: false, shards: 0 };
    const owned = {};
    UPGRADES.forEach((u) => { owned[u.id] = 0; });
    state.starShards = (state.starShards || 0) + shards;
    state.novas = (state.novas || 0) + 1;
    state.energy = 0;
    state.runEarned = 0;
    state.owned = owned;
    state.lastTickAt = Date.now();
    return { ok: true, shards };
  }

  function mount(container) {
    const Storage = root.PA.Storage;
    const Format = root.PA.Format;
    const SFX = root.PA.SFX;
    const Achievements = root.PA.Achievements;

    const state = Storage.getGame('clicker', createDefaultState);
    let buyMode = 1; // 1 | 10 | 'max'
    let fever = 0; // 0..100
    let lastTapTime = 0;

    container.innerHTML = `
      <div class="game-screen clicker-screen">
        <div class="stat-strip">
          <div class="stat-box">
            <span class="stat-label">ENERGY</span>
            <span class="stat-value accent-amber" id="clk-energy">0</span>
          </div>
          <div class="stat-box">
            <span class="stat-label">PER SEC</span>
            <span class="stat-value" id="clk-eps">0/s</span>
          </div>
          <div class="stat-box">
            <span class="stat-label">SHARDS</span>
            <span class="stat-value accent-cyan" id="clk-shards">0</span>
          </div>
        </div>

        <div class="clicker-stage" id="clk-stage">
          <div class="fever-bar-wrap">
            <div class="fever-bar-label">
              <span>FEVER OVERDRIVE</span>
              <strong id="clk-fever-mult">1.0x</strong>
            </div>
            <div class="progress-track">
              <div class="progress-fill amber" id="clk-fever-fill" style="width:0%"></div>
            </div>
          </div>

          <button class="cosmic-core-btn" id="clk-core-btn" type="button" aria-label="Tap Cosmic Core">
            <span class="core-ring ring-outer"></span>
            <span class="core-ring ring-inner"></span>
            <span class="core-orb">
              <span class="core-glyph">⚡</span>
              <span class="core-tap-label" id="clk-tap-power">+1 / tap</span>
            </span>
          </button>

          <div class="nova-banner" id="clk-nova-banner">
            <div>
              <strong>Nova Prestige</strong>
              <span id="clk-nova-desc">Reach 25K run energy to claim Star Shards</span>
            </div>
            <button class="btn btn-amber btn-sm" id="clk-nova-btn" type="button" disabled>Nova</button>
          </div>
        </div>

        <div class="panel-header-row">
          <h2 class="section-heading">Core Upgrades</h2>
          <div class="seg-control" id="clk-buy-mode">
            <button type="button" data-qty="1" class="active">1x</button>
            <button type="button" data-qty="10">10x</button>
            <button type="button" data-qty="max">MAX</button>
          </div>
        </div>

        <div class="upgrade-list" id="clk-upgrades"></div>
      </div>
    `;

    const elEnergy = container.querySelector('#clk-energy');
    const elEps = container.querySelector('#clk-eps');
    const elShards = container.querySelector('#clk-shards');
    const elTapPower = container.querySelector('#clk-tap-power');
    const elFeverFill = container.querySelector('#clk-fever-fill');
    const elFeverMult = container.querySelector('#clk-fever-mult');
    const elStage = container.querySelector('#clk-stage');
    const elCoreBtn = container.querySelector('#clk-core-btn');
    const elUpgrades = container.querySelector('#clk-upgrades');
    const elNovaDesc = container.querySelector('#clk-nova-desc');
    const elNovaBtn = container.querySelector('#clk-nova-btn');

    function getFeverMult() {
      if (fever >= 95) return 5;
      if (fever >= 70) return 3;
      if (fever >= 40) return 2;
      if (fever >= 15) return 1.5;
      return 1;
    }

    function spawnFloatText(x, y, text, isCrit) {
      const span = document.createElement('span');
      span.className = 'float-popup' + (isCrit ? ' crit' : '');
      span.textContent = text;
      span.style.left = x + 'px';
      span.style.top = y + 'px';
      elStage.appendChild(span);
      setTimeout(() => span.remove(), 700);
    }

    function renderUpgrades() {
      elUpgrades.innerHTML = UPGRADES.map((u) => {
        const owned = state.owned[u.id] || 0;
        let qty = buyMode;
        let cost = 0;
        let displayQty = 1;
        if (buyMode === 'max') {
          const res = getMaxAffordable(u, owned, state.energy);
          displayQty = Math.max(1, res.qty);
          cost = res.qty > 0 ? res.cost : getUpgradeCost(u, owned);
        } else {
          displayQty = qty;
          cost = getBulkCost(u, owned, qty);
        }
        const canAfford = state.energy >= cost && (buyMode !== 'max' || getMaxAffordable(u, owned, state.energy).qty > 0);
        return `
          <button class="upgrade-card ${canAfford ? 'affordable' : ''}" data-upgrade="${u.id}" type="button" ${canAfford ? '' : 'disabled'}>
            <div class="upgrade-icon">${u.icon}</div>
            <div class="upgrade-info">
              <div class="upgrade-title">${u.name} <span class="count-pill">Lv ${owned}</span></div>
              <div class="upgrade-desc">${u.desc}</div>
            </div>
            <div class="upgrade-cost">
              <span class="cost-val">${Format.number(cost)}</span>
              <span class="cost-qty">+${displayQty}</span>
            </div>
          </button>
        `;
      }).join('');
    }

    function renderStats() {
      const stats = getStats(state);
      const mult = getFeverMult();
      elEnergy.textContent = Format.number(state.energy);
      elEps.textContent = Format.number(stats.eps) + '/s';
      elShards.textContent = `${state.starShards} (${stats.prestigeMult.toFixed(2)}x)`;
      elTapPower.textContent = `+${Format.number(Math.round(stats.tapPower * mult))} / tap`;
      elFeverFill.style.width = `${Math.min(100, Math.round(fever))}%`;
      elFeverMult.textContent = `${mult.toFixed(1)}x`;
      elCoreBtn.classList.toggle('fever-hot', mult >= 3);

      const pending = computePendingShards(state);
      if (pending > 0) {
        elNovaDesc.textContent = `Claim +${pending} Star Shards (+${pending * 25}% permanent boost)`;
        elNovaBtn.disabled = false;
        elNovaBtn.textContent = `Nova +${pending}`;
      } else {
        const pct = Math.min(100, Math.floor((state.runEarned / NOVA_THRESHOLD) * 100));
        elNovaDesc.textContent = `Nova charge: ${pct}% (${Format.number(state.runEarned)} / ${Format.number(NOVA_THRESHOLD)})`;
        elNovaBtn.disabled = true;
        elNovaBtn.textContent = 'Nova';
      }

      // Fast-path enable/disable without full re-render on every tick
      const buttons = elUpgrades.querySelectorAll('.upgrade-card');
      if (buttons.length !== UPGRADES.length) {
        renderUpgrades();
      } else {
        buttons.forEach((btn, idx) => {
          const u = UPGRADES[idx];
          const owned = state.owned[u.id] || 0;
          let cost = 0;
          let displayQty = 1;
          let affordable = false;
          if (buyMode === 'max') {
            const res = getMaxAffordable(u, owned, state.energy);
            displayQty = Math.max(1, res.qty);
            cost = res.qty > 0 ? res.cost : getUpgradeCost(u, owned);
            affordable = res.qty > 0;
          } else {
            displayQty = buyMode;
            cost = getBulkCost(u, owned, buyMode);
            affordable = state.energy >= cost;
          }
          btn.disabled = !affordable;
          btn.classList.toggle('affordable', affordable);
          btn.querySelector('.count-pill').textContent = `Lv ${owned}`;
          btn.querySelector('.cost-val').textContent = Format.number(cost);
          btn.querySelector('.cost-qty').textContent = `+${displayQty}`;
        });
      }
    }

    elCoreBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const now = Date.now();
      const dt = now - lastTapTime;
      lastTapTime = now;
      fever = Math.min(100, fever + (dt < 260 ? 9 : 5));
      const mult = getFeverMult();
      const res = applyTap(state, mult);
      SFX.play(res.isCrit ? 'crit' : 'tap');

      elCoreBtn.classList.remove('pulse');
      void elCoreBtn.offsetWidth;
      elCoreBtn.classList.add('pulse');

      const rect = elStage.getBoundingClientRect();
      const px = e.clientX ? e.clientX - rect.left : rect.width / 2;
      const py = e.clientY ? e.clientY - rect.top - 12 : rect.height / 2;
      spawnFloatText(px, py, (res.isCrit ? 'CRIT +' : '+') + Format.number(res.gain), res.isCrit);

      if (state.totalTaps >= 100) Achievements.unlock('click_100');
      if (mult >= 5) Achievements.unlock('click_fever');
      if (state.totalTaps % 25 === 0) Storage.addTickets(2);

      Storage.save();
      renderStats();
    });

    elUpgrades.addEventListener('click', (e) => {
      const btn = e.target.closest('.upgrade-card');
      if (!btn || btn.disabled) return;
      const id = btn.dataset.upgrade;
      const res = buyUpgrade(state, id, buyMode);
      if (res.ok) {
        SFX.play('upgrade');
        Storage.save();
        renderStats();
      }
    });

    container.querySelector('#clk-buy-mode').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-qty]');
      if (!btn) return;
      const q = btn.dataset.qty;
      buyMode = q === 'max' ? 'max' : Number(q);
      container.querySelectorAll('#clk-buy-mode button').forEach((b) => b.classList.toggle('active', b === btn));
      renderUpgrades();
    });

    elNovaBtn.addEventListener('click', () => {
      const res = performNova(state);
      if (res.ok) {
        SFX.play('trophy');
        Storage.addTickets(15);
        Achievements.unlock('click_nova');
        Storage.save();
        renderUpgrades();
        renderStats();
      }
    });

    renderUpgrades();
    renderStats();

    let lastFrame = Date.now();
    const interval = setInterval(() => {
      const now = Date.now();
      const dt = Math.min(1, (now - lastFrame) / 1000);
      lastFrame = now;
      applyTick(state, dt);
      if (fever > 0) {
        fever = Math.max(0, fever - dt * 14);
      }
      renderStats();
    }, 100);

    const saveTimer = setInterval(() => Storage.save(), 3000);

    return () => {
      clearInterval(interval);
      clearInterval(saveTimer);
      state.lastTickAt = Date.now();
      Storage.save();
    };
  }

  return {
    UPGRADES,
    NOVA_THRESHOLD,
    createDefaultState,
    getPrestigeMultiplier,
    getUpgradeCost,
    getBulkCost,
    getMaxAffordable,
    getStats,
    computePendingShards,
    applyTap,
    applyTick,
    computeOfflineEarnings,
    buyUpgrade,
    performNova,
    mount
  };
});
