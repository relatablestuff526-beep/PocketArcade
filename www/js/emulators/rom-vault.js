(function (root, factory) {
  const mod = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = mod;
  root.PA = root.PA || {};
  root.PA.RomVault = mod;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (root) {
  const DB_NAME = 'pocketarcade_emulation_lair_v1';
  const DB_VERSION = 1;
  const STORE_ROMS = 'roms';
  const STORE_STATES = 'states';
  const META_KEY = 'pocketarcade_lair_meta_v1';

  const EXT_TO_SYSTEM = {
    '.nes': 'nes',
    '.gb': 'gb',
    '.gbc': 'gb',
    '.ch8': 'chip8',
    '.c8': 'chip8',
    '.sc8': 'chip8',
    '.sms': 'sms',
    '.gg': 'sms',
    '.a26': 'a2600',
    '.bin': 'a2600',
    '.p16': 'p16'
  };

  let dbPromise = null;
  const memRoms = new Map();
  const memStates = new Map();

  function detectSystemFromFilename(filename, fallbackSystem = null) {
    if (!filename || typeof filename !== 'string') return fallbackSystem;
    const lower = filename.toLowerCase().trim();
    const dot = lower.lastIndexOf('.');
    if (dot >= 0) {
      const ext = lower.slice(dot);
      if (EXT_TO_SYSTEM[ext]) return EXT_TO_SYSTEM[ext];
    }
    return fallbackSystem;
  }

  function cleanTitleFromFilename(filename) {
    if (!filename) return 'Untitled ROM';
    return filename
      .replace(/\.[^.]+$/, '')
      .replace(/[_-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim() || 'Untitled ROM';
  }

  function openDB() {
    if (dbPromise) return dbPromise;
    if (typeof root.indexedDB === 'undefined') {
      return Promise.resolve(null);
    }
    dbPromise = new Promise((resolve) => {
      try {
        const req = root.indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_ROMS)) {
            db.createObjectStore(STORE_ROMS, { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains(STORE_STATES)) {
            db.createObjectStore(STORE_STATES, { keyPath: 'key' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (_) {
        resolve(null);
      }
    });
    return dbPromise;
  }

  function loadMeta() {
    try {
      if (root.localStorage) {
        const raw = root.localStorage.getItem(META_KEY);
        if (raw) return JSON.parse(raw);
      }
    } catch (_) {}
    return { favorites: {}, playCounts: {}, lastPlayed: {}, recent: [], settings: { filter: 'crt', gbPalette: 0, chip8Palette: 0 } };
  }

  let metaCache = null;
  function getMeta() {
    if (!metaCache) metaCache = loadMeta();
    return metaCache;
  }

  function saveMeta() {
    try {
      if (root.localStorage && metaCache) {
        root.localStorage.setItem(META_KEY, JSON.stringify(metaCache));
      }
    } catch (_) {}
  }

  function toggleFavorite(romId) {
    const m = getMeta();
    m.favorites[romId] = !m.favorites[romId];
    if (!m.favorites[romId]) delete m.favorites[romId];
    saveMeta();
    return Boolean(m.favorites[romId]);
  }

  function isFavorite(romId) {
    return Boolean(getMeta().favorites[romId]);
  }

  function recordPlay(romId) {
    const m = getMeta();
    m.playCounts[romId] = (m.playCounts[romId] || 0) + 1;
    m.lastPlayed[romId] = Date.now();
    m.recent = [romId].concat((m.recent || []).filter((id) => id !== romId)).slice(0, 12);
    saveMeta();
  }

  function getPlayStats(romId) {
    const m = getMeta();
    return {
      plays: m.playCounts[romId] || 0,
      lastPlayed: m.lastPlayed[romId] || 0,
      favorite: Boolean(m.favorites[romId])
    };
  }

  function getLairSettings() {
    const m = getMeta();
    if (!m.settings) m.settings = { filter: 'crt', gbPalette: 0, chip8Palette: 0 };
    return m.settings;
  }

  function updateLairSettings(patch) {
    const s = getLairSettings();
    Object.assign(s, patch);
    saveMeta();
    return s;
  }

  async function importRom(fileOrBuffer, filename, preferredSystem = null) {
    const bytes = fileOrBuffer instanceof Uint8Array
      ? fileOrBuffer
      : fileOrBuffer instanceof ArrayBuffer
        ? new Uint8Array(fileOrBuffer)
        : new Uint8Array(await fileOrBuffer.arrayBuffer());

    const system = detectSystemFromFilename(filename, preferredSystem);
    if (!system) {
      throw new Error('Unsupported ROM extension. Supported: .nes, .gb, .gbc, .sms, .gg, .a26, .bin, .ch8, .c8, .sc8, .p16');
    }

    const record = {
      id: `user_${system}_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
      system,
      title: cleanTitleFromFilename(filename),
      filename,
      size: bytes.byteLength,
      addedAt: Date.now(),
      userImported: true,
      bytes: Array.from(bytes) // Safe structured clone across Safari/WKWebView IndexedDB
    };

    const db = await openDB();
    if (db) {
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_ROMS, 'readwrite');
        tx.objectStore(STORE_ROMS).put(record);
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
    } else {
      memRoms.set(record.id, record);
    }

    return Object.assign({}, record, { bytes: new Uint8Array(record.bytes) });
  }

  async function listUserRoms(system = null) {
    const db = await openDB();
    let all = [];
    if (db) {
      all = await new Promise((resolve) => {
        const tx = db.transaction(STORE_ROMS, 'readonly');
        const req = tx.objectStore(STORE_ROMS).getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => resolve([]);
      });
    } else {
      all = Array.from(memRoms.values());
    }
    const filtered = system ? all.filter((r) => r.system === system) : all;
    return filtered.map((r) => Object.assign({}, r, { bytes: new Uint8Array(r.bytes) }));
  }

  async function deleteUserRom(romId) {
    const db = await openDB();
    if (db) {
      await new Promise((resolve) => {
        const tx = db.transaction(STORE_ROMS, 'readwrite');
        tx.objectStore(STORE_ROMS).delete(romId);
        tx.oncomplete = resolve;
        tx.onerror = resolve;
      });
    } else {
      memRoms.delete(romId);
    }
  }

  async function saveState(romId, slot, data) {
    const key = `${romId}::slot${slot}`;
    const entry = { key, romId, slot, savedAt: Date.now(), data };
    const db = await openDB();
    if (db) {
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_STATES, 'readwrite');
        tx.objectStore(STORE_STATES).put(entry);
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
    } else {
      memStates.set(key, entry);
    }
    return entry;
  }

  async function loadState(romId, slot) {
    const key = `${romId}::slot${slot}`;
    const db = await openDB();
    if (db) {
      return new Promise((resolve) => {
        const tx = db.transaction(STORE_STATES, 'readonly');
        const req = tx.objectStore(STORE_STATES).get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
    }
    return memStates.get(key) || null;
  }

  async function listSaveSlots(romId) {
    const slots = [1, 2, 3];
    const results = {};
    for (const s of slots) {
      const found = await loadState(romId, s);
      results[s] = found ? { savedAt: found.savedAt } : null;
    }
    return results;
  }

  return {
    EXT_TO_SYSTEM,
    detectSystemFromFilename,
    cleanTitleFromFilename,
    importRom,
    listUserRoms,
    deleteUserRom,
    saveState,
    loadState,
    listSaveSlots,
    toggleFavorite,
    isFavorite,
    recordPlay,
    getPlayStats,
    getMeta,
    getLairSettings,
    updateLairSettings
  };
});
