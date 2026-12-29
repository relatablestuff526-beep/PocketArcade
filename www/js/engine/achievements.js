(function (root, factory) {
  const mod = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = mod;
  root.PA = root.PA || {};
  root.PA.Achievements = mod;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (root) {
  const LIST = [
    // AstroTap (Clicker)
    { id: 'click_100', game: 'clicker', title: 'Spark Starter', desc: 'Tap the Cosmic Core 100 times', tickets: 25, icon: '⚡' },
    { id: 'click_fever', game: 'clicker', title: 'Overdrive Core', desc: 'Reach 5x Fever Mode in AstroTap', tickets: 40, icon: '🔥' },
    { id: 'click_nova', game: 'clicker', title: 'Supernova Born', desc: 'Perform a Nova Prestige reset', tickets: 120, icon: '🌟' },

    // HexaMerge 2048
    { id: 'm2048_128', game: 'puzzle2048', title: 'Fusion Adept', desc: 'Create a 128 tile in HexaMerge', tickets: 25, icon: '🔷' },
    { id: 'm2048_512', game: 'puzzle2048', title: 'Reactor Cascade', desc: 'Create a 512 tile in HexaMerge', tickets: 60, icon: '💎' },
    { id: 'm2048_2048', game: 'puzzle2048', title: '2048 Legend', desc: 'Reach the 2048 tile in HexaMerge', tickets: 200, icon: '👑' },

    // Prism Match (Block Blast)
    { id: 'bb_clear5', game: 'blockblast', title: 'Line Sweeper', desc: 'Clear 5 lines in Prism Match', tickets: 25, icon: '🧩' },
    { id: 'bb_combo', game: 'blockblast', title: 'Prism Shatter', desc: 'Clear 2+ lines in a single placement', tickets: 50, icon: '💥' },
    { id: 'bb_score1k', game: 'blockblast', title: 'Master Architect', desc: 'Score 1,000+ in Prism Match', tickets: 80, icon: '🏛️' },

    // StarViper (Shooter)
    { id: 'sh_wave3', game: 'shooter', title: 'Ace Pilot', desc: 'Survive to Wave 3 in StarViper', tickets: 35, icon: '🚀' },
    { id: 'sh_boss', game: 'shooter', title: 'Dreadnought Slayer', desc: 'Defeat a Boss Ship in StarViper', tickets: 100, icon: '👾' },
    { id: 'sh_kills50', game: 'shooter', title: 'Star Sweeper', desc: 'Destroy 50 enemy ships total', tickets: 60, icon: '🎯' },

    // Orbit Miner (Idle)
    { id: 'idle_fleet', game: 'idle', title: 'Mining Armada', desc: 'Own 5 mining ships in Orbit Miner', tickets: 35, icon: '🛰️' },
    { id: 'idle_sector2', game: 'idle', title: 'Deep Space Jump', desc: 'Unlock Cobalt Ring sector', tickets: 65, icon: '🪐' },
    { id: 'idle_million', game: 'idle', title: 'Ore Baron', desc: 'Mine 1,000,000 total ore value', tickets: 120, icon: '☄️' },

    // Bistro Tycoon
    { id: 'tyc_manager', game: 'tycoon', title: 'Hands-Free Boss', desc: 'Hire your first shop manager', tickets: 30, icon: '👨‍🍳' },
    { id: 'tyc_shops4', game: 'tycoon', title: 'Food Court Mogul', desc: 'Unlock 4 distinct food stations', tickets: 70, icon: '🍜' },
    { id: 'tyc_franchise', game: 'tycoon', title: 'Global Franchise', desc: 'Expand your Bistro Franchise', tickets: 150, icon: '🏢' },

    // Neon Reflex & Global
    { id: 'ref_500', game: 'reflex', title: 'Velocity Rush', desc: 'Reach 500m in Neon Reflex', tickets: 40, icon: '🏎️' },
    { id: 'hub_explorer', game: 'global', title: 'Arcade Explorer', desc: 'Play 4 different games in PocketArcade', tickets: 50, icon: '🕹️' },
    { id: 'hub_tickets500', game: 'global', title: 'High Roller', desc: 'Accumulate 500 Arcade Tickets', tickets: 100, icon: '🎟️' },

    // Emulation Lair (v2.0)
    { id: 'emu_first_boot', game: 'lair', title: 'Retro Reboot', desc: 'Boot a cartridge in the Emulation Lair', tickets: 35, icon: '📺' },
    { id: 'emu_savestate', game: 'lair', title: 'Time Capsule', desc: 'Save a state inside any emulator', tickets: 30, icon: '💾' },
    { id: 'emu_collector', game: 'lair', title: 'Console Hopper', desc: 'Play 3 different emulated systems', tickets: 75, icon: '🎮' },
    { id: 'emu_import', game: 'lair', title: 'ROM Archivist', desc: 'Import a custom ROM into the offline vault', tickets: 60, icon: '📼' }
  ];

  const listeners = [];

  function onUnlock(fn) {
    listeners.push(fn);
    return () => {
      const idx = listeners.indexOf(fn);
      if (idx >= 0) listeners.splice(idx, 1);
    };
  }

  function unlock(id) {
    const Storage = root.PA && root.PA.Storage;
    if (!Storage) return false;
    const state = Storage.getState();
    if (state.achievements[id]) return false;
    const def = LIST.find((a) => a.id === id);
    if (!def) return false;

    state.achievements[id] = { unlockedAt: Date.now() };
    Storage.addTickets(def.tickets);

    if (root.PA && root.PA.SFX) {
      root.PA.SFX.play('trophy');
    }
    listeners.forEach((fn) => {
      try { fn(def); } catch (_) {}
    });

    if (state.tickets >= 500 && !state.achievements.hub_tickets500 && id !== 'hub_tickets500') {
      unlock('hub_tickets500');
    }
    return true;
  }

  function getProgress() {
    const Storage = root.PA && root.PA.Storage;
    const unlocked = Storage ? Storage.getState().achievements : {};
    const count = Object.keys(unlocked).length;
    return { unlocked, count, total: LIST.length, list: LIST };
  }

  return { LIST, unlock, onUnlock, getProgress };
});
