(function (root, factory) {
  const mod = factory();
  if (typeof module === 'object' && module.exports) module.exports = mod;
  root.PA = root.PA || {};
  root.PA.Format = mod;
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  const SUFFIXES = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];

  function number(value, decimals = 2) {
    if (!Number.isFinite(value)) return '0';
    const sign = value < 0 ? '-' : '';
    const abs = Math.abs(value);
    if (abs < 1000) {
      if (abs === Math.floor(abs)) return sign + Math.floor(abs).toString();
      if (abs < 10) return sign + abs.toFixed(Math.min(decimals, 2)).replace(/\.?0+$/, '');
      return sign + Math.floor(abs).toString();
    }
    const tier = Math.min(Math.floor(Math.log10(abs) / 3), SUFFIXES.length - 1);
    const scaled = abs / Math.pow(10, tier * 3);
    const formatted = scaled >= 100
      ? scaled.toFixed(0)
      : scaled >= 10
        ? scaled.toFixed(1)
        : scaled.toFixed(decimals);
    return sign + formatted.replace(/(\.\d*?[1-9])0+|\.0+$/, '$1') + SUFFIXES[tier];
  }

  function currency(value, symbol = '$') {
    if (!Number.isFinite(value)) return symbol + '0';
    const sign = value < 0 ? '-' : '';
    const abs = Math.abs(value);
    if (abs < 1000) {
      if (abs < 10 && abs !== Math.floor(abs)) {
        return sign + symbol + abs.toFixed(2);
      }
      return sign + symbol + Math.floor(abs).toLocaleString('en-US');
    }
    return sign + symbol + number(abs, 2);
  }

  function duration(seconds) {
    if (!Number.isFinite(seconds) || seconds <= 0) return '0s';
    const total = Math.floor(seconds);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  return { number, currency, duration, clamp };
});
