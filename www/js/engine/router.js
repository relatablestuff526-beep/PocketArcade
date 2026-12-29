(function (root, factory) {
  const mod = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = mod;
  root.PA = root.PA || {};
  root.PA.Router = mod;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (root) {
  let currentId = 'hub';
  let activeCleanup = null;
  const views = {};
  const listeners = [];

  function register(id, controller) {
    views[id] = controller;
  }

  function onChange(fn) {
    listeners.push(fn);
  }

  function navigate(id, container) {
    if (typeof activeCleanup === 'function') {
      try { activeCleanup(); } catch (_) {}
      activeCleanup = null;
    }
    currentId = id;
    if (root.PA && root.PA.SFX && id !== 'hub') {
      root.PA.SFX.play('switch');
    }

    const ctrl = views[id];
    if (ctrl && typeof ctrl.mount === 'function' && container) {
      container.innerHTML = '';
      const cleanup = ctrl.mount(container);
      if (typeof cleanup === 'function') {
        activeCleanup = cleanup;
      }
    }

    listeners.forEach((fn) => {
      try { fn(id); } catch (_) {}
    });
  }

  function getCurrent() {
    return currentId;
  }

  return { register, navigate, onChange, getCurrent };
});
