(function (root, factory) {
  const mod = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = mod;
  root.PA = root.PA || {};
  root.PA.EmuSMS = mod;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (root) {
  const WIDTH = 256;
  const HEIGHT = 192;

  function createCore() {
    let rom = new Uint8Array(0x8000);
    const ram = new Uint8Array(0x2000);
    const vram = new Uint8Array(0x4000);
    const cram = new Uint8Array(0x40);
    const vdpRegs = new Uint8Array(16);
    const fb32 = new Uint32Array(WIDTH * HEIGHT);
    const bankPages = [0, 1, 2];

    let A = 0, F = 0, B = 0, C = 0, D = 0, E = 0, H = 0, L = 0;
    let IX = 0, IY = 0, SP = 0xDFF0, PC = 0x0000;
    let IFF1 = false, halted = false;
    let vdpAddr = 0, vdpCode = 0, vdpLatch = false, vdpReadBuf = 0, vdpStatus = 0;
    let isGG = false;
    let imageData = null;

    const joy = { up: 0, down: 0, left: 0, right: 0, a: 0, b: 0, start: 0 };

    function resetMachine() {
      ram.fill(0);
      vram.fill(0);
      cram.fill(0);
      vdpRegs.fill(0);
      fb32.fill(0xFF101318);
      bankPages[0] = 0; bankPages[1] = 1; bankPages[2] = 2;
      A = F = B = C = D = E = H = L = 0;
      IX = IY = 0; SP = 0xDFF0; PC = 0x0000;
      IFF1 = false; halted = false;
      vdpAddr = 0; vdpCode = 0; vdpLatch = false; vdpReadBuf = 0; vdpStatus = 0;
      vdpRegs[2] = 0x0E; // Name table at 0x3800
      vdpRegs[5] = 0x7E; // Sprite table at 0x3F00
    }

    function loadROM(bytes, meta = {}) {
      const src = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
      const size = Math.max(0x8000, src.length);
      rom = new Uint8Array(size);
      rom.set(src);
      isGG = Boolean(meta && meta.filename && meta.filename.toLowerCase().endsWith('.gg'));
      resetMachine();
    }

    function rb(addr) {
      addr &= 0xFFFF;
      if (addr < 0x0400) return rom[addr] || 0;
      if (addr < 0xC000) {
        const slot = addr >> 14;
        const page = bankPages[slot] || 0;
        const off = ((page * 0x4000) + (addr & 0x3FFF)) % rom.length;
        return rom[off] || 0;
      }
      return ram[addr & 0x1FFF];
    }

    function wb(addr, v) {
      addr &= 0xFFFF;
      v &= 0xFF;
      if (addr >= 0xC000) {
        ram[addr & 0x1FFF] = v;
        if (addr === 0xFFFD) bankPages[0] = v;
        else if (addr === 0xFFFE) bankPages[1] = v;
        else if (addr === 0xFFFF) bankPages[2] = v;
      }
    }

    function portIn(port) {
      port &= 0xFF;
      if (port === 0xBE) {
        const res = vdpReadBuf;
        vdpReadBuf = vram[vdpAddr & 0x3FFF];
        vdpAddr = (vdpAddr + 1) & 0x3FFF;
        vdpLatch = false;
        return res;
      }
      if (port === 0xBF) {
        const s = vdpStatus;
        vdpStatus &= ~0x80;
        vdpLatch = false;
        return s;
      }
      if (port === 0xDC || port === 0xC0) {
        let p = 0xFF;
        if (joy.up) p &= ~0x01;
        if (joy.down) p &= ~0x02;
        if (joy.left) p &= ~0x04;
        if (joy.right) p &= ~0x08;
        if (joy.a) p &= ~0x10;
        if (joy.b) p &= ~0x20;
        return p;
      }
      if (port === 0xDD || port === 0xC1) return 0xFF;
      if (port === 0x00 && isGG) return joy.start ? 0x7F : 0xFF;
      return 0xFF;
    }

    function portOut(port, val) {
      port &= 0xFF;
      val &= 0xFF;
      if (port === 0x7E || port === 0x7F) {
        // SN76489 PSG simplified tone trigger
        if ((val & 0x90) === 0x80 && root.PA && root.PA.SFX) {
          const ch = (val >> 5) & 3;
          const hz = 220 + ((val & 0x0F) * 55) + ch * 80;
          root.PA.SFX.tone(hz, 0.05, 'square', 0.05);
        }
        return;
      }
      if (port === 0xBE) {
        vdpLatch = false;
        if (vdpCode === 3) {
          cram[vdpAddr & (isGG ? 0x3F : 0x1F)] = val;
        } else {
          vram[vdpAddr & 0x3FFF] = val;
        }
        vdpAddr = (vdpAddr + 1) & 0x3FFF;
        return;
      }
      if (port === 0xBF) {
        if (!vdpLatch) {
          vdpAddr = (vdpAddr & 0x3F00) | val;
          vdpLatch = true;
        } else {
          vdpAddr = (vdpAddr & 0x00FF) | ((val & 0x3F) << 8);
          vdpCode = (val >> 6) & 3;
          vdpLatch = false;
          if (vdpCode === 2) {
            vdpRegs[val & 0x0F] = vdpAddr & 0xFF;
          } else if (vdpCode === 0) {
            vdpReadBuf = vram[vdpAddr & 0x3FFF];
            vdpAddr = (vdpAddr + 1) & 0x3FFF;
          }
        }
      }
    }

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
    function setSZC(v, c, n = false) {
      F = (v & 0x80) | ((v & 0xFF) === 0 ? 0x40 : 0) | (n ? 0x02 : 0) | (c ? 0x01 : 0);
    }

    function stepCPU() {
      if (halted) return 4;
      const op = fetch8();
      if (op >= 0x40 && op <= 0x7F) {
        if (op === 0x76) { halted = true; return 4; }
        setR((op >> 3) & 7, getR(op & 7));
        return 4;
      }
      if (op >= 0x80 && op <= 0xBF) {
        const v = getR(op & 7);
        const k = (op >> 3) & 7;
        if (k === 0) { const r = A + v; A = r & 0xFF; setSZC(A, r > 0xFF); }
        else if (k === 1) { const r = A + v + (F & 1); A = r & 0xFF; setSZC(A, r > 0xFF); }
        else if (k === 2) { const r = A - v; A = r & 0xFF; setSZC(A, r < 0, true); }
        else if (k === 3) { const r = A - v - (F & 1); A = r & 0xFF; setSZC(A, r < 0, true); }
        else if (k === 4) { A &= v; setSZC(A, false); }
        else if (k === 5) { A ^= v; setSZC(A, false); }
        else if (k === 6) { A |= v; setSZC(A, false); }
        else { const r = A - v; setSZC(r & 0xFF, r < 0, true); }
        return 4;
      }

      switch (op) {
        case 0x00: return 4;
        case 0x01: C = fetch8(); B = fetch8(); return 10;
        case 0x02: wb((B << 8) | C, A); return 7;
        case 0x03: { const v = (((B << 8) | C) + 1) & 0xFFFF; B = v >> 8; C = v & 0xFF; return 6; }
        case 0x04: case 0x0C: case 0x14: case 0x1C: case 0x24: case 0x2C: case 0x34: case 0x3C: {
          const r = (op >> 3) & 7;
          const v = (getR(r) + 1) & 0xFF;
          setR(r, v); setSZC(v, (F & 1) !== 0); return 4;
        }
        case 0x05: case 0x0D: case 0x15: case 0x1D: case 0x25: case 0x2D: case 0x35: case 0x3D: {
          const r = (op >> 3) & 7;
          const v = (getR(r) - 1) & 0xFF;
          setR(r, v); setSZC(v, (F & 1) !== 0, true); return 4;
        }
        case 0x06: case 0x0E: case 0x16: case 0x1E: case 0x26: case 0x2E: case 0x36: case 0x3E:
          setR((op >> 3) & 7, fetch8()); return 7;
        case 0x0A: A = rb((B << 8) | C); return 7;
        case 0x0B: { const v = (((B << 8) | C) - 1) & 0xFFFF; B = v >> 8; C = v & 0xFF; return 6; }
        case 0x10: { // DJNZ
          const off = (fetch8() << 24) >> 24;
          B = (B - 1) & 0xFF;
          if (B !== 0) { PC = (PC + off) & 0xFFFF; return 13; }
          return 8;
        }
        case 0x11: E = fetch8(); D = fetch8(); return 10;
        case 0x12: wb((D << 8) | E, A); return 7;
        case 0x13: { const v = (((D << 8) | E) + 1) & 0xFFFF; D = v >> 8; E = v & 0xFF; return 6; }
        case 0x18: { const off = (fetch8() << 24) >> 24; PC = (PC + off) & 0xFFFF; return 12; }
        case 0x1A: A = rb((D << 8) | E); return 7;
        case 0x1B: { const v = (((D << 8) | E) - 1) & 0xFFFF; D = v >> 8; E = v & 0xFF; return 6; }
        case 0x20: case 0x28: case 0x30: case 0x38: {
          const off = (fetch8() << 24) >> 24;
          const cond = op === 0x20 ? !(F & 0x40) : op === 0x28 ? !!(F & 0x40) : op === 0x30 ? !(F & 1) : !!(F & 1);
          if (cond) { PC = (PC + off) & 0xFFFF; return 12; }
          return 7;
        }
        case 0x21: L = fetch8(); H = fetch8(); return 10;
        case 0x22: { const a = fetch16(); wb(a, L); wb(a + 1, H); return 16; }
        case 0x23: { const v = (((H << 8) | L) + 1) & 0xFFFF; H = v >> 8; L = v & 0xFF; return 6; }
        case 0x2A: { const a = fetch16(); L = rb(a); H = rb(a + 1); return 16; }
        case 0x2B: { const v = (((H << 8) | L) - 1) & 0xFFFF; H = v >> 8; L = v & 0xFF; return 6; }
        case 0x31: SP = fetch16(); return 10;
        case 0x32: wb(fetch16(), A); return 13;
        case 0x3A: A = rb(fetch16()); return 13;
        case 0xC1: { const v = pop(); B = v >> 8; C = v & 0xFF; return 10; }
        case 0xD1: { const v = pop(); D = v >> 8; E = v & 0xFF; return 10; }
        case 0xE1: { const v = pop(); H = v >> 8; L = v & 0xFF; return 10; }
        case 0xF1: { const v = pop(); A = v >> 8; F = v & 0xFF; return 10; }
        case 0xC2: case 0xCA: case 0xD2: case 0xDA: {
          const a = fetch16();
          const cond = op === 0xC2 ? !(F & 0x40) : op === 0xCA ? !!(F & 0x40) : op === 0xD2 ? !(F & 1) : !!(F & 1);
          if (cond) PC = a;
          return 10;
        }
        case 0xC3: PC = fetch16(); return 10;
        case 0xC5: push((B << 8) | C); return 11;
        case 0xD5: push((D << 8) | E); return 11;
        case 0xE5: push((H << 8) | L); return 11;
        case 0xF5: push((A << 8) | F); return 11;
        case 0xC6: { const r = A + fetch8(); A = r & 0xFF; setSZC(A, r > 0xFF); return 7; }
        case 0xD6: { const r = A - fetch8(); A = r & 0xFF; setSZC(A, r < 0, true); return 7; }
        case 0xE6: A &= fetch8(); setSZC(A, false); return 7;
        case 0xEE: A ^= fetch8(); setSZC(A, false); return 7;
        case 0xF6: A |= fetch8(); setSZC(A, false); return 7;
        case 0xFE: { const r = A - fetch8(); setSZC(r & 0xFF, r < 0, true); return 7; }
        case 0xC9: PC = pop(); return 10;
        case 0xCD: { const a = fetch16(); push(PC); PC = a; return 17; }
        case 0xD3: portOut(fetch8(), A); return 11;
        case 0xDB: A = portIn(fetch8()); return 11;
        case 0xEB: { const td = D, te = E; D = H; E = L; H = td; L = te; return 4; }
        case 0xF3: IFF1 = false; return 4;
        case 0xFB: IFF1 = true; return 4;
        case 0xCB: {
          const cb = fetch8();
          const r = cb & 7;
          let v = getR(r);
          const bit = (cb >> 3) & 7;
          const grp = cb >> 6;
          if (grp === 0) {
            if (bit === 4) { const c = v >> 7; v = (v << 1) & 0xFF; setR(r, v); setSZC(v, c !== 0); }
            else if (bit === 7) { const c = v & 1; v >>= 1; setR(r, v); setSZC(v, c !== 0); }
          } else if (grp === 1) {
            F = ((v & (1 << bit)) === 0 ? 0x40 : 0) | (F & 1);
          } else if (grp === 2) setR(r, v & ~(1 << bit));
          else setR(r, v | (1 << bit));
          return 8;
        }
        case 0xED: {
          const ed = fetch8();
          if (ed === 0xB0) { // LDIR
            let hl = (H << 8) | L, de = (D << 8) | E, bc = (B << 8) | C;
            wb(de, rb(hl));
            hl = (hl + 1) & 0xFFFF; de = (de + 1) & 0xFFFF; bc = (bc - 1) & 0xFFFF;
            H = hl >> 8; L = hl & 0xFF; D = de >> 8; E = de & 0xFF; B = bc >> 8; C = bc & 0xFF;
            if (bc !== 0) PC = (PC - 2) & 0xFFFF;
            return 21;
          }
          if (ed === 0xB3) { // OTIR
            let hl = (H << 8) | L;
            portOut(C, rb(hl));
            hl = (hl + 1) & 0xFFFF;
            H = hl >> 8; L = hl & 0xFF;
            B = (B - 1) & 0xFF;
            if (B !== 0) PC = (PC - 2) & 0xFFFF;
            return 21;
          }
          if (ed === 0x4D) { PC = pop(); return 14; } // RETI
          return 8;
        }
        case 0xDD: case 0xFD: {
          const sub = fetch8();
          if (sub === 0x21) { const v = fetch16(); if (op === 0xDD) IX = v; else IY = v; return 14; }
          return 8;
        }
        default: return 4;
      }
    }

    function cramColor(idx) {
      if (isGG) {
        const lo = cram[(idx * 2) & 0x3F];
        const hi = cram[(idx * 2 + 1) & 0x3F];
        const r = (lo & 0x0F) * 17;
        const g = ((lo >> 4) & 0x0F) * 17;
        const b = (hi & 0x0F) * 17;
        return 0xFF000000 | (b << 16) | (g << 8) | r;
      }
      const c = cram[idx & 0x1F];
      const r = (c & 3) * 85;
      const g = ((c >> 2) & 3) * 85;
      const b = ((c >> 4) & 3) * 85;
      return 0xFF000000 | (b << 16) | (g << 8) | r;
    }

    function renderFrame() {
      const bgColor = cramColor(16 + (vdpRegs[7] & 0x0F));
      fb32.fill(bgColor);
      if ((vdpRegs[1] & 0x40) === 0) return;

      const nameBase = (vdpRegs[2] & 0x0E) << 10;
      const hScroll = vdpRegs[8];
      const vScroll = vdpRegs[9];

      // Background tiles (Mode 4: 4bpp planar)
      for (let y = 0; y < HEIGHT; y++) {
        const sy = (y + vScroll) % 224;
        const tileRow = (sy >> 3) * 64;
        const fineY = sy & 7;
        for (let x = 0; x < WIDTH; x++) {
          const sx = (x - hScroll) & 0xFF;
          const entryAddr = (nameBase + tileRow + ((sx >> 3) << 1)) & 0x3FFF;
          const lo = vram[entryAddr];
          const hi = vram[(entryAddr + 1) & 0x3FFF];
          const tileIdx = lo | ((hi & 1) << 8);
          const hFlip = (hi & 0x02) !== 0;
          const vFlip = (hi & 0x04) !== 0;
          const palBase = (hi & 0x08) ? 16 : 0;
          const row = vFlip ? (7 - fineY) : fineY;
          const pBase = (tileIdx * 32 + row * 4) & 0x3FFF;
          const bit = hFlip ? (sx & 7) : (7 - (sx & 7));
          const cIdx = ((vram[pBase] >> bit) & 1)
            | (((vram[pBase + 1] >> bit) & 1) << 1)
            | (((vram[pBase + 2] >> bit) & 1) << 2)
            | (((vram[pBase + 3] >> bit) & 1) << 3);
          fb32[y * WIDTH + x] = cramColor(palBase + cIdx);
        }
      }

      // Sprites (SAT)
      const satBase = (vdpRegs[5] & 0x7E) << 7;
      const spriteTileBase = (vdpRegs[6] & 0x04) ? 256 : 0;
      for (let i = 0; i < 64; i++) {
        const syRaw = vram[(satBase + i) & 0x3FFF];
        if (syRaw === 0xD0) break;
        const sy = (syRaw + 1) & 0xFF;
        const sx = vram[(satBase + 128 + i * 2) & 0x3FFF];
        const tileIdx = spriteTileBase + vram[(satBase + 128 + i * 2 + 1) & 0x3FFF];
        for (let row = 0; row < 8; row++) {
          const py = sy + row;
          if (py < 0 || py >= HEIGHT) continue;
          const pBase = (tileIdx * 32 + row * 4) & 0x3FFF;
          for (let col = 0; col < 8; col++) {
            const px = sx + col;
            if (px < 0 || px >= WIDTH) continue;
            const bit = 7 - col;
            const cIdx = ((vram[pBase] >> bit) & 1)
              | (((vram[pBase + 1] >> bit) & 1) << 1)
              | (((vram[pBase + 2] >> bit) & 1) << 2)
              | (((vram[pBase + 3] >> bit) & 1) << 3);
            if (cIdx !== 0) fb32[py * WIDTH + px] = cramColor(16 + cIdx);
          }
        }
      }
    }

    function stepFrame() {
      let cycles = 0;
      while (cycles < 59736) {
        cycles += stepCPU();
      }
      renderFrame();
      vdpStatus |= 0x80;
      if (IFF1 && (vdpRegs[1] & 0x20)) {
        halted = false;
        IFF1 = false;
        push(PC);
        PC = 0x0038;
      }
    }

    function renderToCanvas(ctx) {
      if (!imageData || imageData.width !== WIDTH || imageData.height !== HEIGHT) {
        imageData = ctx.createImageData(WIDTH, HEIGHT);
      }
      new Uint32Array(imageData.data.buffer).set(fb32);
      ctx.putImageData(imageData, 0, 0);
    }

    function setButton(name, pressed) {
      if (name in joy) joy[name] = pressed ? 1 : 0;
    }

    function saveState() {
      return {
        ram: Array.from(ram), vram: Array.from(vram), cram: Array.from(cram),
        vdpRegs: Array.from(vdpRegs), bankPages: bankPages.slice(),
        A, F, B, C, D, E, H, L, IX, IY, SP, PC, IFF1, halted,
        vdpAddr, vdpCode, vdpLatch, vdpStatus, isGG
      };
    }

    function loadState(st) {
      if (!st || !st.ram) return false;
      ram.set(st.ram); vram.set(st.vram); cram.set(st.cram);
      vdpRegs.set(st.vdpRegs);
      bankPages[0] = st.bankPages[0]; bankPages[1] = st.bankPages[1]; bankPages[2] = st.bankPages[2];
      A = st.A; F = st.F; B = st.B; C = st.C; D = st.D; E = st.E; H = st.H; L = st.L;
      IX = st.IX; IY = st.IY; SP = st.SP; PC = st.PC; IFF1 = st.IFF1; halted = st.halted;
      vdpAddr = st.vdpAddr; vdpCode = st.vdpCode; vdpLatch = st.vdpLatch; vdpStatus = st.vdpStatus;
      isGG = Boolean(st.isGG);
      renderFrame();
      return true;
    }

    return {
      system: 'sms',
      width: WIDTH,
      height: HEIGHT,
      loadROM,
      stepFrame,
      renderToCanvas,
      getFramebuffer: () => fb32,
      setButton,
      saveState,
      loadState,
      reset: resetMachine,
      destroy() {}
    };
  }

  return { WIDTH, HEIGHT, createCore };
});
