(function (root, factory) {
  const mod = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = mod;
  root.PA = root.PA || {};
  root.PA.EmuNES = mod;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (root) {
  const WIDTH = 256;
  const HEIGHT = 240;

  function bytesToBinaryString(bytes) {
    let out = '';
    const chunk = 8192;
    for (let i = 0; i < bytes.length; i += chunk) {
      out += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return out;
  }

  function createCore(options = {}) {
    const jsnesLib = options.jsnes || root.jsnes;
    if (!jsnesLib || !jsnesLib.NES) {
      throw new Error('JSNES core not loaded');
    }

    const fb32 = new Uint32Array(WIDTH * HEIGHT);
    let imageData = null;
    let audioCtx = null;
    let audioNode = null;
    const audioQueueL = new Float32Array(8192);
    const audioQueueR = new Float32Array(8192);
    let writePos = 0;
    let readPos = 0;
    let romBytes = null;
    let activeCheats = [];

    function soundEnabled() {
      return !(root.PA && root.PA.Storage && root.PA.Storage.getState().settings.sound === false);
    }

    function ensureAudio() {
      if (!soundEnabled()) return;
      if (audioCtx || (typeof root.AudioContext === 'undefined' && typeof root.webkitAudioContext === 'undefined')) return;
      try {
        const Ctx = root.AudioContext || root.webkitAudioContext;
        audioCtx = new Ctx();
        if (typeof audioCtx.createScriptProcessor === 'function') {
          audioNode = audioCtx.createScriptProcessor(1024, 0, 2);
          audioNode.onaudioprocess = (e) => {
            const outL = e.outputBuffer.getChannelData(0);
            const outR = e.outputBuffer.getChannelData(1);
            const muted = !soundEnabled();
            for (let i = 0; i < outL.length; i++) {
              if (!muted && readPos !== writePos) {
                outL[i] = audioQueueL[readPos] * 0.45;
                outR[i] = audioQueueR[readPos] * 0.45;
                readPos = (readPos + 1) & 8191;
              } else {
                outL[i] = 0;
                outR[i] = 0;
              }
            }
          };
          audioNode.connect(audioCtx.destination);
        }
      } catch (_) {
        audioCtx = null;
      }
    }

    const nes = new jsnesLib.NES({
      onFrame(frameBuffer) {
        for (let i = 0; i < WIDTH * HEIGHT; i++) {
          fb32[i] = 0xff000000 | frameBuffer[i];
        }
      },
      onAudioSample(left, right) {
        const next = (writePos + 1) & 8191;
        if (next !== readPos) {
          audioQueueL[writePos] = left;
          audioQueueR[writePos] = right;
          writePos = next;
        }
      }
    });

    const C = jsnesLib.Controller;
    const BTN_MAP = {
      a: C.BUTTON_A,
      b: C.BUTTON_B,
      select: C.BUTTON_SELECT,
      start: C.BUTTON_START,
      up: C.BUTTON_UP,
      down: C.BUTTON_DOWN,
      left: C.BUTTON_LEFT,
      right: C.BUTTON_RIGHT,
      turboA: C.BUTTON_TURBO_A !== undefined ? C.BUTTON_TURBO_A : C.BUTTON_A,
      turboB: C.BUTTON_TURBO_B !== undefined ? C.BUTTON_TURBO_B : C.BUTTON_B
    };

    function loadROM(bytes) {
      romBytes = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
      const binStr = bytesToBinaryString(romBytes);
      nes.loadROM(binStr);
      // Warm up 2 frames so framebuffer is immediately populated
      nes.frame();
      nes.frame();
    }

    function stepFrame() {
      ensureAudio();
      if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
      nes.frame();
    }

    function renderToCanvas(ctx) {
      if (!imageData || imageData.width !== WIDTH || imageData.height !== HEIGHT) {
        imageData = ctx.createImageData(WIDTH, HEIGHT);
      }
      const dst32 = new Uint32Array(imageData.data.buffer);
      dst32.set(fb32);
      ctx.putImageData(imageData, 0, 0);
    }

    function setButton(name, pressed) {
      const code = BTN_MAP[name];
      if (code === undefined) return;
      if (pressed) nes.buttonDown(1, code);
      else nes.buttonUp(1, code);
    }

    function addCheat(code) {
      const cleaned = String(code || '').trim().toUpperCase();
      if (!cleaned || !nes.gameGenie) return { ok: false, error: 'Invalid Game Genie code' };
      try {
        nes.gameGenie.addCode(cleaned);
        if (!activeCheats.includes(cleaned)) activeCheats.push(cleaned);
        return { ok: true, codes: activeCheats.slice() };
      } catch (e) {
        return { ok: false, error: e.message || 'Invalid Game Genie code' };
      }
    }

    function clearCheats() {
      if (nes.gameGenie && typeof nes.gameGenie.removeAllCodes === 'function') {
        nes.gameGenie.removeAllCodes();
      }
      activeCheats = [];
    }

    function saveState() {
      return nes.toJSON();
    }

    function loadState(stateObj) {
      if (!stateObj) return false;
      nes.fromJSON(stateObj);
      nes.frame();
      return true;
    }

    function reset() {
      if (romBytes) loadROM(romBytes);
    }

    function destroy() {
      try {
        if (audioNode) audioNode.disconnect();
        if (audioCtx) audioCtx.close();
      } catch (_) {}
      audioNode = null;
      audioCtx = null;
    }

    return {
      system: 'nes',
      width: WIDTH,
      height: HEIGHT,
      loadROM,
      stepFrame,
      renderToCanvas,
      getFramebuffer: () => fb32,
      setButton,
      addCheat,
      clearCheats,
      getCheats: () => activeCheats.slice(),
      saveState,
      loadState,
      reset,
      destroy
    };
  }

  return { WIDTH, HEIGHT, createCore };
});
