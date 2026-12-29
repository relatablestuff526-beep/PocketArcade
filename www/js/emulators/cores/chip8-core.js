(function (root, factory) {
  const mod = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = mod;
  root.PA = root.PA || {};
  root.PA.EmuCHIP8 = mod;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (root) {
  const PALETTES = [
    { name: 'Amber CRT', bg: [14, 13, 10], fg: [245, 178, 36] },
    { name: 'Phosphor Green', bg: [9, 18, 12], fg: [52, 211, 153] },
    { name: 'Cyber Cyan', bg: [10, 15, 24], fg: [56, 189, 248] },
    { name: 'Classic Mono', bg: [16, 18, 22], fg: [244, 242, 236] }
  ];

  const FONTSET = [
    0xF0, 0x90, 0x90, 0x90, 0xF0, // 0
    0x20, 0x60, 0x20, 0x20, 0x70, // 1
    0xF0, 0x10, 0xF0, 0x80, 0xF0, // 2
    0xF0, 0x10, 0xF0, 0x10, 0xF0, // 3
    0x90, 0x90, 0xF0, 0x10, 0x10, // 4
    0xF0, 0x80, 0xF0, 0x10, 0xF0, // 5
    0xF0, 0x80, 0xF0, 0x90, 0xF0, // 6
    0xF0, 0x10, 0x20, 0x40, 0x40, // 7
    0xF0, 0x90, 0xF0, 0x90, 0xF0, // 8
    0xF0, 0x90, 0xF0, 0x10, 0xF0, // 9
    0xF0, 0x90, 0xF0, 0x90, 0x90, // A
    0xE0, 0x90, 0xE0, 0x90, 0xE0, // B
    0xF0, 0x80, 0x80, 0x80, 0xF0, // C
    0xE0, 0x90, 0x90, 0x90, 0xE0, // D
    0xF0, 0x80, 0xF0, 0x80, 0xF0, // E
    0xF0, 0x80, 0xF0, 0x80, 0x80  // F
  ];

  // Friendly D-pad -> CHIP-8 hex key mapping (covers standard CHIP-8 games)
  const BUTTON_TO_KEYS = {
    up: [0x2, 0x1],
    down: [0x8, 0x4],
    left: [0x4, 0x7],
    right: [0x6, 0x9],
    a: [0x5, 0xA],
    b: [0x6, 0xB],
    start: [0x5, 0x0],
    select: [0x0]
  };

  function createCore() {
    const memory = new Uint8Array(4096);
    const V = new Uint8Array(16);
    const stack = new Uint16Array(16);
    const keys = new Uint8Array(16);
    const rplFlags = new Uint8Array(8);
    let hires = false;
    let width = 64;
    let height = 32;
    let gfx = new Uint8Array(128 * 64);
    let I = 0;
    let pc = 0x200;
    let sp = 0;
    let delayTimer = 0;
    let soundTimer = 0;
    let waitingKeyReg = -1;
    let romBytes = null;
    let paletteIdx = 0;
    let imageData = null;

    function resetMachine() {
      memory.fill(0);
      V.fill(0);
      stack.fill(0);
      keys.fill(0);
      gfx.fill(0);
      hires = false;
      width = 64;
      height = 32;
      I = 0;
      pc = 0x200;
      sp = 0;
      delayTimer = 0;
      soundTimer = 0;
      waitingKeyReg = -1;
      for (let i = 0; i < FONTSET.length; i++) memory[0x50 + i] = FONTSET[i];
      if (romBytes) {
        const len = Math.min(romBytes.length, 4096 - 0x200);
        for (let i = 0; i < len; i++) memory[0x200 + i] = romBytes[i];
      }
    }

    function loadROM(bytes) {
      romBytes = bytes instanceof Uint8Array ? bytes.slice() : new Uint8Array(bytes);
      resetMachine();
    }

    function stepInstruction() {
      if (waitingKeyReg >= 0) {
        for (let k = 0; k < 16; k++) {
          if (keys[k]) {
            V[waitingKeyReg] = k;
            waitingKeyReg = -1;
            break;
          }
        }
        return;
      }

      if (pc < 0 || pc >= 4095) pc = 0x200;
      const op = (memory[pc] << 8) | memory[pc + 1];
      pc = (pc + 2) & 0x0FFF;

      const nnn = op & 0x0FFF;
      const n = op & 0x000F;
      const x = (op >> 8) & 0x0F;
      const y = (op >> 4) & 0x0F;
      const kk = op & 0x00FF;

      switch (op & 0xF000) {
        case 0x0000:
          if (op === 0x00E0) {
            gfx.fill(0);
          } else if (op === 0x00EE) {
            if (sp > 0) pc = stack[--sp];
          } else if (op === 0x00FE) {
            hires = false; width = 64; height = 32; gfx.fill(0);
          } else if (op === 0x00FF) {
            hires = true; width = 128; height = 64; gfx.fill(0);
          } else if ((op & 0xFFF0) === 0x00C0) {
            // SCHIP scroll down N lines
            for (let row = height - 1; row >= 0; row--) {
              for (let col = 0; col < width; col++) {
                gfx[row * width + col] = row >= n ? gfx[(row - n) * width + col] : 0;
              }
            }
          }
          break;
        case 0x1000:
          pc = nnn;
          break;
        case 0x2000:
          if (sp < 16) stack[sp++] = pc;
          pc = nnn;
          break;
        case 0x3000:
          if (V[x] === kk) pc = (pc + 2) & 0x0FFF;
          break;
        case 0x4000:
          if (V[x] !== kk) pc = (pc + 2) & 0x0FFF;
          break;
        case 0x5000:
          if (V[x] === V[y]) pc = (pc + 2) & 0x0FFF;
          break;
        case 0x6000:
          V[x] = kk;
          break;
        case 0x7000:
          V[x] = (V[x] + kk) & 0xFF;
          break;
        case 0x8000:
          switch (n) {
            case 0x0: V[x] = V[y]; break;
            case 0x1: V[x] |= V[y]; break;
            case 0x2: V[x] &= V[y]; break;
            case 0x3: V[x] ^= V[y]; break;
            case 0x4: {
              const sum = V[x] + V[y];
              V[0xF] = sum > 255 ? 1 : 0;
              V[x] = sum & 0xFF;
              break;
            }
            case 0x5: {
              V[0xF] = V[x] >= V[y] ? 1 : 0;
              V[x] = (V[x] - V[y]) & 0xFF;
              break;
            }
            case 0x6: {
              V[0xF] = V[x] & 1;
              V[x] >>= 1;
              break;
            }
            case 0x7: {
              V[0xF] = V[y] >= V[x] ? 1 : 0;
              V[x] = (V[y] - V[x]) & 0xFF;
              break;
            }
            case 0xE: {
              V[0xF] = (V[x] >> 7) & 1;
              V[x] = (V[x] << 1) & 0xFF;
              break;
            }
          }
          break;
        case 0x9000:
          if (V[x] !== V[y]) pc = (pc + 2) & 0x0FFF;
          break;
        case 0xA000:
          I = nnn;
          break;
        case 0xB000:
          pc = (nnn + V[0]) & 0x0FFF;
          break;
        case 0xC000:
          V[x] = (Math.floor(Math.random() * 256)) & kk;
          break;
        case 0xD000: {
          const sx = V[x] % width;
          const sy = V[y] % height;
          V[0xF] = 0;
          const rows = (n === 0 && hires) ? 16 : n;
          for (let row = 0; row < rows; row++) {
            const py = (sy + row) % height;
            if (n === 0 && hires) {
              const word = (memory[(I + row * 2) & 0xFFF] << 8) | memory[(I + row * 2 + 1) & 0xFFF];
              for (let bit = 0; bit < 16; bit++) {
                if ((word & (0x8000 >> bit)) !== 0) {
                  const px = (sx + bit) % width;
                  const idx = py * width + px;
                  if (gfx[idx]) V[0xF] = 1;
                  gfx[idx] ^= 1;
                }
              }
            } else {
              const sprite = memory[(I + row) & 0xFFF];
              for (let bit = 0; bit < 8; bit++) {
                if ((sprite & (0x80 >> bit)) !== 0) {
                  const px = (sx + bit) % width;
                  const idx = py * width + px;
                  if (gfx[idx]) V[0xF] = 1;
                  gfx[idx] ^= 1;
                }
              }
            }
          }
          break;
        }
        case 0xE000:
          if (kk === 0x9E) {
            if (keys[V[x] & 0x0F]) pc = (pc + 2) & 0x0FFF;
          } else if (kk === 0xA1) {
            if (!keys[V[x] & 0x0F]) pc = (pc + 2) & 0x0FFF;
          }
          break;
        case 0xF000:
          switch (kk) {
            case 0x07: V[x] = delayTimer; break;
            case 0x0A: waitingKeyReg = x; break;
            case 0x15: delayTimer = V[x]; break;
            case 0x18: soundTimer = V[x]; break;
            case 0x1E: I = (I + V[x]) & 0x0FFF; break;
            case 0x29: I = 0x50 + (V[x] & 0x0F) * 5; break;
            case 0x33:
              memory[I & 0xFFF] = Math.floor(V[x] / 100);
              memory[(I + 1) & 0xFFF] = Math.floor((V[x] % 100) / 10);
              memory[(I + 2) & 0xFFF] = V[x] % 10;
              break;
            case 0x55:
              for (let i = 0; i <= x; i++) memory[(I + i) & 0xFFF] = V[i];
              break;
            case 0x65:
              for (let i = 0; i <= x; i++) V[i] = memory[(I + i) & 0xFFF];
              break;
            case 0x75:
              for (let i = 0; i <= Math.min(7, x); i++) rplFlags[i] = V[i];
              break;
            case 0x85:
              for (let i = 0; i <= Math.min(7, x); i++) V[i] = rplFlags[i];
              break;
          }
          break;
      }
    }

    function stepFrame() {
      const cyclesPerFrame = hires ? 24 : 12;
      for (let i = 0; i < cyclesPerFrame; i++) stepInstruction();
      if (delayTimer > 0) delayTimer--;
      if (soundTimer > 0) {
        if (soundTimer === 1 && root.PA && root.PA.SFX) {
          root.PA.SFX.tone(440, 0.06, 'square', 0.08);
        }
        soundTimer--;
      }
    }

    function renderToCanvas(ctx, pIdx) {
      if (typeof pIdx === 'number') paletteIdx = pIdx % PALETTES.length;
      const pal = PALETTES[paletteIdx] || PALETTES[0];
      const cw = ctx.canvas.width;
      const ch = ctx.canvas.height;
      if (!imageData || imageData.width !== width || imageData.height !== height) {
        imageData = ctx.createImageData(width, height);
      }
      const d = imageData.data;
      for (let i = 0; i < width * height; i++) {
        const c = gfx[i] ? pal.fg : pal.bg;
        const p = i * 4;
        d[p] = c[0];
        d[p + 1] = c[1];
        d[p + 2] = c[2];
        d[p + 3] = 255;
      }
      if (cw === width && ch === height) {
        ctx.putImageData(imageData, 0, 0);
      } else {
        ctx.fillStyle = `rgb(${pal.bg[0]},${pal.bg[1]},${pal.bg[2]})`;
        ctx.fillRect(0, 0, cw, ch);
        const sx = cw / width;
        const sy = ch / height;
        ctx.fillStyle = `rgb(${pal.fg[0]},${pal.fg[1]},${pal.fg[2]})`;
        for (let y = 0; y < height; y++) {
          for (let x = 0; x < width; x++) {
            if (gfx[y * width + x]) {
              ctx.fillRect(Math.floor(x * sx), Math.floor(y * sy), Math.ceil(sx), Math.ceil(sy));
            }
          }
        }
      }
    }

    function setButton(name, pressed) {
      if (typeof name === 'string' && /^hex([0-9a-f])$/i.test(name)) {
        const k = parseInt(name.slice(3), 16);
        keys[k] = pressed ? 1 : 0;
        return;
      }
      const mapped = BUTTON_TO_KEYS[name];
      if (!mapped) return;
      for (const k of mapped) keys[k] = pressed ? 1 : 0;
    }

    function saveState() {
      return {
        memory: Array.from(memory),
        V: Array.from(V),
        stack: Array.from(stack),
        rplFlags: Array.from(rplFlags),
        gfx: Array.from(gfx),
        hires, width, height, I, pc, sp, delayTimer, soundTimer, waitingKeyReg
      };
    }

    function loadState(st) {
      if (!st || !st.memory) return false;
      memory.set(st.memory);
      V.set(st.V);
      stack.set(st.stack);
      if (st.rplFlags) rplFlags.set(st.rplFlags);
      gfx.set(st.gfx);
      hires = Boolean(st.hires);
      width = st.width || 64;
      height = st.height || 32;
      I = st.I || 0;
      pc = st.pc || 0x200;
      sp = st.sp || 0;
      delayTimer = st.delayTimer || 0;
      soundTimer = st.soundTimer || 0;
      waitingKeyReg = st.waitingKeyReg !== undefined ? st.waitingKeyReg : -1;
      return true;
    }

    return {
      system: 'chip8',
      get width() { return 256; },
      get height() { return 128; },
      palettes: PALETTES,
      loadROM,
      stepFrame,
      renderToCanvas,
      getGfx: () => gfx,
      getRegisters: () => ({ V, I, pc, sp, delayTimer, soundTimer }),
      setButton,
      saveState,
      loadState,
      reset: resetMachine,
      destroy() {}
    };
  }

  return { PALETTES, createCore };
});
