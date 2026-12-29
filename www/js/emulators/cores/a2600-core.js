(function (root, factory) {
  const mod = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = mod;
  root.PA = root.PA || {};
  root.PA.EmuA2600 = mod;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (root) {
  const WIDTH = 160;
  const HEIGHT = 192;

  // Authentic 128-color Atari 2600 NTSC hue/luma palette
  const NTSC_PALETTE = (() => {
    const pal = new Uint32Array(128);
    const hues = [
      [1, 1, 1], [1.0, 0.85, 0.3], [1.0, 0.65, 0.2], [1.0, 0.45, 0.25],
      [0.95, 0.25, 0.35], [0.85, 0.25, 0.7], [0.55, 0.3, 0.95], [0.3, 0.4, 1.0],
      [0.2, 0.6, 1.0], [0.15, 0.8, 0.85], [0.2, 0.9, 0.55], [0.35, 0.95, 0.3],
      [0.65, 0.92, 0.22], [0.9, 0.88, 0.22], [1.0, 0.72, 0.24], [1.0, 0.52, 0.25]
    ];
    for (let h = 0; h < 16; h++) {
      for (let l = 0; l < 8; l++) {
        const lum = h === 0 ? (l * 34) : (26 + l * 30);
        const r = Math.min(255, Math.round(hues[h][0] * lum));
        const g = Math.min(255, Math.round(hues[h][1] * lum));
        const b = Math.min(255, Math.round(hues[h][2] * lum));
        pal[(h << 3) | l] = 0xFF000000 | (b << 16) | (g << 8) | r;
      }
    }
    return pal;
  })();

  function createCore() {
    let rom = new Uint8Array(4096);
    const ram = new Uint8Array(128);
    const fb32 = new Uint32Array(WIDTH * HEIGHT);

    let A = 0, X = 0, Y = 0, SP = 0xFF, P = 0x24, PC = 0xF000;
    let wsync = false;
    let tia = {
      colubk: 0, colupf: 0x0E, colup0: 0x38, colup1: 0x88,
      pf0: 0, pf1: 0, pf2: 0, ctrlpf: 0,
      grp0: 0, grp1: 0, p0x: 72, p1x: 112, hmp0: 0, hmp1: 0,
      enam0: 0, m0x: 80, vblank: 0
    };
    let riotTimer = 0, riotInterval = 64, riotTicks = 0;
    let scanlineCycle = 0;
    let imageData = null;

    const joy = { up: 0, down: 0, left: 0, right: 0, a: 0, b: 0, start: 0, select: 0 };

    function rb(addr) {
      addr &= 0x1FFF;
      if (addr & 0x1000) {
        return rom[(addr - 0x1000) % rom.length] || 0;
      }
      if ((addr & 0x0280) === 0x0080) {
        return ram[addr & 0x7F];
      }
      if ((addr & 0x0280) === 0x0280) {
        const reg = addr & 0x07;
        if (reg === 0) { // SWCHA (active low: bits 7=Right,6=Left,5=Down,4=Up)
          let v = 0xFF;
          if (joy.up) v &= ~0x10;
          if (joy.down) v &= ~0x20;
          if (joy.left) v &= ~0x40;
          if (joy.right) v &= ~0x80;
          return v;
        }
        if (reg === 2) { // SWCHB (bit 0=Reset, bit 1=Select)
          let v = 0xFF;
          if (joy.start) v &= ~0x01;
          if (joy.select) v &= ~0x02;
          return v;
        }
        if (reg === 4) return riotTimer & 0xFF; // INTIM
        return 0;
      }
      // TIA read
      const treg = addr & 0x0F;
      if (treg === 0x0C) return (joy.a || joy.b) ? 0x00 : 0x80; // INPT4 (active low fire)
      return 0;
    }

    function wb(addr, val) {
      addr &= 0x1FFF;
      val &= 0xFF;
      if (addr & 0x1000) return;
      if ((addr & 0x0280) === 0x0080) {
        ram[addr & 0x7F] = val;
        return;
      }
      if ((addr & 0x0280) === 0x0280) {
        const reg = addr & 0x1F;
        if (reg === 0x14) { riotTimer = val; riotInterval = 1; riotTicks = 0; }
        else if (reg === 0x15) { riotTimer = val; riotInterval = 8; riotTicks = 0; }
        else if (reg === 0x16) { riotTimer = val; riotInterval = 64; riotTicks = 0; }
        else if (reg === 0x17) { riotTimer = val; riotInterval = 1024; riotTicks = 0; }
        return;
      }
      // TIA write
      switch (addr & 0x3F) {
        case 0x01: tia.vblank = val; break;
        case 0x02: wsync = true; break;
        case 0x06: tia.colup0 = val; break;
        case 0x07: tia.colup1 = val; break;
        case 0x08: tia.colupf = val; break;
        case 0x09: tia.colubk = val; break;
        case 0x0A: tia.ctrlpf = val; break;
        case 0x0D: tia.pf0 = val; break;
        case 0x0E: tia.pf1 = val; break;
        case 0x0F: tia.pf2 = val; break;
        case 0x10: tia.p0x = Math.max(0, Math.min(152, (scanlineCycle * 3) - 68)); break; // RESP0
        case 0x11: tia.p1x = Math.max(0, Math.min(152, (scanlineCycle * 3) - 68)); break; // RESP1
        case 0x12: tia.m0x = Math.max(0, Math.min(156, (scanlineCycle * 3) - 68)); break; // RESM0
        case 0x19:
          if ((val & 0x0F) > 0 && root.PA && root.PA.SFX) {
            root.PA.SFX.tone(180 + (val & 0x0F) * 35, 0.05, 'sawtooth', 0.05);
          }
          break;
        case 0x1B: tia.grp0 = val; break;
        case 0x1C: tia.grp1 = val; break;
        case 0x1D: tia.enam0 = val & 2; break;
        case 0x20: tia.hmp0 = ((val & 0xF0) << 24) >> 28; break;
        case 0x21: tia.hmp1 = ((val & 0xF0) << 24) >> 28; break;
        case 0x2A: // HMOVE
          tia.p0x = (tia.p0x - tia.hmp0 + 160) % 160;
          tia.p1x = (tia.p1x - tia.hmp1 + 160) % 160;
          break;
        case 0x2B: tia.hmp0 = 0; tia.hmp1 = 0; break;
      }
    }

    function resetMachine() {
      ram.fill(0);
      fb32.fill(0xFF000000);
      A = X = Y = 0; SP = 0xFF; P = 0x24;
      PC = rb(0xFFFC) | (rb(0xFFFD) << 8);
      wsync = false;
      tia = {
        colubk: 0, colupf: 0x0E, colup0: 0x38, colup1: 0x88,
        pf0: 0, pf1: 0, pf2: 0, ctrlpf: 0,
        grp0: 0, grp1: 0, p0x: 72, p1x: 112, hmp0: 0, hmp1: 0,
        enam0: 0, m0x: 80, vblank: 0
      };
      riotTimer = 0; riotInterval = 64; riotTicks = 0;
    }

    function loadROM(bytes) {
      const src = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
      rom = src.length >= 2048 ? src.slice() : (() => { const b = new Uint8Array(2048); b.set(src); return b; })();
      resetMachine();
    }

    function fetch8() { const v = rb(PC); PC = (PC + 1) & 0xFFFF; return v; }
    function fetch16() { const lo = fetch8(); return lo | (fetch8() << 8); }
    function push(v) { wb(0x100 | SP, v); SP = (SP - 1) & 0xFF; }
    function pop() { SP = (SP + 1) & 0xFF; return rb(0x100 | SP); }
    function setZN(v) { P = (P & ~0x82) | (v & 0x80) | ((v & 0xFF) === 0 ? 2 : 0); return v & 0xFF; }

    function cmp(reg, v) {
      const r = reg - v;
      P = (P & ~0x83) | (r & 0x80) | ((r & 0xFF) === 0 ? 2 : 0) | (reg >= v ? 1 : 0);
    }

    function adc(v) {
      const c = P & 1;
      const sum = A + v + c;
      const ov = (~(A ^ v) & (A ^ sum) & 0x80) !== 0;
      P = (P & ~0xC3) | (sum & 0x80) | ((sum & 0xFF) === 0 ? 2 : 0) | (sum > 0xFF ? 1 : 0) | (ov ? 0x40 : 0);
      A = sum & 0xFF;
    }

    function stepCPU() {
      const op = fetch8();
      switch (op) {
        case 0xEA: return 2; // NOP
        case 0x78: P |= 0x04; return 2; // SEI
        case 0xD8: P &= ~0x08; return 2; // CLD
        case 0x18: P &= ~0x01; return 2; // CLC
        case 0x38: P |= 0x01; return 2; // SEC
        case 0xA9: A = setZN(fetch8()); return 2;
        case 0xA5: A = setZN(rb(fetch8())); return 3;
        case 0xB5: A = setZN(rb((fetch8() + X) & 0xFF)); return 4;
        case 0xAD: A = setZN(rb(fetch16())); return 4;
        case 0xBD: A = setZN(rb((fetch16() + X) & 0xFFFF)); return 4;
        case 0xB9: A = setZN(rb((fetch16() + Y) & 0xFFFF)); return 4;
        case 0xA2: X = setZN(fetch8()); return 2;
        case 0xA6: X = setZN(rb(fetch8())); return 3;
        case 0xAE: X = setZN(rb(fetch16())); return 4;
        case 0xA0: Y = setZN(fetch8()); return 2;
        case 0xA4: Y = setZN(rb(fetch8())); return 3;
        case 0xAC: Y = setZN(rb(fetch16())); return 4;
        case 0x85: wb(fetch8(), A); return 3;
        case 0x95: wb((fetch8() + X) & 0xFF, A); return 4;
        case 0x8D: wb(fetch16(), A); return 4;
        case 0x9D: wb((fetch16() + X) & 0xFFFF, A); return 5;
        case 0x86: wb(fetch8(), X); return 3;
        case 0x8E: wb(fetch16(), X); return 4;
        case 0x84: wb(fetch8(), Y); return 3;
        case 0x8C: wb(fetch16(), Y); return 4;
        case 0xAA: X = setZN(A); return 2;
        case 0xA8: Y = setZN(A); return 2;
        case 0x8A: A = setZN(X); return 2;
        case 0x98: A = setZN(Y); return 2;
        case 0x9A: SP = X; return 2;
        case 0xE8: X = setZN((X + 1) & 0xFF); return 2;
        case 0xC8: Y = setZN((Y + 1) & 0xFF); return 2;
        case 0xCA: X = setZN((X - 1) & 0xFF); return 2;
        case 0x88: Y = setZN((Y - 1) & 0xFF); return 2;
        case 0xE6: { const a = fetch8(); wb(a, setZN((rb(a) + 1) & 0xFF)); return 5; }
        case 0xC6: { const a = fetch8(); wb(a, setZN((rb(a) - 1) & 0xFF)); return 5; }
        case 0x69: adc(fetch8()); return 2;
        case 0x65: adc(rb(fetch8())); return 3;
        case 0xE9: adc(fetch8() ^ 0xFF); return 2;
        case 0xE5: adc(rb(fetch8()) ^ 0xFF); return 3;
        case 0x29: A = setZN(A & fetch8()); return 2;
        case 0x25: A = setZN(A & rb(fetch8())); return 3;
        case 0x09: A = setZN(A | fetch8()); return 2;
        case 0x05: A = setZN(A | rb(fetch8())); return 3;
        case 0x49: A = setZN(A ^ fetch8()); return 2;
        case 0x45: A = setZN(A ^ rb(fetch8())); return 3;
        case 0x0A: P = (P & ~1) | (A >> 7); A = setZN((A << 1) & 0xFF); return 2;
        case 0x4A: P = (P & ~1) | (A & 1); A = setZN(A >> 1); return 2;
        case 0xC9: cmp(A, fetch8()); return 2;
        case 0xC5: cmp(A, rb(fetch8())); return 3;
        case 0xE0: cmp(X, fetch8()); return 2;
        case 0xE4: cmp(X, rb(fetch8())); return 3;
        case 0xC0: cmp(Y, fetch8()); return 2;
        case 0xC4: cmp(Y, rb(fetch8())); return 3;
        case 0x24: { const v = rb(fetch8()); P = (P & ~0xC2) | (v & 0xC0) | ((A & v) === 0 ? 2 : 0); return 3; }
        case 0x10: { const o = (fetch8() << 24) >> 24; if (!(P & 0x80)) PC = (PC + o) & 0xFFFF; return 3; }
        case 0x30: { const o = (fetch8() << 24) >> 24; if (P & 0x80) PC = (PC + o) & 0xFFFF; return 3; }
        case 0x90: { const o = (fetch8() << 24) >> 24; if (!(P & 1)) PC = (PC + o) & 0xFFFF; return 3; }
        case 0xB0: { const o = (fetch8() << 24) >> 24; if (P & 1) PC = (PC + o) & 0xFFFF; return 3; }
        case 0xD0: { const o = (fetch8() << 24) >> 24; if (!(P & 2)) PC = (PC + o) & 0xFFFF; return 3; }
        case 0xF0: { const o = (fetch8() << 24) >> 24; if (P & 2) PC = (PC + o) & 0xFFFF; return 3; }
        case 0x4C: PC = fetch16(); return 3;
        case 0x20: { const a = fetch16(); const r = (PC - 1) & 0xFFFF; push(r >> 8); push(r & 0xFF); PC = a; return 6; }
        case 0x60: { const lo = pop(); const hi = pop(); PC = (((hi << 8) | lo) + 1) & 0xFFFF; return 6; }
        case 0x48: push(A); return 3;
        case 0x68: A = setZN(pop()); return 4;
        default: return 2;
      }
    }

    function playfieldBit(px) {
      let cell = px >> 2; // 0..39
      const rightHalf = cell >= 20;
      if (rightHalf) cell = (tia.ctrlpf & 1) ? (39 - cell) : (cell - 20);
      if (cell < 4) return (tia.pf0 >> (4 + cell)) & 1;
      if (cell < 12) return (tia.pf1 >> (11 - cell)) & 1;
      return (tia.pf2 >> (cell - 12)) & 1;
    }

    function renderScanline(line) {
      const off = line * WIDTH;
      const bg = NTSC_PALETTE[(tia.colubk >> 1) & 0x7F];
      const pf = NTSC_PALETTE[(tia.colupf >> 1) & 0x7F];
      const p0 = NTSC_PALETTE[(tia.colup0 >> 1) & 0x7F];
      const p1 = NTSC_PALETTE[(tia.colup1 >> 1) & 0x7F];
      for (let x = 0; x < WIDTH; x++) {
        let col = playfieldBit(x) ? pf : bg;
        if (tia.grp0 && x >= tia.p0x && x < tia.p0x + 8) {
          if ((tia.grp0 >> (7 - (x - tia.p0x))) & 1) col = p0;
        }
        if (tia.grp1 && x >= tia.p1x && x < tia.p1x + 8) {
          if ((tia.grp1 >> (7 - (x - tia.p1x))) & 1) col = p1;
        }
        if (tia.enam0 && Math.abs(x - tia.m0x) <= 1) col = p0;
        fb32[off + x] = col;
      }
    }

    function stepFrame() {
      // 262 scanlines: 40 VBlank/VSync, 192 visible, 30 overscan (76 CPU cycles per scanline)
      for (let sl = 0; sl < 262; sl++) {
        wsync = false;
        scanlineCycle = 0;
        while (scanlineCycle < 76) {
          const c = wsync ? (76 - scanlineCycle) : stepCPU();
          scanlineCycle += c;
          riotTicks += c;
          while (riotTicks >= riotInterval) {
            riotTicks -= riotInterval;
            if (riotTimer > 0) riotTimer--;
            else { riotTimer = 0xFF; riotInterval = 1; }
          }
        }
        if (sl >= 40 && sl < 40 + HEIGHT) {
          renderScanline(sl - 40);
        }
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
        ram: Array.from(ram),
        A, X, Y, SP, P, PC,
        tia: Object.assign({}, tia),
        riotTimer, riotInterval, riotTicks
      };
    }

    function loadState(st) {
      if (!st || !st.ram) return false;
      ram.set(st.ram);
      A = st.A; X = st.X; Y = st.Y; SP = st.SP; P = st.P; PC = st.PC;
      tia = Object.assign({}, st.tia);
      riotTimer = st.riotTimer; riotInterval = st.riotInterval; riotTicks = st.riotTicks;
      stepFrame();
      return true;
    }

    return {
      system: 'a2600',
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

  return { WIDTH, HEIGHT, NTSC_PALETTE, createCore };
});
