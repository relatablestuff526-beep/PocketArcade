(function (root, factory) {
  const mod = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = mod;
  root.PA = root.PA || {};
  root.PA.Storage = mod;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (root) {
  const STORAGE_KEY = 'pocketarcade_save_v1';
  const SAVE_VERSION = 1;

  function createDefaultState() {
    return {
      version: SAVE_VERSION,
      createdAt: Date.now(),
      lastSavedAt: Date.now(),
      tickets: 0,
      settings: {
        sound: true,
        haptics: true,
        reducedMotion: false
      },
      achievements: {},
      stats: {
        gamesPlayed: 0,
        totalTaps: 0,
        totalEnemiesDestroyed: 0,
        totalLinesCleared: 0,
        totalBest2048: 0,
        totalReflexBest: 0
      },
      games: {
        clicker: null,
        puzzle2048: null,
        blockblast: null,
        shooter: null,
        idle: null,
        tycoon: null,
        reflex: null
      }
    };
  }

  function deepMerge(base, incoming) {
    if (!incoming || typeof incoming !== 'object') return base;
    const result = Array.isArray(base) ? base.slice() : Object.assign({}, base);
    for (const key of Object.keys(incoming)) {
      if (
        incoming[key] &&
        typeof incoming[key] === 'object' &&
        !Array.isArray(incoming[key]) &&
        base[key] &&
        typeof base[key] === 'object' &&
        !Array.isArray(base[key])
      ) {
        result[key] = deepMerge(base[key], incoming[key]);
      } else {
        result[key] = incoming[key];
      }
    }
    return result;
  }

  let state = createDefaultState();
  let memoryFallback = null;

  function getStore() {
    try {
      if (root.localStorage) {
        root.localStorage.setItem('__pa_test', '1');
        root.localStorage.removeItem('__pa_test');
        return root.localStorage;
      }
    } catch (_) {
      return null;
    }
    return null;
  }

  function postNativeStorage(serialized) {
    try {
      if (
        root.webkit &&
        root.webkit.messageHandlers &&
        root.webkit.messageHandlers.storage
      ) {
        root.webkit.messageHandlers.storage.postMessage({
          action: 'save',
          key: STORAGE_KEY,
          payload: serialized
        });
      }
    } catch (_) {
      // Ignore outside native iOS shell
    }
  }

  function load() {
    const store = getStore();
    let raw = null;
    if (store) {
      raw = store.getItem(STORAGE_KEY);
    } else {
      raw = memoryFallback;
    }

    // Native iOS bootstrap injection fallback (injected by Swift if localStorage was wiped)
    if (!raw && typeof root.__PA_NATIVE_SAVE__ === 'string' && root.__PA_NATIVE_SAVE__.length > 2) {
      raw = root.__PA_NATIVE_SAVE__;
    }

    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        state = deepMerge(createDefaultState(), parsed);
        state.version = SAVE_VERSION;
      } catch (_) {
        state = createDefaultState();
      }
    } else {
      state = createDefaultState();
    }
    return state;
  }

  function save() {
    state.lastSavedAt = Date.now();
    const serialized = JSON.stringify(state);
    const store = getStore();
    if (store) {
      try {
        store.setItem(STORAGE_KEY, serialized);
      } catch (_) {
        memoryFallback = serialized;
      }
    } else {
      memoryFallback = serialized;
    }
    postNativeStorage(serialized);
    return state;
  }

  function getState() {
    return state;
  }

  function setState(nextState) {
    state = deepMerge(createDefaultState(), nextState);
    return save();
  }

  function getGame(gameId, defaultFactory) {
    if (!state.games[gameId]) {
      state.games[gameId] = typeof defaultFactory === 'function' ? defaultFactory() : {};
    }
    return state.games[gameId];
  }

  function setGame(gameId, data) {
    state.games[gameId] = data;
    return save();
  }

  function addTickets(amount) {
    if (!Number.isFinite(amount) || amount <= 0) return state.tickets;
    state.tickets = Math.floor(state.tickets + amount);
    save();
    if (typeof root.document !== 'undefined') {
      const el = root.document.getElementById('nav-tickets');
      if (el && root.PA && root.PA.Format) {
        el.textContent = root.PA.Format.number(state.tickets);
      }
    }
    return state.tickets;
  }

  function exportCode() {
    save();
    const json = JSON.stringify(state);
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(json, 'utf8').toString('base64');
    }
    return root.btoa(unescape(encodeURIComponent(json)));
  }

  function importCode(code) {
    if (typeof code !== 'string' || !code.trim()) {
      return { ok: false, error: 'Empty save code.' };
    }
    try {
      const cleaned = code.trim();
      const json = typeof Buffer !== 'undefined'
        ? Buffer.from(cleaned, 'base64').toString('utf8')
        : decodeURIComponent(escape(root.atob(cleaned)));
      const parsed = JSON.parse(json);
      if (!parsed || typeof parsed !== 'object' || !parsed.games) {
        return { ok: false, error: 'Invalid PocketArcade save format.' };
      }
      state = deepMerge(createDefaultState(), parsed);
      save();
      return { ok: true, state };
    } catch (err) {
      return { ok: false, error: 'Could not decode save code.' };
    }
  }

  function resetAll() {
    state = createDefaultState();
    save();
    return state;
  }

  return {
    STORAGE_KEY,
    createDefaultState,
    load,
    save,
    getState,
    setState,
    getGame,
    setGame,
    addTickets,
    exportCode,
    importCode,
    resetAll
  };
});
