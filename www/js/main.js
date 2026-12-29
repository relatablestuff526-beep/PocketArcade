(function (root) {
  const PA = root.PA;
  const Storage = PA.Storage;
  const Format = PA.Format;
  const SFX = PA.SFX;
  const Achievements = PA.Achievements;
  const Router = PA.Router;

  const CATALOG = [
    {
      id: 'clicker',
      name: 'AstroTap',
      genre: 'Clicker',
      accent: 'amber',
      icon: '⚡',
      tagline: 'Tap the cosmic reactor, trigger 5x Fever Overdrive, and Nova Prestige.',
      controller: PA.Clicker,
      statSummary: (state) => {
        const g = state.games.clicker;
        if (!g) return 'Tap to begin';
        const stats = PA.Clicker.getStats(g);
        return `${Format.number(g.energy)} E • ${Format.number(stats.eps)}/s`;
      }
    },
    {
      id: 'puzzle2048',
      name: 'HexaMerge 2048',
      genre: 'Puzzle',
      accent: 'cyan',
      icon: '🔷',
      tagline: 'Slide & fuse glowing tiles to reach 2048 and push into Endless mode.',
      controller: PA.Puzzle2048,
      statSummary: (state) => {
        const g = state.games.puzzle2048;
        return g ? `Best ${Format.number(g.best)} • Top ${PA.Puzzle2048.getMaxTile(g.grid)}` : '4×4 Tile Fusion';
      }
    },
    {
      id: 'blockblast',
      name: 'Prism Match',
      genre: 'Puzzle',
      accent: 'coral',
      icon: '🧩',
      tagline: 'Place polyomino prisms on a 10×10 board and chain multi-line blasts.',
      controller: PA.BlockBlast,
      statSummary: (state) => {
        const g = state.games.blockblast;
        return g ? `Best ${Format.number(g.best)} • ${g.linesCleared || 0} lines` : '10×10 Block Blast';
      }
    },
    {
      id: 'shooter',
      name: 'StarViper',
      genre: 'Shooter',
      accent: 'coral',
      icon: '🚀',
      tagline: '60fps bullet-hell arcade shooter with boss waves, shields & Nova Bombs.',
      controller: PA.Shooter,
      statSummary: (state) => {
        const g = state.games.shooter;
        return g && g.bestScore > 0 ? `Best ${Format.number(g.bestScore)} • Wave ${g.bestWave}` : 'Defend the sector';
      }
    },
    {
      id: 'idle',
      name: 'Orbit Miner',
      genre: 'Idle',
      accent: 'teal',
      icon: '🛰️',
      tagline: 'Deploy autonomous mining fleets across 5 asteroid sectors — earns offline.',
      controller: PA.IdleMiner,
      statSummary: (state) => {
        const g = state.games.idle;
        if (!g) return '5 Sectors • Offline';
        return `${Format.number(g.credits)} Cr • ${Format.number(PA.IdleMiner.getIncomePerSecond(g))}/s`;
      }
    },
    {
      id: 'tycoon',
      name: 'Bistro Tycoon',
      genre: 'Tycoon',
      accent: 'emerald',
      icon: '🍜',
      tagline: 'Grow 6 street-food stations, hire managers, trigger VIP Rush & Franchise.',
      controller: PA.Tycoon,
      statSummary: (state) => {
        const g = state.games.tycoon;
        if (!g) return '6 Shops • Offline';
        return `${Format.currency(g.cash)} • ${Format.currency(PA.Tycoon.getAutomatedCashPerSec(g))}/s`;
      }
    },
    {
      id: 'reflex',
      name: 'Neon Reflex',
      genre: 'Arcade',
      accent: 'orange',
      icon: '🏎️',
      tagline: 'High-speed 3-lane highway dodge with shields and escalating velocity.',
      controller: PA.Reflex,
      statSummary: (state) => {
        const g = state.games.reflex;
        return g && g.bestDistance > 0 ? `Best ${Math.floor(g.bestDistance)}m` : 'Endless Velocity';
      }
    }
  ];

  const playedSessionGames = new Set();
  let activeFilter = 'All';

  function showToast(ach) {
    const host = document.getElementById('toast-host');
    if (!host) return;
    const el = document.createElement('div');
    el.className = 'trophy-toast';
    el.innerHTML = `
      <span class="toast-icon">${ach.icon}</span>
      <div class="toast-body">
        <strong>Trophy Unlocked: ${ach.title}</strong>
        <span>${ach.desc} • <span style="white-space:nowrap">+${ach.tickets} 🎟️</span></span>
      </div>
    `;
    host.appendChild(el);
    setTimeout(() => {
      el.classList.add('out');
      setTimeout(() => el.remove(), 350);
    }, 3200);
  }

  function applyOfflineEarnings() {
    const state = Storage.getState();
    const now = Date.now();
    const gains = [];

    if (state.games.clicker) {
      const res = PA.Clicker.computeOfflineEarnings(state.games.clicker, now);
      if (res.earned > 0) {
        state.games.clicker.energy += res.earned;
        state.games.clicker.runEarned += res.earned;
        state.games.clicker.lifetimeEarned += res.earned;
        state.games.clicker.lastTickAt = now;
        gains.push({ game: 'AstroTap', value: `+${Format.number(res.earned)} Energy`, time: Format.duration(res.elapsedSec) });
      }
    }

    if (state.games.idle) {
      const res = PA.IdleMiner.computeOfflineEarnings(state.games.idle, now);
      if (res.earned > 0) {
        state.games.idle.credits += res.earned;
        state.games.idle.lifetimeCredits += res.earned;
        state.games.idle.lastTickAt = now;
        gains.push({ game: 'Orbit Miner', value: `+${Format.number(res.earned)} Ore`, time: Format.duration(res.elapsedSec) });
      }
    }

    if (state.games.tycoon) {
      const res = PA.Tycoon.computeOfflineEarnings(state.games.tycoon, now);
      if (res.earned > 0) {
        state.games.tycoon.cash += res.earned;
        state.games.tycoon.runEarned += res.earned;
        state.games.tycoon.lifetimeEarned += res.earned;
        state.games.tycoon.lastTickAt = now;
        gains.push({ game: 'Bistro Tycoon', value: `+${Format.currency(res.earned)} Cash`, time: Format.duration(res.elapsedSec) });
      }
    }

    if (gains.length > 0) {
      Storage.save();
      openModal('Welcome Back!', `
        <p class="modal-lead">Your offline engines kept working while you were away:</p>
        <div class="offline-list">
          ${gains.map((g) => `
            <div class="offline-row">
              <div><strong>${g.game}</strong><span>${g.time} offline</span></div>
              <span class="accent-emerald">${g.value}</span>
            </div>
          `).join('')}
        </div>
      `);
    }
  }

  function openModal(title, bodyHtml) {
    const modal = document.getElementById('app-modal');
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML = bodyHtml;
    modal.classList.remove('hidden');
  }

  function closeModal() {
    document.getElementById('app-modal').classList.add('hidden');
  }

  function renderHeader() {
    const state = Storage.getState();
    const cur = Router.getCurrent();
    const backBtn = document.getElementById('nav-back');
    const titleEl = document.getElementById('nav-title');
    const ticketEl = document.getElementById('nav-tickets');
    const trophyBadge = document.getElementById('nav-trophy-count');

    ticketEl.textContent = Format.number(state.tickets);
    const prog = Achievements.getProgress();
    trophyBadge.textContent = `${prog.count}/${prog.total}`;

    if (cur === 'hub') {
      backBtn.classList.add('hidden');
      titleEl.textContent = 'POCKETARCADE';
    } else if (cur === 'lair') {
      backBtn.classList.remove('hidden');
      titleEl.textContent = 'EMULATION LAIR';
    } else {
      backBtn.classList.remove('hidden');
      const item = CATALOG.find((c) => c.id === cur);
      titleEl.textContent = item ? item.name.toUpperCase() : 'ARCADE';
    }
  }

  function mountHub(container) {
    const genres = ['All', 'Clicker', 'Puzzle', 'Shooter', 'Idle', 'Tycoon', 'Arcade'];

    function drawHub() {
      const state = Storage.getState();
      const filtered = activeFilter === 'All'
        ? CATALOG
        : CATALOG.filter((g) => g.genre === activeFilter);

      container.innerHTML = `
        <div class="hub-screen">
          <section class="hub-hero">
            <div class="hero-copy">
              <h1>7 Games + Emulation Lair</h1>
              <p>100% offline arcade games &amp; RetroBat-style No-JIT multi-console emulator suite — zero Wi-Fi or JIT required.</p>
            </div>
            <div class="hero-status">
              <span class="offline-chip">v2.0 OFFLINE</span>
            </div>
          </section>

          <button type="button" class="lair-feature-card" id="launch-lair">
            <div class="lair-feature-left">
              <div class="lair-feature-badges">
                <span class="rb-badge-nojit">NO-JIT</span>
                <span class="lair-console-strip">NES • GB/C • P-16 • SMS • 2600 • CHIP-8</span>
              </div>
              <h2>📺 Emulation Lair</h2>
              <p>RetroBat-style console dashboard with 6 pure-JS emulators, 15 built-in homebrew ROMs, custom ROM importer, Save States &amp; CRT shaders.</p>
            </div>
            <span class="lair-enter-pill">ENTER ▶</span>
          </button>

          <div class="filter-bar" role="tablist" aria-label="Filter games by genre">
            ${genres.map((g) => `
              <button type="button" class="filter-chip ${activeFilter === g ? 'active' : ''}" data-genre="${g}" role="tab" aria-selected="${activeFilter === g}">${g}</button>
            `).join('')}
          </div>

          <div class="cartridge-grid" id="hub-grid">
            ${filtered.map((game) => `
              <button type="button" class="cartridge-card accent-${game.accent}" data-game="${game.id}" id="launch-${game.id}">
                <div class="cartridge-head">
                  <span class="cartridge-icon">${game.icon}</span>
                  <span class="cartridge-genre">${game.genre}</span>
                </div>
                <div class="cartridge-body">
                  <h2>${game.name}</h2>
                  <p>${game.tagline}</p>
                </div>
                <div class="cartridge-foot">
                  <span class="cartridge-stat">${game.statSummary(state)}</span>
                  <span class="play-arrow">PLAY ▶</span>
                </div>
              </button>
            `).join('')}
          </div>
        </div>
      `;

      const lairBtn = container.querySelector('#launch-lair');
      if (lairBtn) {
        lairBtn.addEventListener('click', () => {
          Router.navigate('lair', document.getElementById('app-view'));
          renderHeader();
        });
      }

      container.querySelectorAll('.filter-chip').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeFilter = btn.dataset.genre;
          SFX.play('switch');
          drawHub();
        });
      });

      container.querySelectorAll('.cartridge-card').forEach((card) => {
        card.addEventListener('click', () => {
          const id = card.dataset.game;
          launchGame(id);
        });
      });
    }

    drawHub();

    // Gently tick passive idle/clicker/tycoon counters even on hub
    let last = Date.now();
    const hubTick = setInterval(() => {
      const now = Date.now();
      const dt = Math.min(1, (now - last) / 1000);
      last = now;
      const state = Storage.getState();
      if (state.games.clicker) PA.Clicker.applyTick(state.games.clicker, dt);
      if (state.games.idle) PA.IdleMiner.applyTick(state.games.idle, dt);
      if (state.games.tycoon) PA.Tycoon.stepTick(state.games.tycoon, dt);
      renderHeader();
    }, 1000);

    return () => clearInterval(hubTick);
  }

  function launchGame(id) {
    const viewEl = document.getElementById('app-view');
    playedSessionGames.add(id);
    const state = Storage.getState();
    state.stats.gamesPlayed = Math.max(state.stats.gamesPlayed || 0, playedSessionGames.size);
    if (playedSessionGames.size >= 4) {
      Achievements.unlock('hub_explorer');
    }
    Storage.save();
    Router.navigate(id, viewEl);
    renderHeader();
  }

  function showTrophiesModal() {
    const prog = Achievements.getProgress();
    const html = `
      <div class="trophy-summary">
        <span>Unlocked <strong>${prog.count} / ${prog.total}</strong></span>
        <span>Tickets: <strong class="accent-amber">${Format.number(Storage.getState().tickets)} 🎟️</strong></span>
      </div>
      <div class="trophy-list">
        ${prog.list.map((a) => {
          const done = Boolean(prog.unlocked[a.id]);
          return `
            <div class="trophy-row ${done ? 'unlocked' : 'locked'}">
              <span class="trophy-ico">${a.icon}</span>
              <div class="trophy-meta">
                <strong>${a.title}</strong>
                <span>${a.desc}</span>
              </div>
              <span class="trophy-reward">${done ? '✓' : `+${a.tickets}🎟️`}</span>
            </div>
          `;
        }).join('')}
      </div>
    `;
    openModal('Arcade Trophies', html);
  }

  function showSettingsModal() {
    const s = Storage.getState().settings;
    const html = `
      <div class="settings-stack">
        <label class="toggle-row">
          <div>
            <strong>Synthesized Sound FX</strong>
            <span>100% offline Web Audio effects</span>
          </div>
          <input type="checkbox" id="set-sound" ${s.sound ? 'checked' : ''} />
        </label>
        <label class="toggle-row">
          <div>
            <strong>Haptic Feedback</strong>
            <span>Tactile vibration on iPhone</span>
          </div>
          <input type="checkbox" id="set-haptics" ${s.haptics ? 'checked' : ''} />
        </label>

        <div class="divider"></div>

        <div class="save-tools">
          <strong>Offline Save Backup</strong>
          <p class="small-muted">Copy your save code to back up or move progress across devices.</p>
          <textarea id="set-save-code" rows="3" placeholder="Exported save code appears here, or paste a code to import..."></textarea>
          <div class="btn-row">
            <button type="button" class="btn btn-secondary btn-sm" id="btn-export-save">Export Save</button>
            <button type="button" class="btn btn-emerald btn-sm" id="btn-import-save">Import Save</button>
          </div>
          <p class="small-muted" id="set-save-msg"></p>
        </div>

        <div class="divider"></div>

        <button type="button" class="btn btn-coral btn-sm" id="btn-reset-all">Reset All Game Progress</button>
      </div>
    `;
    openModal('Arcade Settings', html);

    document.getElementById('set-sound').addEventListener('change', (e) => {
      Storage.getState().settings.sound = e.target.checked;
      Storage.save();
    });
    document.getElementById('set-haptics').addEventListener('change', (e) => {
      Storage.getState().settings.haptics = e.target.checked;
      Storage.save();
    });
    document.getElementById('btn-export-save').addEventListener('click', () => {
      const code = Storage.exportCode();
      const ta = document.getElementById('set-save-code');
      ta.value = code;
      ta.select();
      document.getElementById('set-save-msg').textContent = 'Save code generated! Copy and keep it safe.';
    });
    document.getElementById('btn-import-save').addEventListener('click', () => {
      const ta = document.getElementById('set-save-code');
      const res = Storage.importCode(ta.value);
      const msg = document.getElementById('set-save-msg');
      if (res.ok) {
        msg.textContent = 'Save imported! Reloading Arcade Hub...';
        closeModal();
        Router.navigate('hub', document.getElementById('app-view'));
        renderHeader();
      } else {
        msg.textContent = res.error;
      }
    });
    document.getElementById('btn-reset-all').addEventListener('click', (e) => {
      const btn = e.currentTarget;
      if (btn.dataset.armed !== '1') {
        btn.dataset.armed = '1';
        btn.textContent = 'Tap Again to Confirm Full Reset';
        return;
      }
      Storage.resetAll();
      playedSessionGames.clear();
      closeModal();
      Router.navigate('hub', document.getElementById('app-view'));
      renderHeader();
    });
  }

  function boot() {
    Storage.load();
    Router.register('hub', { mount: mountHub });
    if (PA.EmulationLair) {
      Router.register('lair', PA.EmulationLair);
    }
    CATALOG.forEach((item) => Router.register(item.id, item.controller));

    Achievements.onUnlock((ach) => {
      showToast(ach);
      renderHeader();
    });

    document.getElementById('nav-back').addEventListener('click', () => {
      SFX.play('switch');
      Router.navigate('hub', document.getElementById('app-view'));
      renderHeader();
    });

    document.getElementById('nav-trophies').addEventListener('click', () => {
      SFX.play('switch');
      showTrophiesModal();
    });

    document.getElementById('nav-settings').addEventListener('click', () => {
      SFX.play('switch');
      showSettingsModal();
    });

    document.getElementById('modal-close').addEventListener('click', closeModal);
    document.getElementById('app-modal').addEventListener('click', (e) => {
      if (e.target.id === 'app-modal') closeModal();
    });

    Router.navigate('hub', document.getElementById('app-view'));
    renderHeader();
    applyOfflineEarnings();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', boot);
    } else {
      boot();
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
