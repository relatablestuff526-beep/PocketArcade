(function (root, factory) {
  const mod = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = mod;
  root.PA = root.PA || {};
  root.PA.EmuGB = mod;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (root) {
  const WIDTH = 160;
  const HEIGHT = 144;

  const PALETTES = [
    { name: 'DMG Classic', colors: [[155, 188, 15], [139, 172, 15], [48, 98, 48], [15, 56, 15]] },
    { name: 'GB Pocket', colors: [[224, 228, 214], [156, 162, 148], [86, 92, 82], [24, 28, 24]] },
    { name: 'Amber Glow', colors: [[254, 243, 199], [245, 158, 11], [146, 64, 14], [38, 18, 7]] },
    { name: 'Midnight Cyan', colors: [[207, 250, 254], [56, 189, 248], [14, 116, 144], [11, 22, 34]] },
    { name: 'Emerald LCD', colors: [[209, 250, 229], [52, 211, 153], [6, 95, 70], [8, 28, 21]] }
  ];

  function createCore() {
    let rom = new Uint8Array(0x8000);
    const vram = new Uint8Array(0x2000);
    const eram = new Uint8Array(0x8000);
    const wram = new Uint8Array(0x2000);
    const oam = new Uint8Array(0xA0);
    const io = new Uint8Array(0x80);
    const hram = new Uint8Array(0x7F);
    const fb = new Uint8Array(WIDTH * HEIGHT); // palette indices 0..3

    let A = 0x01, F = 0xB0, B = 0x00, C = 0x13, D = 0x00, E = 0xD8, H = 0x01, L = 0x4D;
    let SP = 0xFFFE, PC = 0x0100;
    let IE = 0, IME = false, halted = false;
    let mbcType = 0, romBank = 1, ramBank = 0, ramEnabled = false;
    let divCounter = 0, timaCounter = 0, scanlineCycles = 0, ly = 0;
    let paletteIdx = 0;
    let imageData = null;

    // Active-low joypad state: bit=0 means pressed
    const joy = { up: 0, down: 0, left: 0, right: 0, a: 0, b: 0, start: 0, select: 0 };

    function resetMachine() {
      vram.fill(0);
      wram.fill(0);
      oam.fill(0);
      io.fill(0);
      hram.fill(0);
      fb.fill(0);

      A = 0x01; F = 0xB0; B = 0x00; C = 0x13; D = 0x00; E = 0xD8; H = 0x01; L = 0x4D;
      SP = 0xFFFE; PC = 0x0100;
      IE = 0; IME = false; halted = false;
      romBank = 1; ramBank = 0; ramEnabled = false;
      divCounter = 0; timaCounter = 0; scanlineCycles = 0; ly = 0;

      // Standard post-boot DMG I/O defaults
      io[0x00] = 0xCF; // P1
      io[0x05] = 0x00; // TIMA
      io[0x06] = 0x00; // TMA
      io[0x07] = 0x00; // TAC
      io[0x0F] = 0xE1; // IF
      io[0x40] = 0x91; // LCDC (LCD on, BG on)
      io[0x41] = 0x85; // STAT
      io[0x42] = 0x00; // SCY
      io[0x43] = 0x00; // SCX
      io[0x44] = 0x00; // LY
      io[0x45] = 0x00; // LYC
      io[0x47] = 0xFC; // BGP
      io[0x48] = 0xFF; // OBP0
      io[0x49] = 0xFF; // OBP1
      io[0x4A] = 0x00; // WY
      io[0x4B] = 0x00; // WX
    }

    function loadROM(bytes) {
      const src = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
      const size = Math.max(0x8000, src.length);
      rom = new Uint8Array(size);
      rom.set(src);
      const cartType = rom[0x0147] || 0;
      if (cartType >= 1 && cartType <= 3) mbcType = 1;
      else if (cartType >= 0x0F && cartType <= 0x13) mbcType = 3;
      else if (cartType >= 0x19 && cartType <= 0x1E) mbcType = 5;
      else mbcType = 0;
      eram.fill(0);
      resetMachine();
    }

    function readJoypad() {
      const sel = io[0x00] & 0x30;
      let res = 0xC0 | sel | 0x0F;
      if ((sel & 0x10) === 0) {
        if (joy.right) res &= ~0x01;
        if (joy.left) res &= ~0x02;
        if (joy.up) res &= ~0x04;
        if (joy.down) res &= ~0x08;
      }
      if ((sel & 0x20) === 0) {
        if (joy.a) res &= ~0x01;
        if (joy.b) res &= ~0x02;
        if (joy.select) res &= ~0x04;
        if (joy.start) res &= ~0x08;
      }
      return res;
    }

    function rb(addr) {
      addr &= 0xFFFF;
      if (addr < 0x4000) return rom[addr] || 0;
      if (addr < 0x8000) {
        const bank = Math.max(1, romBank);
        const offset = ((bank * 0x4000) + (addr - 0x4000)) % rom.length;
        return rom[offset] || 0;
      }
      if (addr < 0xA000) return vram[addr - 0x8000];
      if (addr < 0xC000) {
        if (!ramEnabled) return 0xFF;
        return eram[((ramBank & 3) * 0x2000) + (addr - 0xA000)];
      }
      if (addr < 0xE000) return wram[addr - 0xC000];
      if (addr < 0xFE00) return wram[addr - 0xE000];
      if (addr < 0xFEA0) return oam[addr - 0xFE00];
      if (addr < 0xFF00) return 0xFF;
      if (addr < 0xFF80) {
        const reg = addr - 0xFF00;
        if (reg === 0x00) return readJoypad();
        if (reg === 0x44) return ly;
        return io[reg];
      }
      if (addr < 0xFFFF) return hram[addr - 0xFF80];
      return IE;
    }

    function wb(addr, val) {
      addr &= 0xFFFF;
      val &= 0xFF;
      if (addr < 0x2000) {
        ramEnabled = (val & 0x0F) === 0x0A;
        return;
      }
      if (addr < 0x4000) {
        if (mbcType === 1) {
          let b = val & 0x1F;
          if (b === 0) b = 1;
          romBank = (romBank & 0x60) | b;
        } else if (mbcType === 3) {
          romBank = (val & 0x7F) || 1;
        } else if (mbcType === 5) {
          if (addr < 0x3000) romBank = (romBank & 0x100) | val;
          else romBank = (romBank & 0xFF) | ((val & 1) << 8);
        }
        return;
      }
      if (addr < 0x6000) {
        if (mbcType === 1 || mbcType === 3 || mbcType === 5) ramBank = val & 0x03;
        return;
      }
      if (addr < 0x8000) return;
      if (addr < 0xA000) { vram[addr - 0x8000] = val; return; }
      if (addr < 0xC000) {
        if (ramEnabled) eram[((ramBank & 3) * 0x2000) + (addr - 0xA000)] = val;
        return;
      }
      if (addr < 0xE000) { wram[addr - 0xC000] = val; return; }
      if (addr < 0xFE00) { wram[addr - 0xE000] = val; return; }
      if (addr < 0xFEA0) { oam[addr - 0xFE00] = val; return; }
      if (addr < 0xFF00) return;
      if (addr < 0xFF80) {
        const reg = addr - 0xFF00;
        if (reg === 0x04) { io[0x04] = 0; divCounter = 0; return; }
        if (reg === 0x44) { ly = 0; return; }
        if (reg === 0x46) {
          // OAM DMA transfer
          const srcBase = val << 8;
          for (let i = 0; i < 0xA0; i++) oam[i] = rb(srcBase + i);
          io[0x46] = val;
          return;
        }
        if (reg === 0x14 && (val & 0x80) && root.PA && root.PA.SFX) {
          // Channel 1 trigger -> lightweight retro square tone
          const freqRaw = ((val & 0x07) << 8) | io[0x13];
          const hz = Math.max(90, Math.min(2000, Math.round(131072 / Math.max(1, 2048 - freqRaw))));
          root.PA.SFX.tone(hz, 0.055, 'square', 0.055);
        }
        io[reg] = val;
        return;
      }
      if (addr < 0xFFFF) { hram[addr - 0xFF80] = val; return; }
      IE = val;
    }

    function rw(addr) { return rb(addr) | (rb((addr + 1) & 0xFFFF) << 8); }
    function ww(addr, v) { wb(addr, v & 0xFF); wb((addr + 1) & 0xFFFF, (v >> 8) & 0xFF); }
    function fetch8() { const v = rb(PC); PC = (PC + 1) & 0xFFFF; return v; }
    function fetch16() { const lo = fetch8(); return lo | (fetch8() << 8); }
    function push(v) { SP = (SP - 1) & 0xFFFF; wb(SP, (v >> 8) & 0xFF); SP = (SP - 1) & 0xFFFF; wb(SP, v & 0xFF); }
    function pop() { const lo = rb(SP); SP = (SP + 1) & 0xFFFF; const hi = rb(SP); SP = (SP + 1) & 0xFFFF; return lo | (hi << 8); }

    function getR(idx) {
      switch (idx & 7) {
        case 0: return B; case 1: return C; case 2: return D; case 3: return E;
        case 4: return H; case 5: return L; case 6: return rb((H << 8) | L); default: return A;
      }
    }
    function setR(idx, v) {
      v &= 0xFF;
      switch (idx & 7) {
        case 0: B = v; break; case 1: C = v; break; case 2: D = v; break; case 3: E = v; break;
        case 4: H = v; break; case 5: L = v; break; case 6: wb((H << 8) | L, v); break; default: A = v; break;
      }
    }

    function setZNHC(z, n, h, c) {
      F = (z ? 0x80 : 0) | (n ? 0x40 : 0) | (h ? 0x20 : 0) | (c ? 0x10 : 0);
    }

    function aluAdd(v, carry) {
      const c = carry ? 1 : 0;
      const res = A + v + c;
      setZNHC((res & 0xFF) === 0, false, ((A & 0xF) + (v & 0xF) + c) > 0xF, res > 0xFF);
      A = res & 0xFF;
    }

    function aluSub(v, carry, store = true) {
      const c = carry ? 1 : 0;
      const res = A - v - c;
      setZNHC((res & 0xFF) === 0, true, ((A & 0xF) - (v & 0xF) - c) < 0, res < 0);
      if (store) A = res & 0xFF;
    }

    function execCB() {
      const op = fetch8();
      const reg = op & 7;
      let v = getR(reg);
      const grp = op >> 6;
      const bit = (op >> 3) & 7;
      if (grp === 0) {
        let c = 0;
        switch (bit) {
          case 0: c = v >> 7; v = ((v << 1) | c) & 0xFF; break; // RLC
          case 1: c = v & 1; v = ((v >> 1) | (c << 7)) & 0xFF; break; // RRC
          case 2: c = v >> 7; v = ((v << 1) | ((F & 0x10) ? 1 : 0)) & 0xFF; break; // RL
          case 3: c = v & 1; v = ((v >> 1) | ((F & 0x10) ? 0x80 : 0)) & 0xFF; break; // RR
          case 4: c = v >> 7; v = (v << 1) & 0xFF; break; // SLA
          case 5: c = v & 1; v = ((v >> 1) | (v & 0x80)) & 0xFF; break; // SRA
          case 6: c = 0; v = ((v & 0x0F) << 4) | (v >> 4); break; // SWAP
          case 7: c = v & 1; v = v >> 1; break; // SRL
        }
        setR(reg, v);
        setZNHC(v === 0, false, false, c !== 0);
        return reg === 6 ? 16 : 8;
      } else if (grp === 1) {
        // BIT
        const zero = (v & (1 << bit)) === 0;
        F = (zero ? 0x80 : 0) | 0x20 | (F & 0x10);
        return reg === 6 ? 12 : 8;
      } else if (grp === 2) {
        // RES
        setR(reg, v & ~(1 << bit));
        return reg === 6 ? 16 : 8;
      } else {
        // SET
        setR(reg, v | (1 << bit));
        return reg === 6 ? 16 : 8;
      }
    }

    function stepCPU() {
      // Interrupt check
      const pending = IE & io[0x0F] & 0x1F;
      if (pending) {
        halted = false;
        if (IME) {
          IME = false;
          for (let i = 0; i < 5; i++) {
            if (pending & (1 << i)) {
              io[0x0F] &= ~(1 << i);
              push(PC);
              PC = 0x40 + i * 8;
              return 20;
            }
          }
        }
      }
      if (halted) return 4;

      const op = fetch8();

      // LD r, r' (0x40..0x7F)
      if (op >= 0x40 && op <= 0x7F) {
        if (op === 0x76) { halted = true; return 4; }
        setR((op >> 3) & 7, getR(op & 7));
        return ((op & 7) === 6 || ((op >> 3) & 7) === 6) ? 8 : 4;
      }
      // ALU A, r (0x80..0xBF)
      if (op >= 0x80 && op <= 0xBF) {
        const v = getR(op & 7);
        const kind = (op >> 3) & 7;
        if (kind === 0) aluAdd(v, false);
        else if (kind === 1) aluAdd(v, (F & 0x10) !== 0);
        else if (kind === 2) aluSub(v, false, true);
        else if (kind === 3) aluSub(v, (F & 0x10) !== 0, true);
        else if (kind === 4) { A &= v; setZNHC(A === 0, false, true, false); }
        else if (kind === 5) { A ^= v; setZNHC(A === 0, false, false, false); }
        else if (kind === 6) { A |= v; setZNHC(A === 0, false, false, false); }
        else aluSub(v, false, false);
        return (op & 7) === 6 ? 8 : 4;
      }

      switch (op) {
        case 0x00: return 4;
        case 0x01: C = fetch8(); B = fetch8(); return 12;
        case 0x02: wb((B << 8) | C, A); return 8;
        case 0x03: { const v = (((B << 8) | C) + 1) & 0xFFFF; B = v >> 8; C = v & 0xFF; return 8; }
        case 0x04: case 0x0C: case 0x14: case 0x1C: case 0x24: case 0x2C: case 0x34: case 0x3C: {
          const r = (op >> 3) & 7;
          const prev = getR(r);
          const next = (prev + 1) & 0xFF;
          setR(r, next);
          F = (next === 0 ? 0x80 : 0) | ((prev & 0xF) === 0xF ? 0x20 : 0) | (F & 0x10);
          return r === 6 ? 12 : 4;
        }
        case 0x05: case 0x0D: case 0x15: case 0x1D: case 0x25: case 0x2D: case 0x35: case 0x3D: {
          const r = (op >> 3) & 7;
          const prev = getR(r);
          const next = (prev - 1) & 0xFF;
          setR(r, next);
          F = (next === 0 ? 0x80 : 0) | 0x40 | ((prev & 0xF) === 0 ? 0x20 : 0) | (F & 0x10);
          return r === 6 ? 12 : 4;
        }
        case 0x06: case 0x0E: case 0x16: case 0x1E: case 0x26: case 0x2E: case 0x36: case 0x3E: {
          const r = (op >> 3) & 7;
          setR(r, fetch8());
          return r === 6 ? 12 : 8;
        }
        case 0x07: { const c = A >> 7; A = ((A << 1) | c) & 0xFF; setZNHC(false, false, false, c !== 0); return 4; }
        case 0x08: ww(fetch16(), SP); return 20;
        case 0x09: case 0x19: case 0x29: case 0x39: {
          const hl = (H << 8) | L;
          const pair = op === 0x09 ? ((B << 8) | C) : op === 0x19 ? ((D << 8) | E) : op === 0x29 ? hl : SP;
          const res = hl + pair;
          F = (F & 0x80) | (((hl & 0xFFF) + (pair & 0xFFF)) > 0xFFF ? 0x20 : 0) | (res > 0xFFFF ? 0x10 : 0);
          H = (res >> 8) & 0xFF; L = res & 0xFF;
          return 8;
        }
        case 0x0A: A = rb((B << 8) | C); return 8;
        case 0x0B: { const v = (((B << 8) | C) - 1) & 0xFFFF; B = v >> 8; C = v & 0xFF; return 8; }
        case 0x0F: { const c = A & 1; A = ((A >> 1) | (c << 7)) & 0xFF; setZNHC(false, false, false, c !== 0); return 4; }
        case 0x10: fetch8(); return 4;
        case 0x11: E = fetch8(); D = fetch8(); return 12;
        case 0x12: wb((D << 8) | E, A); return 8;
        case 0x13: { const v = (((D << 8) | E) + 1) & 0xFFFF; D = v >> 8; E = v & 0xFF; return 8; }
        case 0x17: { const c = A >> 7; A = ((A << 1) | ((F & 0x10) ? 1 : 0)) & 0xFF; setZNHC(false, false, false, c !== 0); return 4; }
        case 0x18: { const off = (fetch8() << 24) >> 24; PC = (PC + off) & 0xFFFF; return 12; }
        case 0x1A: A = rb((D << 8) | E); return 8;
        case 0x1B: { const v = (((D << 8) | E) - 1) & 0xFFFF; D = v >> 8; E = v & 0xFF; return 8; }
        case 0x1F: { const c = A & 1; A = ((A >> 1) | ((F & 0x10) ? 0x80 : 0)) & 0xFF; setZNHC(false, false, false, c !== 0); return 4; }
        case 0x20: case 0x28: case 0x30: case 0x38: {
          const off = (fetch8() << 24) >> 24;
          const cond = op === 0x20 ? !(F & 0x80) : op === 0x28 ? !!(F & 0x80) : op === 0x30 ? !(F & 0x10) : !!(F & 0x10);
          if (cond) { PC = (PC + off) & 0xFFFF; return 12; }
          return 8;
        }
        case 0x21: L = fetch8(); H = fetch8(); return 12;
        case 0x22: { const hl = (H << 8) | L; wb(hl, A); const n = (hl + 1) & 0xFFFF; H = n >> 8; L = n & 0xFF; return 8; }
        case 0x23: { const v = (((H << 8) | L) + 1) & 0xFFFF; H = v >> 8; L = v & 0xFF; return 8; }
        case 0x27: { // DAA
          let corr = 0; let carry = (F & 0x10) !== 0;
          if (!(F & 0x40)) {
            if ((F & 0x20) || (A & 0xF) > 9) corr |= 0x06;
            if (carry || A > 0x99) { corr |= 0x60; carry = true; }
            A = (A + corr) & 0xFF;
          } else {
            if (F & 0x20) corr |= 0x06;
            if (carry) corr |= 0x60;
            A = (A - corr) & 0xFF;
          }
          F = (A === 0 ? 0x80 : 0) | (F & 0x40) | (carry ? 0x10 : 0);
          return 4;
        }
        case 0x2A: { const hl = (H << 8) | L; A = rb(hl); const n = (hl + 1) & 0xFFFF; H = n >> 8; L = n & 0xFF; return 8; }
        case 0x2B: { const v = (((H << 8) | L) - 1) & 0xFFFF; H = v >> 8; L = v & 0xFF; return 8; }
        case 0x2F: A = (~A) & 0xFF; F = (F & 0x90) | 0x60; return 4;
        case 0x31: SP = fetch16(); return 12;
        case 0x32: { const hl = (H << 8) | L; wb(hl, A); const n = (hl - 1) & 0xFFFF; H = n >> 8; L = n & 0xFF; return 8; }
        case 0x33: SP = (SP + 1) & 0xFFFF; return 8;
        case 0x37: F = (F & 0x80) | 0x10; return 4;
        case 0x3A: { const hl = (H << 8) | L; A = rb(hl); const n = (hl - 1) & 0xFFFF; H = n >> 8; L = n & 0xFF; return 8; }
        case 0x3B: SP = (SP - 1) & 0xFFFF; return 8;
        case 0x3F: F = (F & 0x80) | ((F & 0x10) ? 0 : 0x10); return 4;
        case 0xC0: case 0xC8: case 0xD0: case 0xD8: {
          const cond = op === 0xC0 ? !(F & 0x80) : op === 0xC8 ? !!(F & 0x80) : op === 0xD0 ? !(F & 0x10) : !!(F & 0x10);
          if (cond) { PC = pop(); return 20; }
          return 8;
        }
        case 0xC1: { const v = pop(); B = v >> 8; C = v & 0xFF; return 12; }
        case 0xD1: { const v = pop(); D = v >> 8; E = v & 0xFF; return 12; }
        case 0xE1: { const v = pop(); H = v >> 8; L = v & 0xFF; return 12; }
        case 0xF1: { const v = pop(); A = v >> 8; F = v & 0xF0; return 12; }
        case 0xC2: case 0xCA: case 0xD2: case 0xDA: {
          const addr = fetch16();
          const cond = op === 0xC2 ? !(F & 0x80) : op === 0xCA ? !!(F & 0x80) : op === 0xD2 ? !(F & 0x10) : !!(F & 0x10);
          if (cond) { PC = addr; return 16; }
          return 12;
        }
        case 0xC3: PC = fetch16(); return 16;
        case 0xC4: case 0xCC: case 0xD4: case 0xDC: {
          const addr = fetch16();
          const cond = op === 0xC4 ? !(F & 0x80) : op === 0xCC ? !!(F & 0x80) : op === 0xD4 ? !(F & 0x10) : !!(F & 0x10);
          if (cond) { push(PC); PC = addr; return 24; }
          return 12;
        }
        case 0xC5: push((B << 8) | C); return 16;
        case 0xD5: push((D << 8) | E); return 16;
        case 0xE5: push((H << 8) | L); return 16;
        case 0xF5: push((A << 8) | (F & 0xF0)); return 16;
        case 0xC6: aluAdd(fetch8(), false); return 8;
        case 0xCE: aluAdd(fetch8(), (F & 0x10) !== 0); return 8;
        case 0xD6: aluSub(fetch8(), false, true); return 8;
        case 0xDE: aluSub(fetch8(), (F & 0x10) !== 0, true); return 8;
        case 0xE6: A &= fetch8(); setZNHC(A === 0, false, true, false); return 8;
        case 0xEE: A ^= fetch8(); setZNHC(A === 0, false, false, false); return 8;
        case 0xF6: A |= fetch8(); setZNHC(A === 0, false, false, false); return 8;
        case 0xFE: aluSub(fetch8(), false, false); return 8;
        case 0xC7: case 0xCF: case 0xD7: case 0xDF: case 0xE7: case 0xEF: case 0xF7: case 0xFF:
          push(PC); PC = op & 0x38; return 16;
        case 0xC9: PC = pop(); return 16;
        case 0xD9: PC = pop(); IME = true; return 16;
        case 0xCB: return execCB();
        case 0xCD: { const addr = fetch16(); push(PC); PC = addr; return 24; }
        case 0xE0: wb(0xFF00 | fetch8(), A); return 12;
        case 0xF0: A = rb(0xFF00 | fetch8()); return 12;
        case 0xE2: wb(0xFF00 | C, A); return 8;
        case 0xF2: A = rb(0xFF00 | C); return 8;
        case 0xE8: {
          const off = (fetch8() << 24) >> 24;
          const res = (SP + off) & 0xFFFF;
          setZNHC(false, false, ((SP & 0xF) + (off & 0xF)) > 0xF, ((SP & 0xFF) + (off & 0xFF)) > 0xFF);
          SP = res; return 16;
        }
        case 0xF8: {
          const off = (fetch8() << 24) >> 24;
          const res = (SP + off) & 0xFFFF;
          setZNHC(false, false, ((SP & 0xF) + (off & 0xF)) > 0xF, ((SP & 0xFF) + (off & 0xFF)) > 0xFF);
          H = res >> 8; L = res & 0xFF; return 12;
        }
        case 0xE9: PC = (H << 8) | L; return 4;
        case 0xF9: SP = (H << 8) | L; return 8;
        case 0xEA: wb(fetch16(), A); return 16;
        case 0xFA: A = rb(fetch16()); return 16;
        case 0xF3: IME = false; return 4;
        case 0xFB: IME = true; return 4;
        default: return 4;
      }
    }

    function renderScanline(line) {
      const lcdc = io[0x40];
      const rowOffset = line * WIDTH;
      if ((lcdc & 0x80) === 0) {
        fb.fill(0, rowOffset, rowOffset + WIDTH);
        return;
      }

      const bgp = io[0x47];
      const scy = io[0x42];
      const scx = io[0x43];
      const bgMapBase = (lcdc & 0x08) ? 0x1C00 : 0x1800;
      const unsignedTiles = (lcdc & 0x10) !== 0;
      const bgLineRaw = new Uint8Array(WIDTH);

      if (lcdc & 0x01) {
        const y = (line + scy) & 0xFF;
        const tileRow = (y >> 3) << 5;
        const fineY = y & 7;
        for (let x = 0; x < WIDTH; x++) {
          const px = (x + scx) & 0xFF;
          const tileIdx = vram[bgMapBase + tileRow + (px >> 3)];
          const tileAddr = unsignedTiles
            ? (tileIdx << 4)
            : (0x1000 + (((tileIdx << 24) >> 24) << 4));
          const lo = vram[tileAddr + fineY * 2];
          const hi = vram[tileAddr + fineY * 2 + 1];
          const bit = 7 - (px & 7);
          const colorIdx = ((lo >> bit) & 1) | (((hi >> bit) & 1) << 1);
          bgLineRaw[x] = colorIdx;
          fb[rowOffset + x] = (bgp >> (colorIdx * 2)) & 3;
        }
      } else {
        fb.fill(0, rowOffset, rowOffset + WIDTH);
      }

      // Window layer
      if ((lcdc & 0x20) && line >= io[0x4A]) {
        const wx = io[0x4B] - 7;
        const wy = line - io[0x4A];
        const winMapBase = (lcdc & 0x40) ? 0x1C00 : 0x1800;
        const tileRow = (wy >> 3) << 5;
        const fineY = wy & 7;
        for (let x = Math.max(0, wx); x < WIDTH; x++) {
          const lx = x - wx;
          const tileIdx = vram[winMapBase + tileRow + (lx >> 3)];
          const tileAddr = unsignedTiles
            ? (tileIdx << 4)
            : (0x1000 + (((tileIdx << 24) >> 24) << 4));
          const lo = vram[tileAddr + fineY * 2];
          const hi = vram[tileAddr + fineY * 2 + 1];
          const bit = 7 - (lx & 7);
          const colorIdx = ((lo >> bit) & 1) | (((hi >> bit) & 1) << 1);
          bgLineRaw[x] = colorIdx;
          fb[rowOffset + x] = (bgp >> (colorIdx * 2)) & 3;
        }
      }

      // Sprites (OAM)
      if (lcdc & 0x02) {
        const spriteH = (lcdc & 0x04) ? 16 : 8;
        let drawn = 0;
        for (let i = 0; i < 40 && drawn < 10; i++) {
          const sy = oam[i * 4] - 16;
          const sx = oam[i * 4 + 1] - 8;
          let tile = oam[i * 4 + 2];
          const attr = oam[i * 4 + 3];
          if (line < sy || line >= sy + spriteH) continue;
          drawn++;
          if (spriteH === 16) tile &= 0xFE;
          let row = line - sy;
          if (attr & 0x40) row = spriteH - 1 - row;
          const tileAddr = (tile << 4) + row * 2;
          const lo = vram[tileAddr];
          const hi = vram[tileAddr + 1];
          const pal = (attr & 0x10) ? io[0x49] : io[0x48];
          const behind = (attr & 0x80) !== 0;

          for (let px = 0; px < 8; px++) {
            const x = sx + px;
            if (x < 0 || x >= WIDTH) continue;
            const bit = (attr & 0x20) ? px : (7 - px);
            const cIdx = ((lo >> bit) & 1) | (((hi >> bit) & 1) << 1);
            if (cIdx === 0) continue;
            if (behind && bgLineRaw[x] !== 0) continue;
            fb[rowOffset + x] = (pal >> (cIdx * 2)) & 3;
          }
        }
      }
    }

    function stepTimers(cycles) {
      divCounter += cycles;
      while (divCounter >= 256) {
        divCounter -= 256;
        io[0x04] = (io[0x04] + 1) & 0xFF;
      }
      const tac = io[0x07];
      if (tac & 0x04) {
        const thresh = [1024, 16, 64, 256][tac & 3];
        timaCounter += cycles;
        while (timaCounter >= thresh) {
          timaCounter -= thresh;
          io[0x05] = (io[0x05] + 1) & 0xFF;
          if (io[0x05] === 0) {
            io[0x05] = io[0x06];
            io[0x0F] |= 0x04;
          }
        }
      }
    }

    function stepFrame() {
      let cyclesThisFrame = 0;
      const target = 70224;
      while (cyclesThisFrame < target) {
        const c = stepCPU();
        cyclesThisFrame += c;
        stepTimers(c);
        scanlineCycles += c;
        if (scanlineCycles >= 456) {
          scanlineCycles -= 456;
          if (ly < 144) renderScanline(ly);
          ly++;
          if (ly === 144) {
            io[0x0F] |= 0x01; // VBlank interrupt
          } else if (ly > 153) {
            ly = 0;
          }
          io[0x44] = ly;
          if (ly === io[0x45]) {
            io[0x41] |= 0x04;
            if (io[0x41] & 0x40) io[0x0F] |= 0x02;
          } else {
            io[0x41] &= ~0x04;
          }
        }
      }
    }

    function renderToCanvas(ctx, pIdx) {
      if (typeof pIdx === 'number') paletteIdx = pIdx % PALETTES.length;
      const pal = (PALETTES[paletteIdx] || PALETTES[0]).colors;
      if (!imageData || imageData.width !== WIDTH || imageData.height !== HEIGHT) {
        imageData = ctx.createImageData(WIDTH, HEIGHT);
      }
      const d = imageData.data;
      for (let i = 0; i < WIDTH * HEIGHT; i++) {
        const c = pal[fb[i] & 3];
        const p = i * 4;
        d[p] = c[0];
        d[p + 1] = c[1];
        d[p + 2] = c[2];
        d[p + 3] = 255;
      }
      ctx.putImageData(imageData, 0, 0);
    }

    function setButton(name, pressed) {
      if (name in joy) {
        const prev = joy[name];
        joy[name] = pressed ? 1 : 0;
        if (!prev && pressed) io[0x0F] |= 0x10; // Joypad interrupt
      }
    }

    function saveState() {
      return {
        vram: Array.from(vram), eram: Array.from(eram), wram: Array.from(wram),
        oam: Array.from(oam), io: Array.from(io), hram: Array.from(hram),
        A, F, B, C, D, E, H, L, SP, PC, IE, IME, halted,
        romBank, ramBank, ramEnabled, divCounter, timaCounter, scanlineCycles, ly
      };
    }

    function loadState(st) {
      if (!st || !st.wram) return false;
      vram.set(st.vram); eram.set(st.eram); wram.set(st.wram);
      oam.set(st.oam); io.set(st.io); hram.set(st.hram);
      A = st.A; F = st.F; B = st.B; C = st.C; D = st.D; E = st.E; H = st.H; L = st.L;
      SP = st.SP; PC = st.PC; IE = st.IE; IME = st.IME; halted = st.halted;
      romBank = st.romBank; ramBank = st.ramBank; ramEnabled = st.ramEnabled;
      divCounter = st.divCounter; timaCounter = st.timaCounter;
      scanlineCycles = st.scanlineCycles; ly = st.ly;
      stepFrame();
      return true;
    }

    return {
      system: 'gb',
      width: WIDTH,
      height: HEIGHT,
      palettes: PALETTES,
      loadROM,
      stepFrame,
      renderToCanvas,
      getFramebuffer: () => fb,
      setButton,
      saveState,
      loadState,
      reset: resetMachine,
      destroy() {}
    };
  }

  return { WIDTH, HEIGHT, PALETTES, createCore };
});
