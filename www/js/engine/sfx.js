(function (root, factory) {
  const mod = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = mod;
  root.PA = root.PA || {};
  root.PA.SFX = mod;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (root) {
  let audioCtx = null;

  function isSoundEnabled() {
    return !(root.PA && root.PA.Storage && root.PA.Storage.getState().settings.sound === false);
  }

  function isHapticsEnabled() {
    return !(root.PA && root.PA.Storage && root.PA.Storage.getState().settings.haptics === false);
  }

  function ensureContext() {
    if (!isSoundEnabled()) return null;
    if (typeof root.AudioContext === 'undefined' && typeof root.webkitAudioContext === 'undefined') {
      return null;
    }
    if (!audioCtx) {
      const Ctx = root.AudioContext || root.webkitAudioContext;
      try {
        audioCtx = new Ctx();
      } catch (_) {
        return null;
      }
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function haptic(style = 'light') {
    if (!isHapticsEnabled()) return;
    try {
      if (
        root.webkit &&
        root.webkit.messageHandlers &&
        root.webkit.messageHandlers.haptic
      ) {
        root.webkit.messageHandlers.haptic.postMessage({ style });
        return;
      }
      if (root.navigator && typeof root.navigator.vibrate === 'function') {
        const ms = style === 'heavy' || style === 'error' ? 28 : style === 'medium' || style === 'success' ? 16 : 8;
        root.navigator.vibrate(ms);
      }
    } catch (_) {
      // Ignore haptics errors
    }
  }

  function tone(freq, duration = 0.08, type = 'triangle', gainVal = 0.12, endFreq = null, delay = 0) {
    const ctx = ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainVal, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch (_) {
      // Ignore audio synthesis issues
    }
  }

  function play(name) {
    switch (name) {
      case 'tap':
        tone(520, 0.05, 'triangle', 0.1, 680);
        haptic('light');
        break;
      case 'crit':
        tone(760, 0.08, 'sine', 0.14, 1180);
        tone(1180, 0.12, 'triangle', 0.12, 1560, 0.05);
        haptic('medium');
        break;
      case 'upgrade':
        tone(440, 0.07, 'triangle', 0.11, 554);
        tone(659, 0.11, 'triangle', 0.11, 880, 0.06);
        haptic('medium');
        break;
      case 'merge':
        tone(380, 0.07, 'sine', 0.12, 570);
        haptic('light');
        break;
      case 'clear':
        tone(523, 0.09, 'triangle', 0.13);
        tone(659, 0.09, 'triangle', 0.13, null, 0.06);
        tone(784, 0.15, 'triangle', 0.14, null, 0.12);
        haptic('success');
        break;
      case 'combo':
        tone(620, 0.08, 'sine', 0.13, 930);
        tone(930, 0.12, 'sine', 0.13, 1240, 0.06);
        haptic('medium');
        break;
      case 'shoot':
        tone(820, 0.045, 'square', 0.045, 240);
        break;
      case 'hit':
        tone(220, 0.05, 'sawtooth', 0.07, 110);
        break;
      case 'explosion':
        tone(140, 0.18, 'sawtooth', 0.13, 38);
        tone(90, 0.22, 'square', 0.09, 28, 0.03);
        haptic('heavy');
        break;
      case 'powerup':
        tone(523, 0.07, 'sine', 0.12);
        tone(659, 0.07, 'sine', 0.12, null, 0.05);
        tone(1046, 0.14, 'sine', 0.13, null, 0.1);
        haptic('success');
        break;
      case 'cash':
        tone(987, 0.06, 'sine', 0.1);
        tone(1318, 0.12, 'sine', 0.11, null, 0.05);
        haptic('light');
        break;
      case 'trophy':
        tone(523, 0.09, 'triangle', 0.14);
        tone(659, 0.09, 'triangle', 0.14, null, 0.08);
        tone(784, 0.09, 'triangle', 0.14, null, 0.16);
        tone(1046, 0.24, 'triangle', 0.16, null, 0.24);
        haptic('success');
        break;
      case 'gameover':
        tone(340, 0.14, 'sawtooth', 0.12, 220);
        tone(220, 0.25, 'sawtooth', 0.12, 110, 0.12);
        haptic('error');
        break;
      case 'switch':
        tone(460, 0.04, 'sine', 0.08, 620);
        haptic('light');
        break;
      default:
        tone(440, 0.05, 'sine', 0.08);
    }
  }

  return { play, haptic, tone };
});
