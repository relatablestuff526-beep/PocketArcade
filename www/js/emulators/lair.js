(function (root, factory) {
  const mod = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = mod;
  root.PA = root.PA || {};
  root.PA.EmulationLair = mod;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (root) {
  const SYSTEMS = [
    {
      id: 'nes',
      name: 'NES / Famicom',
      shortName: 'NES',
      year: '1983',
      cpu: 'Ricoh 2A03 6502 • JSNES',
      exts: '.nes',
      accent: '#EF4444',
      bgGrad: 'linear-gradient(135deg, #2A1619 0%, #151820 100%)',
      desc: 'Cycle-accurate 8-bit 6502 interpreter with PPU, APU audio, 3-slot Save States & Game Genie cheats.',
      svg: `<svg viewBox="0 0 120 60" class="sys-art"><rect x="8" y="10" width="104" height="40" rx="6" fill="#2A303C" stroke="#EF4444" stroke-width="2"/><rect x="14" y="16" width="92" height="28" rx="3" fill="#151922"/><path d="M28 24h6v5h5v6h-5v5h-6v-5h-5v-6h5z" fill="#E2E8F0"/><rect x="49" y="34" width="10" height="4" rx="2" fill="#94A3B8"/><rect x="63" y="34" width="10" height="4" rx="2" fill="#94A3B8"/><circle cx="84" cy="34" r="5.5" fill="#EF4444"/><circle cx="98" cy="34" r="5.5" fill="#EF4444"/></svg>`,
      createCore: () => root.PA.EmuNES.createCore()
    },
    {
      id: 'gb',
      name: 'Game Boy / Color',
      shortName: 'GB/C',
      year: '1989',
      cpu: 'Sharp LR35902 • PocketGB',
      exts: '.gb, .gbc',
      accent: '#10B981',
      bgGrad: 'linear-gradient(135deg, #122922 0%, #151820 100%)',
      desc: 'No-JIT handheld DMG/GBC core with MBC1/3/5 banking, 5 switchable retro LCD palettes & Save States.',
      svg: `<svg viewBox="0 0 120 60" class="sys-art"><rect x="34" y="4" width="52" height="52" rx="6" fill="#2C3542" stroke="#10B981" stroke-width="2"/><rect x="42" y="10" width="36" height="22" rx="2" fill="#9BBC0F"/><path d="M46 39h4v3h3v4h-3v3h-4v-3h-3v-4h3z" fill="#E2E8F0"/><circle cx="71" cy="44" r="3.5" fill="#EF4444"/><circle cx="78" cy="39" r="3.5" fill="#EF4444"/></svg>`,
      createCore: () => root.PA.EmuGB.createCore()
    },
    {
      id: 'p16',
      name: 'Pocket-16 Console',
      shortName: 'P-16',
      year: '2026',
      cpu: '16-Bit Fantasy VM • 60fps',
      exts: '.p16',
      accent: '#F59E0B',
      bgGrad: 'linear-gradient(135deg, #2B2112 0%, #151820 100%)',
      desc: '256×224 16-bit neo-retro console packed with full Action-RPG, OutRun Racer, and Galaga Shmup cartridges.',
      svg: `<svg viewBox="0 0 120 60" class="sys-art"><rect x="12" y="14" width="96" height="32" rx="14" fill="#252C38" stroke="#F59E0B" stroke-width="2"/><path d="M30 24h5v4h4v5h-4v4h-5v-4h-4v-5h4z" fill="#F4F2EC"/><circle cx="88" cy="24" r="4" fill="#0EA5E9"/><circle cx="96" cy="31" r="4" fill="#EF4444"/><circle cx="80" cy="31" r="4" fill="#10B981"/><circle cx="88" cy="38" r="4" fill="#F59E0B"/></svg>`,
      createCore: () => root.PA.EmuPocket16.createCore()
    },
    {
      id: 'sms',
      name: 'Master System / GG',
      shortName: 'SMS/GG',
      year: '1985',
      cpu: 'Zilog Z80 + Mode-4 VDP',
      exts: '.sms, .gg',
      accent: '#0EA5E9',
      bgGrad: 'linear-gradient(135deg, #112536 0%, #151820 100%)',
      desc: 'Pure-JS Z80 + Mode-4 VDP tile/sprite emulator supporting Master System & Game Gear ROMs.',
      svg: `<svg viewBox="0 0 120 60" class="sys-art"><rect x="10" y="12" width="100" height="36" rx="5" fill="#1E2532" stroke="#0EA5E9" stroke-width="2"/><rect x="18" y="20" width="20" height="20" rx="3" fill="#0EA5E9" opacity="0.25"/><path d="M26 23h4v5h5v4h-5v5h-4v-5h-5v-4h5z" fill="#E2E8F0"/><circle cx="82" cy="32" r="5" fill="#0EA5E9"/><circle cx="96" cy="32" r="5" fill="#38BDF8"/></svg>`,
      createCore: () => root.PA.EmuSMS.createCore()
    },
    {
      id: 'a2600',
      name: 'Atari 2600 VCS',
      shortName: '2600',
      year: '1977',
      cpu: 'MOS 6507 + TIA + RIOT',
      exts: '.a26, .bin',
      accent: '#F97316',
      bgGrad: 'linear-gradient(135deg, #2D1D12 0%, #151820 100%)',
      desc: 'Racing-the-beam 6507 VCS interpreter with 128-color NTSC TIA scanline rendering and joystick control.',
      svg: `<svg viewBox="0 0 120 60" class="sys-art"><rect x="30" y="10" width="60" height="42" rx="6" fill="#232830" stroke="#F97316" stroke-width="2"/><rect x="34" y="42" width="52" height="6" rx="2" fill="#92400E"/><circle cx="60" cy="27" r="10" fill="#111318" stroke="#F97316" stroke-width="2"/><circle cx="60" cy="27" r="4" fill="#F97316"/><circle cx="42" cy="18" r="3.5" fill="#EF4444"/></svg>`,
      createCore: () => root.PA.EmuA2600.createCore()
    },
    {
      id: 'chip8',
      name: 'CHIP-8 / Super-CHIP',
      shortName: 'CHIP-8',
      year: '1977',
      cpu: 'COSMAC Bytecode VM',
      exts: '.ch8, .c8, .sc8',
      accent: '#14B8A6',
      bgGrad: 'linear-gradient(135deg, #102829 0%, #151820 100%)',
      desc: 'Full CHIP-8 & SCHIP-1.1 interpreter with D-Pad auto-mapping, 16-key Hex Pad & phosphor CRT palettes.',
      svg: `<svg viewBox="0 0 120 60" class="sys-art"><rect x="18" y="8" width="84" height="44" rx="6" fill="#1A222C" stroke="#14B8A6" stroke-width="2"/><rect x="26" y="14" width="68" height="24" rx="2" fill="#09120C"/><rect x="34" y="20" width="6" height="12" fill="#14B8A6"/><rect x="80" y="18" width="6" height="12" fill="#14B8A6"/><rect x="57" y="24" width="5" height="5" fill="#F59E0B"/></svg>`,
      createCore: () => root.PA.EmuCHIP8.createCore()
    }
  ];

  const FILTERS = ['crt', 'lcd', 'clean'];
  const FILTER_LABELS = { crt: 'CRT', lcd: 'LCD', clean: 'Crisp' };

  function mount(container) {
    const RomVault = root.PA.RomVault;
    const BuiltinRoms = root.PA.BuiltinRoms;
    const SFX = root.PA.SFX;
    const Achievements = root.PA.Achievements;
    const Storage = root.PA.Storage;

    let systemIdx = 0;
    let viewMode = 'dashboard'; // 'dashboard' | 'playing'
    let layoutMode = 'grid'; // 'grid' | 'list'
    let filterMode = 'all'; // 'all' | 'favorites' | 'recent'
    let searchQuery = '';
    let userRoms = [];
    let selectedRomId = null;
    let statusBanner = '';

    // Active emulation session state
    let activeRom = null;
    let activeSystem = null;
    let activeCore = null;
    let rafId = null;
    let fastForward = false;
    let activeSlot = 1;
    let showHexPad = false;
    let turboA = false;
    let turboTick = 0;
    let frameCount = 0;
    let fpsLabel = '60';
    let lastFpsAt = Date.now();
    let systemsPlayed = new Set();

    function getAllRomsForSystem(sysId) {
      const builtins = BuiltinRoms.getBySystem(sysId).map((r) => Object.assign({}, r, { userImported: false }));
      const imported = userRoms.filter((r) => r.system === sysId);
      return imported.concat(builtins);
    }

    function getAllRoms() {
      const builtins = BuiltinRoms.CATALOG.map((r) => Object.assign({}, r, { userImported: false }));
      return userRoms.concat(builtins);
    }

    async function refreshUserRoms() {
      userRoms = await RomVault.listUserRoms();
      if (viewMode === 'dashboard') renderDashboard();
    }

    function stopEmulator() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (activeCore) {
        try { activeCore.destroy(); } catch (_) {}
        activeCore = null;
      }
      activeRom = null;
      activeSystem = null;
      fastForward = false;
      showHexPad = false;
    }

    function renderDashboard() {
      const sys = SYSTEMS[systemIdx];
      const settings = RomVault.getLairSettings();
      let list = [];
      if (filterMode === 'favorites') {
        list = getAllRoms().filter((r) => RomVault.isFavorite(r.id));
      } else if (filterMode === 'recent') {
        const recentIds = RomVault.getMeta().recent || [];
        const allMap = new Map(getAllRoms().map((r) => [r.id, r]));
        list = recentIds.map((id) => allMap.get(id)).filter(Boolean);
      } else {
        list = getAllRomsForSystem(sys.id);
      }

      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        list = list.filter((r) =>
          r.title.toLowerCase().includes(q) ||
          (r.genre && r.genre.toLowerCase().includes(q)) ||
          r.system.toLowerCase().includes(q)
        );
      }

      if (!selectedRomId || !list.some((r) => r.id === selectedRomId)) {
        selectedRomId = list[0] ? list[0].id : null;
      }
      const selected = list.find((r) => r.id === selectedRomId) || null;
      const totalSysRoms = getAllRomsForSystem(sys.id).length;

      container.innerHTML = `
        <div class="lair-screen">
          <!-- RetroBat-Style System Carousel -->
          <section class="rb-carousel" style="background:${sys.bgGrad}" id="rb-carousel">
            <div class="rb-carousel-top">
              <span class="rb-badge-nojit">NO-JIT INTERPRETER</span>
              <span class="rb-sys-count">${totalSysRoms} ${totalSysRoms === 1 ? 'GAME' : 'GAMES'}</span>
            </div>

            <div class="rb-carousel-main">
              <button type="button" class="rb-nav-arrow" id="rb-prev-sys" aria-label="Previous System">‹</button>
              <div class="rb-sys-focus">
                ${sys.svg}
                <h1 class="rb-sys-name">${sys.name}</h1>
                <div class="rb-sys-meta">${sys.year} • ${sys.cpu}</div>
                <p class="rb-sys-desc">${sys.desc}</p>
              </div>
              <button type="button" class="rb-nav-arrow" id="rb-next-sys" aria-label="Next System">›</button>
            </div>

            <div class="rb-sys-pills" role="tablist" aria-label="Emulated Systems">
              ${SYSTEMS.map((s, idx) => `
                <button type="button" class="rb-sys-pill ${idx === systemIdx ? 'active' : ''}" data-sys-idx="${idx}" style="--sys-accent:${s.accent}" role="tab" aria-selected="${idx === systemIdx}">
                  ${s.shortName}
                </button>
              `).join('')}
            </div>
          </section>

          <!-- RetroBat Utility & ROM Import Bar -->
          <div class="rb-toolbar">
            <label class="btn btn-amber btn-sm rb-import-btn" for="rb-rom-input">
              ＋ Import ROM
              <input type="file" id="rb-rom-input" accept=".nes,.gb,.gbc,.sms,.gg,.a26,.bin,.ch8,.c8,.sc8,.p16" multiple hidden />
            </label>
            <div class="rb-filter-group">
              <button type="button" class="rb-chip ${filterMode === 'all' ? 'active' : ''}" data-fmode="all">System</button>
              <button type="button" class="rb-chip ${filterMode === 'favorites' ? 'active' : ''}" data-fmode="favorites">★ Favs</button>
              <button type="button" class="rb-chip ${filterMode === 'recent' ? 'active' : ''}" data-fmode="recent">Recent</button>
              <button type="button" class="rb-chip" id="rb-layout-toggle" aria-label="Toggle Grid or List">${layoutMode === 'grid' ? '☰' : '⊞'}</button>
            </div>
          </div>

          <div class="rb-search-row">
            <input type="search" id="rb-search" class="rb-search-input" placeholder="Search ${sys.shortName} library or all favorites..." value="${searchQuery.replace(/"/g, '&quot;')}" />
            <span class="rb-ext-hint">Accepts: ${sys.exts}</span>
          </div>

          ${statusBanner ? `<div class="rb-status-banner" id="rb-status">${statusBanner}</div>` : ''}

          <!-- Selected ROM Inspector Banner (RetroBat Metadata Strip) -->
          ${selected ? (() => {
            const stats = RomVault.getPlayStats(selected.id);
            const selSys = SYSTEMS.find((s) => s.id === selected.system) || sys;
            return `
              <div class="rb-inspector" id="rb-inspector">
                <div class="rb-insp-info">
                  <div class="rb-insp-title-row">
                    <strong>${selected.title}</strong>
                    <span class="rb-tag" style="color:${selSys.accent}">${selSys.shortName}</span>
                    ${selected.userImported ? '<span class="rb-tag user">USER ROM</span>' : '<span class="rb-tag">HOMEBREW</span>'}
                  </div>
                  <p>${selected.desc || `Imported ${selSys.name} cartridge (${Math.max(1, Math.round((selected.size || 0) / 1024))} KB).`}</p>
                  <div class="rb-insp-stats">
                    <span>Plays: ${stats.plays}</span>
                    <span>•</span>
                    <span>Filter: ${FILTER_LABELS[settings.filter] || 'CRT'}</span>
                  </div>
                </div>
                <div class="rb-insp-actions">
                  <button type="button" class="btn btn-emerald" id="rb-launch-selected">▶ PLAY</button>
                  <button type="button" class="btn btn-secondary btn-sm" id="rb-fav-selected">${stats.favorite ? '★ Fav' : '☆ Fav'}</button>
                </div>
              </div>
            `;
          })() : ''}

          <!-- Cartridge Library Grid / List -->
          <div class="rb-library ${layoutMode}" id="rb-library">
            ${list.length === 0 ? `
              <div class="rb-empty">
                <p>No cartridges match this filter yet.</p>
                <p class="small-muted">Tap <strong>＋ Import ROM</strong> to load your own ${sys.exts} files offline from iPhone Files.</p>
              </div>
            ` : list.map((rom) => {
              const rSys = SYSTEMS.find((s) => s.id === rom.system) || sys;
              const stats = RomVault.getPlayStats(rom.id);
              const isSel = rom.id === selectedRomId;
              return `
                <div class="rb-rom-card ${isSel ? 'selected' : ''}" data-rom-id="${rom.id}" style="--rom-accent:${rom.accent || rSys.accent}">
                  <div class="rb-cart-art">
                    <span class="rb-cart-sys">${rSys.shortName}</span>
                    <span class="rb-cart-glyph">${rom.userImported ? '💾' : '🕹️'}</span>
                    ${stats.favorite ? '<span class="rb-cart-star">★</span>' : ''}
                  </div>
                  <div class="rb-rom-meta">
                    <h3>${rom.title}</h3>
                    <span class="rb-rom-sub">${rom.genre || (rom.userImported ? 'Imported ROM' : 'Homebrew')} • ${rom.year || 'ROM'}</span>
                  </div>
                  <div class="rb-rom-btns">
                    <button type="button" class="btn btn-amber btn-sm rb-play-now" data-play-id="${rom.id}">▶</button>
                    ${rom.userImported ? `<button type="button" class="icon-btn rb-del-rom" data-del-id="${rom.id}" aria-label="Delete ROM">🗑</button>` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;

      // System carousel interactions
      container.querySelector('#rb-prev-sys').addEventListener('click', () => {
        systemIdx = (systemIdx - 1 + SYSTEMS.length) % SYSTEMS.length;
        filterMode = 'all';
        SFX.play('switch');
        renderDashboard();
      });
      container.querySelector('#rb-next-sys').addEventListener('click', () => {
        systemIdx = (systemIdx + 1) % SYSTEMS.length;
        filterMode = 'all';
        SFX.play('switch');
        renderDashboard();
      });
      container.querySelectorAll('.rb-sys-pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          systemIdx = Number(btn.dataset.sysIdx);
          filterMode = 'all';
          SFX.play('switch');
          renderDashboard();
        });
      });

      // Swipe support on carousel
      let swipeX = null;
      const elCar = container.querySelector('#rb-carousel');
      elCar.addEventListener('pointerdown', (e) => { swipeX = e.clientX; });
      elCar.addEventListener('pointerup', (e) => {
        if (swipeX === null) return;
        const dx = e.clientX - swipeX;
        swipeX = null;
        if (Math.abs(dx) > 48) {
          systemIdx = (systemIdx + (dx < 0 ? 1 : -1) + SYSTEMS.length) % SYSTEMS.length;
          filterMode = 'all';
          SFX.play('switch');
          renderDashboard();
        }
      });

      // Filters & Layout
      container.querySelectorAll('[data-fmode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          filterMode = btn.dataset.fmode;
          SFX.play('switch');
          renderDashboard();
        });
      });
      container.querySelector('#rb-layout-toggle').addEventListener('click', () => {
        layoutMode = layoutMode === 'grid' ? 'list' : 'grid';
        SFX.play('switch');
        renderDashboard();
      });

      const elSearch = container.querySelector('#rb-search');
      elSearch.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        renderDashboard();
        const nextInput = container.querySelector('#rb-search');
        if (nextInput) {
          nextInput.focus();
          nextInput.setSelectionRange(searchQuery.length, searchQuery.length);
        }
      });

      // ROM Import handler (from iOS Files / desktop file picker)
      container.querySelector('#rb-rom-input').addEventListener('change', async (e) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;
        let importedCount = 0;
        let lastSys = null;
        let lastId = null;
        let errMsg = '';
        for (const f of files) {
          try {
            const rec = await RomVault.importRom(f, f.name, sys.id);
            importedCount++;
            lastSys = rec.system;
            lastId = rec.id;
          } catch (err) {
            errMsg = err.message || 'Could not import file.';
          }
        }
        if (importedCount > 0) {
          SFX.play('trophy');
          Achievements.unlock('emu_import');
          Storage.addTickets(15);
          const idx = SYSTEMS.findIndex((s) => s.id === lastSys);
          if (idx >= 0) systemIdx = idx;
          selectedRomId = lastId;
          filterMode = 'all';
          statusBanner = `Imported ${importedCount} ROM${importedCount > 1 ? 's' : ''} into your offline vault!`;
          await refreshUserRoms();
        } else if (errMsg) {
          statusBanner = errMsg;
          renderDashboard();
        }
      });

      // Inspector buttons
      const launchBtn = container.querySelector('#rb-launch-selected');
      if (launchBtn && selected) {
        launchBtn.addEventListener('click', () => launchRom(selected));
      }
      const favBtn = container.querySelector('#rb-fav-selected');
      if (favBtn && selected) {
        favBtn.addEventListener('click', () => {
          RomVault.toggleFavorite(selected.id);
          SFX.play('tap');
          renderDashboard();
        });
      }

      // Library cards
      container.querySelectorAll('.rb-rom-card').forEach((card) => {
        card.addEventListener('click', (e) => {
          if (e.target.closest('.rb-play-now') || e.target.closest('.rb-del-rom')) return;
          selectedRomId = card.dataset.romId;
          SFX.play('switch');
          renderDashboard();
        });
      });

      container.querySelectorAll('.rb-play-now').forEach((btn) => {
        btn.addEventListener('click', () => {
          const rom = list.find((r) => r.id === btn.dataset.playId);
          if (rom) launchRom(rom);
        });
      });

      container.querySelectorAll('.rb-del-rom').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await RomVault.deleteUserRom(btn.dataset.delId);
          statusBanner = 'Removed imported ROM from offline vault.';
          SFX.play('switch');
          await refreshUserRoms();
        });
      });
    }

    async function launchRom(rom) {
      stopEmulator();
      const sys = SYSTEMS.find((s) => s.id === rom.system);
      if (!sys) return;

      let core;
      try {
        core = sys.createCore();
        const bytes = rom.userImported ? rom.bytes : rom.buildBytes();
        core.loadROM(bytes, { filename: rom.filename || '', cartId: rom.cartId });
      } catch (err) {
        statusBanner = `Could not boot ${rom.title}: ${err.message}`;
        renderDashboard();
        return;
      }

      activeRom = rom;
      activeSystem = sys;
      activeCore = core;
      viewMode = 'playing';
      fastForward = false;
      turboA = false;
      showHexPad = false;
      RomVault.recordPlay(rom.id);
      Storage.addTickets(5);
      Achievements.unlock('emu_first_boot');
      systemsPlayed.add(sys.id);
      if (systemsPlayed.size >= 3) Achievements.unlock('emu_collector');

      const settings = RomVault.getLairSettings();
      const hasPalettes = Array.isArray(core.palettes) && core.palettes.length > 0;
      const isNes = sys.id === 'nes';
      const isChip8 = sys.id === 'chip8';

      container.innerHTML = `
        <div class="emu-player-screen">
          <div class="emu-hud-bar">
            <div class="emu-hud-left">
              <button type="button" class="btn btn-secondary btn-sm" id="emu-exit-btn">⏏ Lair</button>
              <div class="emu-title-stack">
                <strong>${rom.title}</strong>
                <span>${sys.shortName} • NO-JIT • <em id="emu-fps">60</em> FPS</span>
              </div>
            </div>
            <div class="emu-hud-right">
              <button type="button" class="icon-btn" id="emu-ff-btn" aria-label="Fast Forward">1x</button>
              <button type="button" class="icon-btn" id="emu-reset-btn" aria-label="Reset Console">↻</button>
            </div>
          </div>

          <div class="emu-bezel filter-${settings.filter || 'crt'}" id="emu-bezel" style="--sys-accent:${sys.accent}">
            <canvas id="emu-canvas" width="${core.width}" height="${core.height}" aria-label="${rom.title} Emulator Screen"></canvas>
            <div class="emu-scanlines" aria-hidden="true"></div>
            <div class="emu-toast hidden" id="emu-toast"></div>
          </div>

          <!-- RetroBat Quick-Action Bar: Save States, Shaders, Palettes, Cheats -->
          <div class="emu-action-strip">
            <div class="slot-group">
              <button type="button" class="slot-btn active" data-slot="1">S1</button>
              <button type="button" class="slot-btn" data-slot="2">S2</button>
              <button type="button" class="slot-btn" data-slot="3">S3</button>
            </div>
            <button type="button" class="btn btn-emerald btn-sm" id="emu-save-btn">💾 Save</button>
            <button type="button" class="btn btn-secondary btn-sm" id="emu-load-btn">📂 Load</button>
            <button type="button" class="btn btn-secondary btn-sm" id="emu-filter-btn">📺 ${FILTER_LABELS[settings.filter] || 'CRT'}</button>
            ${hasPalettes ? `<button type="button" class="btn btn-secondary btn-sm" id="emu-pal-btn">🎨 Pal</button>` : ''}
            ${isNes ? `<button type="button" class="btn btn-secondary btn-sm" id="emu-cheat-btn">🧞 Genie</button>` : ''}
            ${isChip8 ? `<button type="button" class="btn btn-secondary btn-sm" id="emu-hex-btn">⌨ Hex</button>` : ''}
          </div>

          ${isNes ? `
            <div class="emu-cheat-drawer hidden" id="emu-cheat-drawer">
              <input type="text" id="emu-cheat-input" placeholder="Code (e.g. SXIOPO)" maxlength="8" />
              <button type="button" class="btn btn-amber btn-sm" id="emu-cheat-apply">Apply</button>
              <button type="button" class="btn btn-secondary btn-sm" id="emu-cheat-clear">Clear</button>
            </div>
          ` : ''}

          <!-- Multi-Touch Virtual Gamepad -->
          <div class="vpad-shell" id="vpad-standard">
            <div class="vpad-dpad" id="vpad-dpad">
              <button type="button" class="vpad-dir up" data-btn="up" aria-label="Up">▲</button>
              <button type="button" class="vpad-dir left" data-btn="left" aria-label="Left">◀</button>
              <div class="vpad-center"></div>
              <button type="button" class="vpad-dir right" data-btn="right" aria-label="Right">▶</button>
              <button type="button" class="vpad-dir down" data-btn="down" aria-label="Down">▼</button>
            </div>

            <div class="vpad-mid">
              <button type="button" class="vpad-pill" data-btn="select">SELECT</button>
              <button type="button" class="vpad-pill" data-btn="start">START</button>
              <button type="button" class="vpad-pill turbo" id="vpad-turbo-a">TURBO A</button>
            </div>

            <div class="vpad-ab">
              <button type="button" class="vpad-round btn-b" data-btn="b">B</button>
              <button type="button" class="vpad-round btn-a" data-btn="a">A</button>
            </div>
          </div>

          ${isChip8 ? `
            <div class="hex-keypad hidden" id="vpad-hex">
              ${['1','2','3','C','4','5','6','D','7','8','9','E','A','0','B','F'].map((k) => `
                <button type="button" class="hex-key" data-btn="hex${k}">${k}</button>
              `).join('')}
            </div>
          ` : ''}
        </div>
      `;

      const canvas = container.querySelector('#emu-canvas');
      const ctx = canvas.getContext('2d');
      const elFps = container.querySelector('#emu-fps');
      const elToast = container.querySelector('#emu-toast');
      const elBezel = container.querySelector('#emu-bezel');

      function showEmuToast(msg) {
        elToast.textContent = msg;
        elToast.classList.remove('hidden');
        clearTimeout(elToast._t);
        elToast._t = setTimeout(() => elToast.classList.add('hidden'), 1800);
      }

      // Bind virtual gamepad buttons (multi-touch pointer events)
      function bindButtonEl(el) {
        const name = el.dataset.btn;
        const down = (e) => {
          e.preventDefault();
          el.classList.add('pressed');
          if (activeCore) activeCore.setButton(name, true);
          SFX.haptic('light');
        };
        const up = (e) => {
          e.preventDefault();
          el.classList.remove('pressed');
          if (activeCore) activeCore.setButton(name, false);
        };
        el.addEventListener('pointerdown', down);
        el.addEventListener('pointerup', up);
        el.addEventListener('pointercancel', up);
        el.addEventListener('pointerleave', up);
      }

      container.querySelectorAll('[data-btn]').forEach(bindButtonEl);

      // Toolbar controls
      container.querySelector('#emu-exit-btn').addEventListener('click', () => {
        stopEmulator();
        viewMode = 'dashboard';
        SFX.play('switch');
        renderDashboard();
      });

      container.querySelector('#emu-ff-btn').addEventListener('click', (e) => {
        fastForward = !fastForward;
        e.currentTarget.textContent = fastForward ? '2x' : '1x';
        e.currentTarget.classList.toggle('accent-amber', fastForward);
        showEmuToast(fastForward ? 'Fast-Forward 2x' : 'Normal Speed 1x');
      });

      container.querySelector('#emu-reset-btn').addEventListener('click', () => {
        if (activeCore) activeCore.reset();
        SFX.play('switch');
        showEmuToast('Console Reset');
      });

      container.querySelector('#vpad-turbo-a').addEventListener('click', (e) => {
        turboA = !turboA;
        e.currentTarget.classList.toggle('active', turboA);
        if (!turboA && activeCore) activeCore.setButton('a', false);
        showEmuToast(turboA ? 'Turbo A Enabled' : 'Turbo A Off');
      });

      container.querySelectorAll('.slot-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeSlot = Number(btn.dataset.slot);
          container.querySelectorAll('.slot-btn').forEach((b) => b.classList.toggle('active', b === btn));
          showEmuToast(`Slot ${activeSlot} Selected`);
        });
      });

      container.querySelector('#emu-save-btn').addEventListener('click', async () => {
        if (!activeCore || !activeRom) return;
        const snap = activeCore.saveState();
        await RomVault.saveState(activeRom.id, activeSlot, snap);
        SFX.play('upgrade');
        Achievements.unlock('emu_savestate');
        showEmuToast(`Saved to Slot ${activeSlot}`);
      });

      container.querySelector('#emu-load-btn').addEventListener('click', async () => {
        if (!activeCore || !activeRom) return;
        const entry = await RomVault.loadState(activeRom.id, activeSlot);
        if (entry && entry.data) {
          activeCore.loadState(entry.data);
          SFX.play('powerup');
          showEmuToast(`Loaded Slot ${activeSlot}`);
        } else {
          SFX.play('hit');
          showEmuToast(`Slot ${activeSlot} is empty`);
        }
      });

      container.querySelector('#emu-filter-btn').addEventListener('click', (e) => {
        const cur = RomVault.getLairSettings().filter || 'crt';
        const next = FILTERS[(FILTERS.indexOf(cur) + 1) % FILTERS.length];
        RomVault.updateLairSettings({ filter: next });
        elBezel.className = `emu-bezel filter-${next}`;
        e.currentTarget.textContent = `📺 ${FILTER_LABELS[next]}`;
        SFX.play('switch');
        showEmuToast(`Display: ${FILTER_LABELS[next]}`);
      });

      const palBtn = container.querySelector('#emu-pal-btn');
      if (palBtn && hasPalettes) {
        palBtn.addEventListener('click', () => {
          const key = sys.id === 'gb' ? 'gbPalette' : 'chip8Palette';
          const cur = RomVault.getLairSettings()[key] || 0;
          const next = (cur + 1) % core.palettes.length;
          RomVault.updateLairSettings({ [key]: next });
          SFX.play('switch');
          showEmuToast(`Palette: ${core.palettes[next].name}`);
        });
      }

      const cheatBtn = container.querySelector('#emu-cheat-btn');
      if (cheatBtn && isNes) {
        const drawer = container.querySelector('#emu-cheat-drawer');
        cheatBtn.addEventListener('click', () => drawer.classList.toggle('hidden'));
        container.querySelector('#emu-cheat-apply').addEventListener('click', () => {
          const inp = container.querySelector('#emu-cheat-input');
          const res = activeCore.addCheat(inp.value);
          if (res.ok) {
            SFX.play('powerup');
            showEmuToast(`Game Genie Active (${res.codes.length})`);
            inp.value = '';
          } else {
            SFX.play('hit');
            showEmuToast(res.error || 'Invalid code');
          }
        });
        container.querySelector('#emu-cheat-clear').addEventListener('click', () => {
          activeCore.clearCheats();
          showEmuToast('Cheats Cleared');
        });
      }

      const hexBtn = container.querySelector('#emu-hex-btn');
      if (hexBtn && isChip8) {
        hexBtn.addEventListener('click', () => {
          showHexPad = !showHexPad;
          container.querySelector('#vpad-hex').classList.toggle('hidden', !showHexPad);
          container.querySelector('#vpad-standard').classList.toggle('hidden', showHexPad);
        });
      }

      // Hardware Bluetooth / MFi Gamepad polling
      function pollHardwareGamepad() {
        if (!activeCore || !root.navigator || typeof root.navigator.getGamepads !== 'function') return;
        const pads = root.navigator.getGamepads();
        const pad = pads && Array.from(pads).find(Boolean);
        if (!pad) return;
        const axX = pad.axes[0] || 0;
        const axY = pad.axes[1] || 0;
        activeCore.setButton('left', axX < -0.45 || Boolean(pad.buttons[14]?.pressed));
        activeCore.setButton('right', axX > 0.45 || Boolean(pad.buttons[15]?.pressed));
        activeCore.setButton('up', axY < -0.45 || Boolean(pad.buttons[12]?.pressed));
        activeCore.setButton('down', axY > 0.45 || Boolean(pad.buttons[13]?.pressed));
        activeCore.setButton('a', Boolean(pad.buttons[0]?.pressed || pad.buttons[1]?.pressed));
        activeCore.setButton('b', Boolean(pad.buttons[2]?.pressed || pad.buttons[3]?.pressed));
        activeCore.setButton('start', Boolean(pad.buttons[9]?.pressed));
        activeCore.setButton('select', Boolean(pad.buttons[8]?.pressed));
      }

      function frameLoop() {
        if (!activeCore) return;
        pollHardwareGamepad();
        if (turboA) {
          turboTick++;
          activeCore.setButton('a', (turboTick & 2) === 0);
        }
        const steps = fastForward ? 2 : 1;
        for (let i = 0; i < steps; i++) activeCore.stepFrame();

        const lairSettings = RomVault.getLairSettings();
        const pIdx = sys.id === 'gb' ? (lairSettings.gbPalette || 0) : sys.id === 'chip8' ? (lairSettings.chip8Palette || 0) : 0;
        activeCore.renderToCanvas(ctx, pIdx);

        frameCount++;
        const now = Date.now();
        if (now - lastFpsAt >= 500) {
          fpsLabel = String(Math.min(120, Math.round((frameCount * 1000) / (now - lastFpsAt))));
          if (elFps) elFps.textContent = fpsLabel;
          frameCount = 0;
          lastFpsAt = now;
        }
        rafId = requestAnimationFrame(frameLoop);
      }

      SFX.play('powerup');
      rafId = requestAnimationFrame(frameLoop);
    }

    // Keyboard bindings for desktop & external iPad keyboards
    const KEY_MAP = {
      ArrowUp: 'up', KeyW: 'up',
      ArrowDown: 'down', KeyS: 'down',
      ArrowLeft: 'left', KeyA: 'left',
      ArrowRight: 'right', KeyD: 'right',
      KeyX: 'a', KeyK: 'a', Space: 'a',
      KeyZ: 'b', KeyJ: 'b',
      Enter: 'start',
      ShiftLeft: 'select', ShiftRight: 'select'
    };

    const onKeyDown = (e) => {
      if (viewMode === 'dashboard') {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
        if (e.code === 'ArrowLeft') {
          systemIdx = (systemIdx - 1 + SYSTEMS.length) % SYSTEMS.length;
          filterMode = 'all';
          renderDashboard();
        } else if (e.code === 'ArrowRight') {
          systemIdx = (systemIdx + 1) % SYSTEMS.length;
          filterMode = 'all';
          renderDashboard();
        }
        return;
      }
      if (!activeCore) return;
      if (e.target && e.target.tagName === 'INPUT') return;
      const mapped = KEY_MAP[e.code];
      if (mapped) {
        e.preventDefault();
        activeCore.setButton(mapped, true);
      }
    };
    const onKeyUp = (e) => {
      if (!activeCore) return;
      const mapped = KEY_MAP[e.code];
      if (mapped) activeCore.setButton(mapped, false);
    };

    root.addEventListener('keydown', onKeyDown);
    root.addEventListener('keyup', onKeyUp);

    renderDashboard();
    refreshUserRoms();

    return () => {
      stopEmulator();
      root.removeEventListener('keydown', onKeyDown);
      root.removeEventListener('keyup', onKeyUp);
    };
  }

  return { SYSTEMS, FILTERS, mount };
});
