(function (root, factory) {
  const mod = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = mod;
  root.PA = root.PA || {};
  root.PA.Tycoon = mod;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (root) {
  const SHOPS = [
    { id: 'coffee', name: 'Espresso Cart', icon: '☕', baseCost: 10, baseRev: 4, baseTime: 1.5, managerCost: 85, growth: 1.13 },
    { id: 'burger', name: 'Smash Burger', icon: '🍔', baseCost: 120, baseRev: 32, baseTime: 3.0, managerCost: 650, growth: 1.14 },
    { id: 'ramen', name: 'Ramen Bar', icon: '🍜', baseCost: 1100, baseRev: 210, baseTime: 5.0, managerCost: 4800, growth: 1.15 },
    { id: 'gelato', name: 'Gelato Stand', icon: '🍨', baseCost: 9500, baseRev: 1450, baseTime: 7.5, managerCost: 36000, growth: 1.15 },
    { id: 'sushi', name: 'Sushi Counter', icon: '🍣', baseCost: 82000, baseRev: 9800, baseTime: 10.0, managerCost: 260000, growth: 1.16 },
    { id: 'bistro', name: 'Skyline Bistro', icon: '🥂', baseCost: 680000, baseRev: 72000, baseTime: 14.0, managerCost: 1900000, growth: 1.17 }
  ];

  const FRANCHISE_THRESHOLD = 150000;

  function createDefaultState() {
    const shops = {};
    SHOPS.forEach((s, idx) => {
      shops[s.id] = {
        level: idx === 0 ? 1 : 0,
        manager: false,
        progress: 0,
        running: false
      };
    });
    return {
      cash: 15,
      runEarned: 0,
      lifetimeEarned: 0,
      franchiseStars: 0,
      franchises: 0,
      rushRemaining: 0,
      rushCooldown: 0,
      shops,
      lastTickAt: Date.now()
    };
  }

  function getFranchiseMult(state) {
    return 1 + (state.franchiseStars || 0) * 0.35;
  }

  function getMilestoneMult(level) {
    let mult = 1;
    if (level >= 10) mult *= 2;
    if (level >= 25) mult *= 2;
    if (level >= 50) mult *= 2;
    if (level >= 100) mult *= 3;
    return mult;
  }

  function getShopCost(shopDef, currentLevel) {
    if (currentLevel === 0) return shopDef.baseCost;
    return Math.floor(shopDef.baseCost * Math.pow(shopDef.growth, currentLevel));
  }

  function getShopPayout(state, shopDef) {
    const s = state.shops[shopDef.id];
    if (!s || s.level <= 0) return 0;
    const rushMult = state.rushRemaining > 0 ? 2 : 1;
    return shopDef.baseRev * s.level * getMilestoneMult(s.level) * getFranchiseMult(state) * rushMult;
  }

  function getShopDuration(shopDef, level) {
    const speedBoost = level >= 25 ? 0.65 : level >= 10 ? 0.8 : 1;
    return Math.max(0.35, shopDef.baseTime * speedBoost);
  }

  function getAutomatedCashPerSec(state) {
    let total = 0;
    for (const def of SHOPS) {
      const s = state.shops[def.id];
      if (s && s.level > 0 && s.manager) {
        total += getShopPayout(state, def) / getShopDuration(def, s.level);
      }
    }
    return total;
  }

  function startShop(state, shopId) {
    const s = state.shops[shopId];
    if (!s || s.level <= 0 || s.running) return false;
    s.running = true;
    return true;
  }

  function upgradeShop(state, shopId) {
    const def = SHOPS.find((item) => item.id === shopId);
    if (!def) return { ok: false };
    const s = state.shops[shopId];
    const cost = getShopCost(def, s.level);
    if (state.cash < cost) return { ok: false, cost };
    state.cash -= cost;
    s.level += 1;
    return { ok: true, level: s.level, cost };
  }

  function hireManager(state, shopId) {
    const def = SHOPS.find((item) => item.id === shopId);
    if (!def) return { ok: false };
    const s = state.shops[shopId];
    if (!s || s.level <= 0 || s.manager) return { ok: false };
    if (state.cash < def.managerCost) return { ok: false, cost: def.managerCost };
    state.cash -= def.managerCost;
    s.manager = true;
    s.running = true;
    return { ok: true };
  }

  function activateRush(state) {
    if (state.rushCooldown > 0 || state.rushRemaining > 0) return false;
    state.rushRemaining = 30;
    state.rushCooldown = 75;
    return true;
  }

  function computePendingStars(state) {
    if ((state.runEarned || 0) < FRANCHISE_THRESHOLD) return 0;
    return Math.floor(Math.sqrt(state.runEarned / FRANCHISE_THRESHOLD) * 3);
  }

  function expandFranchise(state) {
    const stars = computePendingStars(state);
    if (stars <= 0) return { ok: false, stars: 0 };
    const fresh = createDefaultState();
    fresh.franchiseStars = (state.franchiseStars || 0) + stars;
    fresh.franchises = (state.franchises || 0) + 1;
    fresh.lifetimeEarned = state.lifetimeEarned;
    Object.assign(state, fresh);
    return { ok: true, stars };
  }

  function stepTick(state, deltaSec) {
    if (deltaSec <= 0) return { earned: 0, completed: [] };
    if (state.rushRemaining > 0) state.rushRemaining = Math.max(0, state.rushRemaining - deltaSec);
    if (state.rushCooldown > 0) state.rushCooldown = Math.max(0, state.rushCooldown - deltaSec);

    let earned = 0;
    const completed = [];
    for (const def of SHOPS) {
      const s = state.shops[def.id];
      if (!s || s.level <= 0) continue;
      if (s.manager) s.running = true;
      if (!s.running) continue;

      const dur = getShopDuration(def, s.level);
      s.progress += deltaSec;
      if (s.progress >= dur) {
        const cycles = s.manager ? Math.floor(s.progress / dur) : 1;
        const payout = getShopPayout(state, def) * cycles;
        earned += payout;
        state.cash += payout;
        state.runEarned += payout;
        state.lifetimeEarned += payout;
        completed.push(def.id);
        if (s.manager) {
          s.progress = s.progress % dur;
        } else {
          s.progress = 0;
          s.running = false;
        }
      }
    }
    state.lastTickAt = Date.now();
    return { earned, completed };
  }

  function computeOfflineEarnings(state, nowMs = Date.now()) {
    const elapsedSec = Math.min(86400, Math.max(0, (nowMs - (state.lastTickAt || nowMs)) / 1000));
    if (elapsedSec < 15) return { elapsedSec: 0, earned: 0 };
    const earned = Math.floor(getAutomatedCashPerSec(state) * elapsedSec * 0.8);
    return { elapsedSec, earned };
  }

  function countUnlockedShops(state) {
    return SHOPS.filter((def) => (state.shops[def.id]?.level || 0) > 0).length;
  }

  function mount(container) {
    const Storage = root.PA.Storage;
    const Format = root.PA.Format;
    const SFX = root.PA.SFX;
    const Achievements = root.PA.Achievements;

    const state = Storage.getGame('tycoon', createDefaultState);

    container.innerHTML = `
      <div class="game-screen tycoon-screen">
        <div class="stat-strip">
          <div class="stat-box">
            <span class="stat-label">CASH</span>
            <span class="stat-value accent-emerald" id="tyc-cash">$0</span>
          </div>
          <div class="stat-box">
            <span class="stat-label">AUTO / SEC</span>
            <span class="stat-value accent-amber" id="tyc-cps">$0/s</span>
          </div>
          <div class="stat-box">
            <span class="stat-label">STARS</span>
            <span class="stat-value accent-cyan" id="tyc-stars">0</span>
          </div>
        </div>

        <div class="tycoon-actions-row">
          <button class="btn btn-amber btn-sm" id="tyc-rush-btn" type="button">🔥 VIP Rush (2x)</button>
          <button class="btn btn-secondary btn-sm" id="tyc-franchise-btn" type="button" disabled>🏢 Franchise</button>
        </div>

        <div class="shop-list" id="tyc-shops"></div>
      </div>
    `;

    const elCash = container.querySelector('#tyc-cash');
    const elCps = container.querySelector('#tyc-cps');
    const elStars = container.querySelector('#tyc-stars');
    const elRushBtn = container.querySelector('#tyc-rush-btn');
    const elFranchiseBtn = container.querySelector('#tyc-franchise-btn');
    const elShops = container.querySelector('#tyc-shops');

    function buildShopCards() {
      elShops.innerHTML = SHOPS.map((def) => `
        <div class="shop-card" data-shop="${def.id}">
          <div class="shop-top">
            <button type="button" class="shop-serve-btn" data-action="serve" data-shop="${def.id}">
              <span class="shop-icon">${def.icon}</span>
              <span class="shop-lvl" data-role="lvl">Lv 0</span>
            </button>
            <div class="shop-meta">
              <div class="shop-name-row">
                <strong>${def.name}</strong>
                <span class="shop-payout" data-role="payout">$0</span>
              </div>
              <div class="progress-track">
                <div class="progress-fill emerald" data-role="bar" style="width:0%"></div>
              </div>
              <div class="shop-controls-row">
                <button type="button" class="btn btn-sm btn-emerald" data-action="upgrade" data-shop="${def.id}" data-role="up-btn">Buy $0</button>
                <button type="button" class="btn btn-sm btn-secondary" data-action="manager" data-shop="${def.id}" data-role="mgr-btn">Hire Mgr</button>
              </div>
            </div>
          </div>
        </div>
      `).join('');
    }

    function render() {
      elCash.textContent = Format.currency(state.cash);
      elCps.textContent = Format.currency(getAutomatedCashPerSec(state)) + '/s';
      elStars.textContent = `${state.franchiseStars} (${getFranchiseMult(state).toFixed(2)}x)`;

      if (state.rushRemaining > 0) {
        elRushBtn.textContent = `🔥 2x Active (${Math.ceil(state.rushRemaining)}s)`;
        elRushBtn.disabled = true;
      } else if (state.rushCooldown > 0) {
        elRushBtn.textContent = `⏳ Rush (${Math.ceil(state.rushCooldown)}s)`;
        elRushBtn.disabled = true;
      } else {
        elRushBtn.textContent = '🔥 VIP Rush (2x)';
        elRushBtn.disabled = false;
      }

      const pendingStars = computePendingStars(state);
      if (pendingStars > 0) {
        elFranchiseBtn.disabled = false;
        elFranchiseBtn.textContent = `🏢 Franchise +${pendingStars}★`;
      } else {
        const pct = Math.min(100, Math.floor(((state.runEarned || 0) / FRANCHISE_THRESHOLD) * 100));
        elFranchiseBtn.disabled = true;
        elFranchiseBtn.textContent = `🏢 Franchise (${pct}%)`;
      }

      for (const def of SHOPS) {
        const card = elShops.querySelector(`.shop-card[data-shop="${def.id}"]`);
        if (!card) continue;
        const s = state.shops[def.id];
        const unlocked = s.level > 0;
        const dur = getShopDuration(def, s.level);
        const pct = unlocked ? Math.min(100, (s.progress / dur) * 100) : 0;
        const cost = getShopCost(def, s.level);
        const payout = getShopPayout(state, def);

        card.classList.toggle('locked', !unlocked);
        card.querySelector('[data-role="lvl"]').textContent = unlocked ? `Lv ${s.level}` : 'LOCKED';
        card.querySelector('[data-role="payout"]').textContent = unlocked ? Format.currency(payout) : 'Locked';
        card.querySelector('[data-role="bar"]').style.width = `${pct}%`;

        const upBtn = card.querySelector('[data-role="up-btn"]');
        upBtn.textContent = unlocked ? `Upgrade ${Format.currency(cost)}` : `Open ${Format.currency(cost)}`;
        upBtn.disabled = state.cash < cost;

        const mgrBtn = card.querySelector('[data-role="mgr-btn"]');
        if (s.manager) {
          mgrBtn.textContent = '✓ Auto';
          mgrBtn.disabled = true;
          mgrBtn.classList.add('active-mgr');
        } else {
          mgrBtn.textContent = `Mgr ${Format.currency(def.managerCost)}`;
          mgrBtn.disabled = !unlocked || state.cash < def.managerCost;
          mgrBtn.classList.remove('active-mgr');
        }
      }
    }

    elShops.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn || btn.disabled) return;
      const action = btn.dataset.action;
      const shopId = btn.dataset.shop;
      if (action === 'serve') {
        if (startShop(state, shopId)) {
          SFX.play('tap');
          render();
        }
      } else if (action === 'upgrade') {
        const res = upgradeShop(state, shopId);
        if (res.ok) {
          SFX.play('upgrade');
          if (countUnlockedShops(state) >= 4) Achievements.unlock('tyc_shops4');
          Storage.save();
          render();
        }
      } else if (action === 'manager') {
        const res = hireManager(state, shopId);
        if (res.ok) {
          SFX.play('trophy');
          Achievements.unlock('tyc_manager');
          Storage.save();
          render();
        }
      }
    });

    elRushBtn.addEventListener('click', () => {
      if (activateRush(state)) {
        SFX.play('powerup');
        render();
      }
    });

    elFranchiseBtn.addEventListener('click', () => {
      const res = expandFranchise(state);
      if (res.ok) {
        SFX.play('trophy');
        Storage.addTickets(20);
        Achievements.unlock('tyc_franchise');
        Storage.save();
        render();
      }
    });

    buildShopCards();
    render();

    let last = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      const dt = Math.min(0.5, (now - last) / 1000);
      last = now;
      const res = stepTick(state, dt);
      if (res.completed.length > 0 && res.completed.some((id) => !state.shops[id].manager)) {
        SFX.play('cash');
      }
      render();
    }, 80);

    const saveTimer = setInterval(() => Storage.save(), 3000);

    return () => {
      clearInterval(timer);
      clearInterval(saveTimer);
      state.lastTickAt = Date.now();
      Storage.save();
    };
  }

  return {
    SHOPS,
    FRANCHISE_THRESHOLD,
    createDefaultState,
    getFranchiseMult,
    getMilestoneMult,
    getShopCost,
    getShopPayout,
    getShopDuration,
    getAutomatedCashPerSec,
    startShop,
    upgradeShop,
    hireManager,
    activateRush,
    computePendingStars,
    expandFranchise,
    stepTick,
    computeOfflineEarnings,
    countUnlockedShops,
    mount
  };
});
