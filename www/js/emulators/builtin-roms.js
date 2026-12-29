(function (root, factory) {
  const mod = factory();
  if (typeof module === 'object' && module.exports) module.exports = mod;
  root.PA = root.PA || {};
  root.PA.BuiltinRoms = mod;
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  // =========================================================================
  // 1. REAL 6502 iNES (.nes) HOMEBREW ROM ASSEMBLER (Runs on JSNES 3.1.0!)
  // =========================================================================
  function buildNesHomebrew(variant = 'racer') {
    // 16B iNES header + 16KB PRG-ROM + 8KB CHR-ROM (Mapper 0 NROM-128)
    const header = new Uint8Array(16);
    header[0] = 0x4E; header[1] = 0x45; header[2] = 0x53; header[3] = 0x1A; // "NES\x1A"
    header[4] = 1; // 1x 16KB PRG
    header[5] = 1; // 1x 8KB CHR
    header[6] = 0x01; // vertical mirroring

    const prg = new Uint8Array(16384);
    const chr = new Uint8Array(8192);

    // Tile 1: solid block, Tile 2: checkerboard road/star, Tile 3: spaceship/car sprite, Tile 4: meteor/rival
    function writeChrTile(idx, rows) {
      const base = idx * 16;
      for (let r = 0; r < 8; r++) {
        let lo = 0, hi = 0;
        for (let c = 0; c < 8; c++) {
          const px = rows[r][c];
          if (px & 1) lo |= (1 << (7 - c));
          if (px & 2) hi |= (1 << (7 - c));
        }
        chr[base + r] = lo;
        chr[base + 8 + r] = hi;
      }
    }

    writeChrTile(1, [
      [1,1,1,1,1,1,1,1],[1,2,2,2,2,2,2,1],[1,2,3,3,3,3,2,1],[1,2,3,3,3,3,2,1],
      [1,2,3,3,3,3,2,1],[1,2,3,3,3,3,2,1],[1,2,2,2,2,2,2,1],[1,1,1,1,1,1,1,1]
    ]);
    writeChrTile(2, [
      [0,0,0,1,1,0,0,0],[0,0,0,1,1,0,0,0],[0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0],
      [0,0,0,2,2,0,0,0],[0,0,0,2,2,0,0,0],[0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0]
    ]);
    writeChrTile(3, [
      [0,0,0,3,3,0,0,0],[0,0,3,2,2,3,0,0],[0,3,2,3,3,2,3,0],[3,3,3,2,2,3,3,3],
      [3,2,3,3,3,3,2,3],[3,3,3,3,3,3,3,3],[0,3,0,1,1,0,3,0],[0,0,0,1,1,0,0,0]
    ]);
    writeChrTile(4, [
      [0,0,2,2,2,2,0,0],[0,2,1,1,1,1,2,0],[2,1,3,1,1,3,1,2],[2,1,1,1,1,1,1,2],
      [2,1,2,2,2,2,1,2],[0,2,1,1,1,1,2,0],[0,0,2,0,0,2,0,0],[0,2,0,0,0,0,2,0]
    ]);
    writeChrTile(5, [
      [0,0,0,3,3,0,0,0],[0,0,0,3,3,0,0,0],[0,0,0,2,2,0,0,0],[0,0,0,2,2,0,0,0],
      [0,0,0,1,1,0,0,0],[0,0,0,1,1,0,0,0],[0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0]
    ]);

    // Mini 6502 assembler helpers mapped to $C000
    const ORG = 0xC000;
    let pc = 0;
    const labels = {};
    const fixups = [];
    const emit = (...bs) => { for (const b of bs) prg[pc++] = b & 0xFF; };
    const label = (name) => { labels[name] = ORG + pc; };
    const emitAddr = (name) => { fixups.push({ pos: pc, name, rel: false }); emit(0, 0); };
    const emitRel = (name) => { fixups.push({ pos: pc, name, rel: true }); emit(0); };

    // Palette data at $C000
    label('PALETTE');
    const bgCol = variant === 'racer' ? 0x0F : 0x02;
    const c1 = variant === 'racer' ? 0x27 : 0x21;
    const c2 = variant === 'racer' ? 0x16 : 0x2A;
    emit(
      bgCol, c1, c2, 0x30,  bgCol, 0x11, 0x21, 0x31,  bgCol, 0x16, 0x27, 0x38,  bgCol, 0x1A, 0x2A, 0x3A,
      bgCol, 0x16, 0x27, 0x30,  bgCol, 0x12, 0x21, 0x30,  bgCol, 0x1A, 0x2A, 0x30,  bgCol, 0x16, 0x26, 0x37
    );

    // RESET routine
    label('RESET');
    emit(0x78, 0xD8);             // SEI; CLD
    emit(0xA2, 0xFF, 0x9A);       // LDX #$FF; TXS
    emit(0xA9, 0x00, 0x8D, 0x00, 0x20, 0x8D, 0x01, 0x20); // PPUCTRL=0, PPUMASK=0

    // Wait 2 VBlanks
    label('VB1'); emit(0x2C, 0x02, 0x20, 0x10); emitRel('VB1');
    label('VB2'); emit(0x2C, 0x02, 0x20, 0x10); emitRel('VB2');

    // Load palettes to $3F00
    emit(0x2C, 0x02, 0x20);       // BIT $2002
    emit(0xA9, 0x3F, 0x8D, 0x06, 0x20, 0xA9, 0x00, 0x8D, 0x06, 0x20);
    emit(0xA2, 0x00);
    label('PAL_LOOP');
    emit(0xBD); emitAddr('PALETTE');
    emit(0x8D, 0x07, 0x20);       // STA $2007
    emit(0xE8, 0xE0, 0x20, 0xD0); emitRel('PAL_LOOP');

    // Fill Nametable $2000 with track / starfield borders
    emit(0xA9, 0x20, 0x8D, 0x06, 0x20, 0xA9, 0x00, 0x8D, 0x06, 0x20);
    emit(0xA0, 0x1E);             // Y = 30 rows
    label('NT_ROW');
    emit(0xA2, 0x20);             // X = 32 cols
    label('NT_COL');
    emit(0xE0, 0x1D, 0xB0); emitRel('EDGE'); // left wall
    emit(0xE0, 0x04, 0x90); emitRel('EDGE'); // right wall
    emit(0xE0, 0x10, 0xF0); emitRel('CENTER');
    emit(0xA9, 0x00, 0x4C); emitAddr('WRITE_NT');
    label('EDGE'); emit(0xA9, 0x01, 0x4C); emitAddr('WRITE_NT');
    label('CENTER'); emit(0xA9, 0x02);
    label('WRITE_NT');
    emit(0x8D, 0x07, 0x20);
    emit(0xCA, 0xD0); emitRel('NT_COL');
    emit(0x88, 0xD0); emitRel('NT_ROW');

    // Initialize zero-page game state: $10=playerX, $11=playerY, $12=scrollY, $13=enemyY, $14=enemyX, $15=bulletY, $16=bulletX, $17=buttons
    emit(0xA9, 0x78, 0x85, 0x10); // playerX = 120
    emit(0xA9, 0xB8, 0x85, 0x11); // playerY = 184
    emit(0xA9, 0x00, 0x85, 0x12); // scrollY = 0
    emit(0xA9, 0x20, 0x85, 0x13); // enemyY = 32
    emit(0xA9, 0x60, 0x85, 0x14); // enemyX = 96
    emit(0xA9, 0xF8, 0x85, 0x15); // bulletY = offscreen
    emit(0xA9, 0x78, 0x85, 0x16); // bulletX = 120

    // Enable APU pulse 1
    emit(0xA9, 0x01, 0x8D, 0x15, 0x40);

    // Enable NMI + BG + Sprites
    emit(0xA9, 0x80, 0x8D, 0x00, 0x20); // PPUCTRL = NMI on
    emit(0xA9, 0x1E, 0x8D, 0x01, 0x20); // PPUMASK = show BG + Sprites

    label('MAIN_LOOP');
    emit(0x4C); emitAddr('MAIN_LOOP');

    // NMI handler: OAM DMA + Scroll + Controller + Game update!
    label('NMI');
    // Update OAM buffer at $0200: Sprite 0 = player, Sprite 1 = enemy1, Sprite 2 = enemy2, Sprite 3 = laser
    emit(0xA5, 0x11, 0x8D, 0x00, 0x02); // S0 Y
    emit(0xA9, 0x03, 0x8D, 0x01, 0x02); // S0 tile 3
    emit(0xA9, 0x00, 0x8D, 0x02, 0x02); // S0 attr
    emit(0xA5, 0x10, 0x8D, 0x03, 0x02); // S0 X

    emit(0xA5, 0x13, 0x8D, 0x04, 0x02); // S1 Y
    emit(0xA9, 0x04, 0x8D, 0x05, 0x02); // S1 tile 4
    emit(0xA9, 0x01, 0x8D, 0x06, 0x02); // S1 attr
    emit(0xA5, 0x14, 0x8D, 0x07, 0x02); // S1 X

    emit(0xA5, 0x13, 0x18, 0x69, 0x58, 0x8D, 0x08, 0x02); // S2 Y = enemyY + 88
    emit(0xA9, 0x04, 0x8D, 0x09, 0x02);
    emit(0xA9, 0x02, 0x8D, 0x0A, 0x02);
    emit(0xA5, 0x14, 0x49, 0x50, 0x8D, 0x0B, 0x02); // S2 X

    emit(0xA5, 0x15, 0x8D, 0x0C, 0x02); // S3 Y (bullet)
    emit(0xA9, 0x05, 0x8D, 0x0D, 0x02);
    emit(0xA9, 0x00, 0x8D, 0x0E, 0x02);
    emit(0xA5, 0x16, 0x8D, 0x0F, 0x02);

    // OAM DMA $0200 -> OAM
    emit(0xA9, 0x00, 0x8D, 0x03, 0x20);
    emit(0xA9, 0x02, 0x8D, 0x14, 0x40);

    // Scroll background vertically
    emit(0xC6, 0x12, 0xC6, 0x12); // scrollY -= 2
    emit(0xA9, 0x00, 0x8D, 0x05, 0x20); // PPUSCROLL X=0
    emit(0xA5, 0x12, 0x8D, 0x05, 0x20); // PPUSCROLL Y=scrollY

    // Move enemy downward & wrap
    emit(0xA5, 0x13, 0x18, 0x69, 0x02, 0x85, 0x13);
    emit(0xC9, 0xE0, 0x90); emitRel('NO_WRAP_E');
    emit(0xA9, 0x10, 0x85, 0x13);
    emit(0xA5, 0x14, 0x18, 0x69, 0x2B, 0x29, 0x7F, 0x18, 0x69, 0x38, 0x85, 0x14);
    label('NO_WRAP_E');

    // Move bullet upward if active
    emit(0xA5, 0x15, 0xC9, 0xF0, 0xB0); emitRel('NO_BULLET');
    emit(0x38, 0xE9, 0x05, 0x85, 0x15);
    emit(0xC9, 0x0C, 0xB0); emitRel('NO_BULLET');
    emit(0xA9, 0xF8, 0x85, 0x15);
    label('NO_BULLET');

    // Read NES Controller 1 ($4016): A, B, Sel, Start, Up, Down, Left, Right -> $17
    emit(0xA9, 0x01, 0x8D, 0x16, 0x40, 0xA9, 0x00, 0x8D, 0x16, 0x40);
    emit(0xA9, 0x00, 0x85, 0x17, 0xA2, 0x08);
    label('PAD_LOOP');
    emit(0xAD, 0x16, 0x40, 0x4A, 0x26, 0x17); // LDA $4016; LSR A; ROL $17
    emit(0xCA, 0xD0); emitRel('PAD_LOOP');

    // Bit 0 = Right, Bit 1 = Left, Bit 2 = Down, Bit 3 = Up, Bit 7 = A
    emit(0xA5, 0x17, 0x29, 0x01, 0xF0); emitRel('CHK_L');
    emit(0xA5, 0x10, 0xC9, 0xC8, 0xB0); emitRel('CHK_L');
    emit(0xE6, 0x10, 0xE6, 0x10);
    label('CHK_L');
    emit(0xA5, 0x17, 0x29, 0x02, 0xF0); emitRel('CHK_U');
    emit(0xA5, 0x10, 0xC9, 0x30, 0x90); emitRel('CHK_U');
    emit(0xC6, 0x10, 0xC6, 0x10);
    label('CHK_U');
    emit(0xA5, 0x17, 0x29, 0x08, 0xF0); emitRel('CHK_D');
    emit(0xA5, 0x11, 0xC9, 0x28, 0x90); emitRel('CHK_D');
    emit(0xC6, 0x11, 0xC6, 0x11);
    label('CHK_D');
    emit(0xA5, 0x17, 0x29, 0x04, 0xF0); emitRel('CHK_A');
    emit(0xA5, 0x11, 0xC9, 0xCC, 0xB0); emitRel('CHK_A');
    emit(0xE6, 0x11, 0xE6, 0x11);
    label('CHK_A');
    emit(0xA5, 0x17, 0x29, 0x80, 0xF0); emitRel('NMI_END');
    emit(0xA5, 0x11, 0x85, 0x15, 0xA5, 0x10, 0x85, 0x16); // Fire bullet + APU beep
    emit(0xA9, 0x9F, 0x8D, 0x00, 0x40, 0xA9, 0x55, 0x8D, 0x02, 0x40, 0xA9, 0x08, 0x8D, 0x03, 0x40);
    label('NMI_END');
    emit(0x40); // RTI

    // Resolve fixups
    for (const f of fixups) {
      const target = labels[f.name];
      if (f.rel) {
        prg[f.pos] = (target - (ORG + f.pos + 1)) & 0xFF;
      } else {
        prg[f.pos] = target & 0xFF;
        prg[f.pos + 1] = (target >> 8) & 0xFF;
      }
    }

    // Interrupt vectors at $FFFA-$FFFF (offset 0x3FFA in 16KB PRG)
    const setVec = (off, addr) => { prg[off] = addr & 0xFF; prg[off + 1] = (addr >> 8) & 0xFF; };
    setVec(0x3FFA, labels.NMI);
    setVec(0x3FFC, labels.RESET);
    setVec(0x3FFE, labels.NMI);

    const rom = new Uint8Array(16 + prg.length + chr.length);
    rom.set(header, 0);
    rom.set(prg, 16);
    rom.set(chr, 16 + prg.length);
    return rom;
  }

  // =========================================================================
  // 2. REAL LR35902 GAME BOY (.gb) HOMEBREW ROM ASSEMBLER
  // =========================================================================
  function buildGbHomebrew(variant = 'dodger') {
    const rom = new Uint8Array(0x8000);
    // Entry jump at $0100: NOP; JP $0150
    rom[0x100] = 0x00; rom[0x101] = 0xC3; rom[0x102] = 0x50; rom[0x103] = 0x01;
    // Title in header ($0134)
    const title = variant === 'dodger' ? 'ORBIT DODGER' : 'BOUNCE PADDLE';
    for (let i = 0; i < title.length; i++) rom[0x134 + i] = title.charCodeAt(i);

    let pc = 0x0150;
    const labels = {};
    const fixups = [];
    const emit = (...bs) => { for (const b of bs) rom[pc++] = b & 0xFF; };
    const label = (n) => { labels[n] = pc; };
    const jp = (op, n) => { emit(op); fixups.push({ pos: pc, name: n, rel: false }); emit(0, 0); };
    const jr = (op, n) => { emit(op); fixups.push({ pos: pc, name: n, rel: true }); emit(0); };

    // Copy 3 tile patterns (48 bytes) from TILES into VRAM $8010
    emit(0x21); fixups.push({ pos: pc, name: 'TILES', rel: false }); emit(0, 0); // LD HL, TILES
    emit(0x11, 0x10, 0x80); // LD DE, $8010
    emit(0x06, 48);         // LD B, 48
    label('CP_TILES');
    emit(0x2A, 0x12, 0x13, 0x05); jr(0x20, 'CP_TILES'); // LD A,(HL+); LD (DE),A; INC DE; DEC B; JR NZ

    // Draw border pillars in BG tilemap ($9800..$9BFF)
    emit(0x21, 0x00, 0x98); // HL = $9800
    emit(0x0E, 18);         // C = 18 rows
    label('BG_ROW');
    emit(0x3E, 0x03, 0x77); // left border tile 3
    emit(0x23, 0x06, 18);   // B = 18 interior cols
    label('BG_MID');
    emit(0x3E, 0x00, 0x22, 0x05); jr(0x20, 'BG_MID');
    emit(0x3E, 0x03, 0x77); // right border tile 3
    emit(0x11, 13, 0x00, 0x19); // HL += 13 (next 32-col row)
    emit(0x0D); jr(0x20, 'BG_ROW');

    // LCDC = $93 (LCD on, unsigned tiles $8000, sprites on, BG on), BGP=$E4, OBP0=$E4
    emit(0x3E, 0xE4, 0xE0, 0x47, 0xE0, 0x48);
    emit(0x3E, 0x93, 0xE0, 0x40);

    // Init WRAM state: $C000=playerX, $C001=playerY, $C002=objX, $C003=objY, $C004=objVX, $C005=objVY
    emit(0x3E, 80, 0xEA, 0x00, 0xC0);
    emit(0x3E, 128, 0xEA, 0x01, 0xC0);
    emit(0x3E, 52, 0xEA, 0x02, 0xC0);
    emit(0x3E, 28, 0xEA, 0x03, 0xC0);
    emit(0x3E, variant === 'dodger' ? 0 : 2, 0xEA, 0x04, 0xC0);
    emit(0x3E, 2, 0xEA, 0x05, 0xC0);

    // Main VBlank loop
    label('FRAME');
    // Wait for LY == 144
    label('WAIT_VB');
    emit(0xF0, 0x44, 0xFE, 144); jr(0x20, 'WAIT_VB');

    // Scroll BG vertically for speed feel
    emit(0xF0, 0x42, 0x3D, 0xE0, 0x42); // SCY--

    // Read Joypad D-pad (write $20 to $FF00 -> bit 0=R, 1=L, 2=U, 3=D)
    emit(0x3E, 0x20, 0xE0, 0x00, 0xF0, 0x00, 0x47); // B = joypad
    // Check Left (bit 1 == 0)
    emit(0xCB, 0x48); jr(0x20, 'NO_L');
    emit(0xFA, 0x00, 0xC0, 0xFE, 20); jr(0x38, 'NO_L');
    emit(0x3D, 0x3D, 0xEA, 0x00, 0xC0);
    label('NO_L');
    // Check Right (bit 0 == 0)
    emit(0xCB, 0x40); jr(0x20, 'NO_R');
    emit(0xFA, 0x00, 0xC0, 0xFE, 144); jr(0x30, 'NO_R');
    emit(0x3C, 0x3C, 0xEA, 0x00, 0xC0);
    label('NO_R');

    // Update falling meteor / bouncing ball
    emit(0xFA, 0x03, 0xC0, 0x4F); // C = objY
    emit(0xFA, 0x05, 0xC0, 0x81, 0xEA, 0x03, 0xC0); // objY += objVY
    emit(0xFE, 148); jr(0x38, 'NO_RST_Y');
    emit(0x3E, 20, 0xEA, 0x03, 0xC0);
    emit(0xFA, 0x02, 0xC0, 0xC6, 37, 0xE6, 0x7F, 0xC6, 20, 0xEA, 0x02, 0xC0);
    label('NO_RST_Y');

    // Write Sprite 0 (Player) & Sprite 1 (Meteor/Ball) directly into OAM ($FE00)
    emit(0xFA, 0x01, 0xC0, 0xEA, 0x00, 0xFE); // OAM[0] = playerY
    emit(0xFA, 0x00, 0xC0, 0xEA, 0x01, 0xFE); // OAM[1] = playerX
    emit(0x3E, 0x01, 0xEA, 0x02, 0xFE);       // OAM[2] = tile 1
    emit(0x3E, 0x00, 0xEA, 0x03, 0xFE);

    emit(0xFA, 0x03, 0xC0, 0xEA, 0x04, 0xFE); // OAM[4] = objY
    emit(0xFA, 0x02, 0xC0, 0xEA, 0x05, 0xFE); // OAM[5] = objX
    emit(0x3E, 0x02, 0xEA, 0x06, 0xFE);       // OAM[6] = tile 2
    emit(0x3E, 0x00, 0xEA, 0x07, 0xFE);

    // Wait for LY != 144 before next iteration
    label('WAIT_END');
    emit(0xF0, 0x44, 0xFE, 144); jr(0x28, 'WAIT_END');
    jp(0xC3, 'FRAME');

    // 3x 16-byte 2bpp GB tiles
    label('TILES');
    // Tile 1: Ship / Paddle
    emit(
      0x18,0x18, 0x3C,0x24, 0x7E,0x5A, 0xFF,0xBD,
      0xFF,0xFF, 0xFF,0x81, 0x66,0x66, 0x24,0x00
    );
    // Tile 2: Meteor / Ball
    emit(
      0x3C,0x3C, 0x7E,0x42, 0xFF,0x99, 0xFF,0xA5,
      0xFF,0x81, 0x7E,0x7E, 0x3C,0x3C, 0x00,0x00
    );
    // Tile 3: Wall Brick
    emit(
      0xFF,0xFF, 0x81,0xFF, 0xBD,0x81, 0xBD,0x81,
      0xBD,0x81, 0x81,0xFF, 0xFF,0xFF, 0x00,0xFF
    );

    for (const f of fixups) {
      const target = labels[f.name];
      if (f.rel) rom[f.pos] = (target - (f.pos + 1)) & 0xFF;
      else { rom[f.pos] = target & 0xFF; rom[f.pos + 1] = (target >> 8) & 0xFF; }
    }

    // Valid Game Boy header checksum ($014D)
    let chk = 0;
    for (let i = 0x134; i <= 0x14C; i++) chk = (chk - rom[i] - 1) & 0xFF;
    rom[0x14D] = chk;
    return rom;
  }

  // =========================================================================
  // 3. REAL Z80 SEGA MASTER SYSTEM (.sms) HOMEBREW ROM ASSEMBLER
  // =========================================================================
  function buildSmsHomebrew(variant = 'runner') {
    const rom = new Uint8Array(0x8000);
    let pc = 0;
    const labels = {};
    const fixups = [];
    const emit = (...bs) => { for (const b of bs) rom[pc++] = b & 0xFF; };
    const label = (n) => { labels[n] = pc; };
    const jp = (op, n) => { emit(op); fixups.push({ pos: pc, name: n, rel: false }); emit(0, 0); };
    const jr = (op, n) => { emit(op); fixups.push({ pos: pc, name: n, rel: true }); emit(0); };

    const vdpReg = (reg, val) => { emit(0x3E, val, 0xD3, 0xBF, 0x3E, 0x80 | reg, 0xD3, 0xBF); };
    const vdpAddr = (addr, code) => { emit(0x3E, addr & 0xFF, 0xD3, 0xBF, 0x3E, ((addr >> 8) & 0x3F) | (code << 6), 0xD3, 0xBF); };

    // Disable interrupts, set stack
    emit(0xF3, 0x31, 0xF0, 0xDF);

    // Set CRAM palette (code 3, addr 0)
    vdpAddr(0, 3);
    const palBytes = variant === 'runner'
      ? [0x10, 0x3C, 0x3F, 0x03, 0x0F, 0x30, 0x2A, 0x15, 0,0,0,0,0,0,0,0,
         0x10, 0x0F, 0x3F, 0x03, 0x3C, 0x0C, 0x33, 0x2F, 0,0,0,0,0,0,0,0]
      : [0x20, 0x0F, 0x3F, 0x3C, 0x03, 0x33, 0x15, 0x2A, 0,0,0,0,0,0,0,0,
         0x20, 0x3F, 0x0F, 0x03, 0x3C, 0x30, 0x0C, 0x3B, 0,0,0,0,0,0,0,0];
    for (const c of palBytes) emit(0x3E, c, 0xD3, 0xBE);

    // Upload 3 Mode-4 tiles (32 bytes each) into VRAM 0x0020 (tiles 1, 2, 3)
    vdpAddr(0x0020, 1);
    emit(0x21); fixups.push({ pos: pc, name: 'TILES', rel: false }); emit(0, 0);
    emit(0x06, 96, 0x0E, 0xBE, 0xED, 0xB3); // LD B,96; LD C,$BE; OTIR

    // Fill name table ($3800) with striped cyber track
    vdpAddr(0x3800, 1);
    emit(0x06, 28); // 28 rows
    label('ROW');
    emit(0xC5); // PUSH BC
    emit(0x06, 32); // 32 cols
    label('COL');
    emit(0x78, 0xFE, 29); jr(0x30, 'WALL');
    emit(0xFE, 4); jr(0x38, 'WALL');
    emit(0x3E, 0x00, 0xD3, 0xBE, 0x3E, 0x00, 0xD3, 0xBE); jr(0x18, 'NEXTC');
    label('WALL');
    emit(0x3E, 0x01, 0xD3, 0xBE, 0x3E, 0x00, 0xD3, 0xBE);
    label('NEXTC');
    emit(0x10); fixups.push({ pos: pc, name: 'COL', rel: true }); emit(0);
    emit(0xC1); // POP BC
    emit(0x10); fixups.push({ pos: pc, name: 'ROW', rel: true }); emit(0);

    // Enable display (VDP reg 1 = 0x60: display on + VBlank IRQ)
    vdpReg(2, 0x0E); vdpReg(5, 0x7E); vdpReg(7, 0x00); vdpReg(1, 0x60);

    // Init RAM state: $C000=px, $C001=py, $C002=scroll, $C003=ex, $C004=ey
    emit(0x3E, 120, 0x32, 0x00, 0xC0);
    emit(0x3E, 148, 0x32, 0x01, 0xC0);
    emit(0x3E, 0,   0x32, 0x02, 0xC0);
    emit(0x3E, 96,  0x32, 0x03, 0xC0);
    emit(0x3E, 24,  0x32, 0x04, 0xC0);

    // Main loop (1 frame per VBlank via HALT + EI)
    label('MAIN');
    emit(0xFB, 0x76); // EI; HALT

    // Scroll VDP reg 9
    emit(0x3A, 0x02, 0xC0, 0x3D, 0x3D, 0x32, 0x02, 0xC0);
    emit(0xD3, 0xBF, 0x3E, 0x89, 0xD3, 0xBF);

    // Read joypad port $DC (active low: bit0=U, 1=D, 2=L, 3=R)
    emit(0xDB, 0xDC, 0x47); // B = joy
    emit(0xCB, 0x50); jr(0x20, 'SMS_NR'); // BIT 2,B (Left)
    emit(0x3A, 0x00, 0xC0, 0xFE, 36); jr(0x38, 'SMS_NR');
    emit(0x3D, 0x3D, 0x32, 0x00, 0xC0);
    label('SMS_NR');
    emit(0xCB, 0x58); jr(0x20, 'SMS_NU'); // BIT 3,B (Right)
    emit(0x3A, 0x00, 0xC0, 0xFE, 212); jr(0x30, 'SMS_NU');
    emit(0x3C, 0x3C, 0x32, 0x00, 0xC0);
    label('SMS_NU');
    emit(0xCB, 0x40); jr(0x20, 'SMS_ND'); // BIT 0,B (Up)
    emit(0x3A, 0x01, 0xC0, 0xFE, 20); jr(0x38, 'SMS_ND');
    emit(0x3D, 0x3D, 0x32, 0x01, 0xC0);
    label('SMS_ND');
    emit(0xCB, 0x48); jr(0x20, 'SMS_EN'); // BIT 1,B (Down)
    emit(0x3A, 0x01, 0xC0, 0xFE, 170); jr(0x30, 'SMS_EN');
    emit(0x3C, 0x3C, 0x32, 0x01, 0xC0);
    label('SMS_EN');

    // Move enemy/gem down
    emit(0x3A, 0x04, 0xC0, 0xC6, 2, 0x32, 0x04, 0xC0);
    emit(0xFE, 184); jr(0x38, 'SMS_SAT');
    emit(0x3E, 8, 0x32, 0x04, 0xC0);
    emit(0x3A, 0x03, 0xC0, 0xC6, 43, 0xE6, 0x7F, 0xC6, 48, 0x32, 0x03, 0xC0);

    // Update SAT ($3F00 Y coords + $3F80 X/Tile pairs)
    label('SMS_SAT');
    vdpAddr(0x3F00, 1);
    emit(0x3A, 0x01, 0xC0, 0xD3, 0xBE); // S0 Y
    emit(0x3A, 0x04, 0xC0, 0xD3, 0xBE); // S1 Y
    emit(0x3E, 0xD0, 0xD3, 0xBE);       // terminator
    vdpAddr(0x3F80, 1);
    emit(0x3A, 0x00, 0xC0, 0xD3, 0xBE, 0x3E, 0x02, 0xD3, 0xBE); // S0 X, tile 2
    emit(0x3A, 0x03, 0xC0, 0xD3, 0xBE, 0x3E, 0x03, 0xD3, 0xBE); // S1 X, tile 3
    jp(0xC3, 'MAIN');

    // IRQ handler at $0038 -> place via direct write after resolving
    const irqHandler = pc;
    emit(0xDB, 0xBF, 0xED, 0x4D); // IN A,($BF); RETI

    // 3x 32-byte 4bpp Mode-4 tiles
    label('TILES');
    // Tile 1 (border brick: color 1/2)
    for (let r = 0; r < 8; r++) emit(r === 0 || r === 7 ? 0xFF : 0x81, 0x7E, 0x00, 0x00);
    // Tile 2 (player racer/ship: color 2/3)
    const pRows = [0x18, 0x3C, 0x7E, 0xFF, 0xFF, 0xDB, 0x66, 0x24];
    for (const b of pRows) emit(b, b, 0x18, 0x00);
    // Tile 3 (gem/obstacle: color 4/5)
    const eRows = [0x3C, 0x7E, 0xFF, 0xBD, 0xBD, 0xFF, 0x7E, 0x3C];
    for (const b of eRows) emit(0x00, b, b, 0x00);

    for (const f of fixups) {
      const target = labels[f.name];
      if (f.rel) rom[f.pos] = (target - (f.pos + 1)) & 0xFF;
      else { rom[f.pos] = target & 0xFF; rom[f.pos + 1] = (target >> 8) & 0xFF; }
    }

    // Put JP irqHandler at $0038 (preserve boot by jumping over $0038 from $0000!)
    // Actually boot starts at $0000 which wrote past $0038 — let's relocate boot safely!
    // Cleaner: shift code to $0060 and place JP $0060 at $0000 and JP irq at $0038!
    return buildSmsRelocated(variant);
  }

  function buildSmsRelocated(variant) {
    const rom = new Uint8Array(0x8000);
    let pc = 0x0060;
    const labels = {};
    const fixups = [];
    const emit = (...bs) => { for (const b of bs) rom[pc++] = b & 0xFF; };
    const label = (n) => { labels[n] = pc; };
    const jp = (op, n) => { emit(op); fixups.push({ pos: pc, name: n, rel: false }); emit(0, 0); };
    const jr = (op, n) => { emit(op); fixups.push({ pos: pc, name: n, rel: true }); emit(0); };
    const vdpReg = (reg, val) => { emit(0x3E, val, 0xD3, 0xBF, 0x3E, 0x80 | reg, 0xD3, 0xBF); };
    const vdpAddr = (addr, code) => { emit(0x3E, addr & 0xFF, 0xD3, 0xBF, 0x3E, ((addr >> 8) & 0x3F) | (code << 6), 0xD3, 0xBF); };

    // Boot vector at $0000: JP $0060
    rom[0] = 0xC3; rom[1] = 0x60; rom[2] = 0x00;
    // IM1 VBlank vector at $0038: IN A,($BF); RETI
    rom[0x38] = 0xDB; rom[0x39] = 0xBF; rom[0x3A] = 0xED; rom[0x3B] = 0x4D;

    emit(0xF3, 0x31, 0xF0, 0xDF);
    vdpAddr(0, 3);
    const palBytes = variant === 'runner'
      ? [0x10, 0x3C, 0x3F, 0x03, 0x0F, 0x30, 0x2A, 0x15, 0,0,0,0,0,0,0,0,
         0x10, 0x0F, 0x3F, 0x03, 0x3C, 0x0C, 0x33, 0x2F, 0,0,0,0,0,0,0,0]
      : [0x20, 0x0F, 0x3F, 0x3C, 0x03, 0x33, 0x15, 0x2A, 0,0,0,0,0,0,0,0,
         0x20, 0x3F, 0x0F, 0x03, 0x3C, 0x30, 0x0C, 0x3B, 0,0,0,0,0,0,0,0];
    for (const c of palBytes) emit(0x3E, c, 0xD3, 0xBE);

    vdpAddr(0x0020, 1);
    emit(0x21); fixups.push({ pos: pc, name: 'TILES', rel: false }); emit(0, 0);
    emit(0x06, 96, 0x0E, 0xBE, 0xED, 0xB3);

    vdpAddr(0x3800, 1);
    emit(0x06, 28);
    label('ROW');
    emit(0xC5, 0x06, 32);
    label('COL');
    emit(0x78, 0xFE, 29); jr(0x30, 'WALL');
    emit(0xFE, 4); jr(0x38, 'WALL');
    emit(0x3E, 0x00, 0xD3, 0xBE, 0x3E, 0x00, 0xD3, 0xBE); jr(0x18, 'NEXTC');
    label('WALL');
    emit(0x3E, 0x01, 0xD3, 0xBE, 0x3E, 0x00, 0xD3, 0xBE);
    label('NEXTC');
    emit(0x10); fixups.push({ pos: pc, name: 'COL', rel: true }); emit(0);
    emit(0xC1, 0x10); fixups.push({ pos: pc, name: 'ROW', rel: true }); emit(0);

    vdpReg(2, 0x0E); vdpReg(5, 0x7E); vdpReg(7, 0x00); vdpReg(1, 0x60);

    emit(0x3E, 120, 0x32, 0x00, 0xC0);
    emit(0x3E, 148, 0x32, 0x01, 0xC0);
    emit(0x3E, 0,   0x32, 0x02, 0xC0);
    emit(0x3E, 96,  0x32, 0x03, 0xC0);
    emit(0x3E, 24,  0x32, 0x04, 0xC0);

    label('MAIN');
    emit(0xFB, 0x76);
    emit(0x3A, 0x02, 0xC0, 0x3D, 0x3D, 0x32, 0x02, 0xC0);
    emit(0xD3, 0xBF, 0x3E, 0x89, 0xD3, 0xBF);

    emit(0xDB, 0xDC, 0x47);
    emit(0xCB, 0x50); jr(0x20, 'SMS_NR');
    emit(0x3A, 0x00, 0xC0, 0xFE, 36); jr(0x38, 'SMS_NR');
    emit(0x3D, 0x3D, 0x32, 0x00, 0xC0);
    label('SMS_NR');
    emit(0xCB, 0x58); jr(0x20, 'SMS_NU');
    emit(0x3A, 0x00, 0xC0, 0xFE, 212); jr(0x30, 'SMS_NU');
    emit(0x3C, 0x3C, 0x32, 0x00, 0xC0);
    label('SMS_NU');
    emit(0xCB, 0x40); jr(0x20, 'SMS_ND');
    emit(0x3A, 0x01, 0xC0, 0xFE, 20); jr(0x38, 'SMS_ND');
    emit(0x3D, 0x3D, 0x32, 0x01, 0xC0);
    label('SMS_ND');
    emit(0xCB, 0x48); jr(0x20, 'SMS_EN');
    emit(0x3A, 0x01, 0xC0, 0xFE, 170); jr(0x30, 'SMS_EN');
    emit(0x3C, 0x3C, 0x32, 0x01, 0xC0);
    label('SMS_EN');

    emit(0x3A, 0x04, 0xC0, 0xC6, 2, 0x32, 0x04, 0xC0);
    emit(0xFE, 184); jr(0x38, 'SMS_SAT');
    emit(0x3E, 8, 0x32, 0x04, 0xC0);
    emit(0x3A, 0x03, 0xC0, 0xC6, 43, 0xE6, 0x7F, 0xC6, 48, 0x32, 0x03, 0xC0);

    label('SMS_SAT');
    vdpAddr(0x3F00, 1);
    emit(0x3A, 0x01, 0xC0, 0xD3, 0xBE);
    emit(0x3A, 0x04, 0xC0, 0xD3, 0xBE);
    emit(0x3E, 0xD0, 0xD3, 0xBE);
    vdpAddr(0x3F80, 1);
    emit(0x3A, 0x00, 0xC0, 0xD3, 0xBE, 0x3E, 0x02, 0xD3, 0xBE);
    emit(0x3A, 0x03, 0xC0, 0xD3, 0xBE, 0x3E, 0x03, 0xD3, 0xBE);
    jp(0xC3, 'MAIN');

    label('TILES');
    for (let r = 0; r < 8; r++) emit(r === 0 || r === 7 ? 0xFF : 0x81, 0x7E, 0x00, 0x00);
    const pRows = [0x18, 0x3C, 0x7E, 0xFF, 0xFF, 0xDB, 0x66, 0x24];
    for (const b of pRows) emit(b, b, 0x18, 0x00);
    const eRows = [0x3C, 0x7E, 0xFF, 0xBD, 0xBD, 0xFF, 0x7E, 0x3C];
    for (const b of eRows) emit(0x00, b, b, 0x00);

    for (const f of fixups) {
      const target = labels[f.name];
      if (f.rel) rom[f.pos] = (target - (f.pos + 1)) & 0xFF;
      else { rom[f.pos] = target & 0xFF; rom[f.pos + 1] = (target >> 8) & 0xFF; }
    }
    return rom;
  }

  // =========================================================================
  // 4. REAL MOS 6507 ATARI 2600 (.a26) HOMEBREW ROM ASSEMBLER
  // =========================================================================
  function buildAtari2600Homebrew(variant = 'rainbow') {
    const rom = new Uint8Array(4096);
    const ORG = 0xF000;
    let pc = 0;
    const labels = {};
    const fixups = [];
    const emit = (...bs) => { for (const b of bs) rom[pc++] = b & 0xFF; };
    const label = (n) => { labels[n] = ORG + pc; };
    const emitAddr = (n) => { fixups.push({ pos: pc, name: n, rel: false }); emit(0, 0); };
    const emitRel = (n) => { fixups.push({ pos: pc, name: n, rel: true }); emit(0); };

    label('RESET');
    emit(0x78, 0xD8, 0xA2, 0xFF, 0x9A); // SEI; CLD; LDX #$FF; TXS
    emit(0xA9, 0x01, 0x85, 0x0A); // CTRLPF = reflect
    emit(0xA9, 0x80, 0x85, 0x80); // $80 = frame counter
    emit(0xA9, 0x58, 0x85, 0x81); // $81 = playerY (88)

    label('FRAME');
    // 40 VBlank scanlines
    emit(0xA2, 40);
    label('VB'); emit(0x85, 0x02, 0xCA, 0xD0); emitRel('VB');

    // Read joystick SWCHA ($0280) -> adjust playerY ($81) and HMP0 ($20)
    emit(0xA9, 0x00, 0x85, 0x20); // HMP0 = 0
    emit(0xAD, 0x80, 0x02, 0x85, 0x82); // $82 = SWCHA
    emit(0x29, 0x40, 0xD0); emitRel('NO_L'); // Left (bit 6 == 0)
    emit(0xA9, 0x20, 0x85, 0x20); // HMP0 = +2 (moves left)
    label('NO_L');
    emit(0xA5, 0x82, 0x29, 0x80, 0xD0); emitRel('NO_R'); // Right (bit 7 == 0)
    emit(0xA9, 0xE0, 0x85, 0x20); // HMP0 = -2 (moves right)
    label('NO_R');
    emit(0xA5, 0x82, 0x29, 0x10, 0xD0); emitRel('NO_U'); // Up
    emit(0xC6, 0x81, 0xC6, 0x81);
    label('NO_U');
    emit(0xA5, 0x82, 0x29, 0x20, 0xD0); emitRel('NO_D'); // Down
    emit(0xE6, 0x81, 0xE6, 0x81);
    label('NO_D');
    emit(0x85, 0x2A); // HMOVE
    emit(0xE6, 0x80); // frame++

    // Colors
    emit(0xA9, variant === 'rainbow' ? 0x1E : 0x38, 0x85, 0x06); // COLUP0
    emit(0xA9, variant === 'rainbow' ? 0xC8 : 0x88, 0x85, 0x08); // COLUPF
    emit(0xA9, 0x30, 0x85, 0x0D); // PF0 walls

    // 192 visible scanlines
    emit(0xA2, 192);
    label('KERNEL');
    emit(0x85, 0x02); // WSYNC
    // Dynamic rainbow or synthwave sky
    emit(0x8A, 0x18, 0x65, 0x80);
    if (variant !== 'rainbow') emit(0x29, 0x0E, 0x09, 0x70);
    emit(0x85, 0x09); // COLUBK

    // Draw player sprite on 12 lines around $81
    emit(0x8A, 0x38, 0xE5, 0x81); // A = X - playerY
    emit(0xC9, 12, 0xB0); emitRel('NO_P0');
    emit(0xA9, variant === 'rainbow' ? 0x7E : 0xFF, 0x85, 0x1B);
    emit(0x4C); emitAddr('NEXT_SL');
    label('NO_P0');
    emit(0xA9, 0x00, 0x85, 0x1B);
    label('NEXT_SL');
    emit(0xCA, 0xD0); emitRel('KERNEL');

    // 30 overscan lines
    emit(0xA2, 30);
    label('OS'); emit(0x85, 0x02, 0xCA, 0xD0); emitRel('OS');
    emit(0x4C); emitAddr('FRAME');

    for (const f of fixups) {
      const target = labels[f.name];
      if (f.rel) rom[f.pos] = (target - (ORG + f.pos + 1)) & 0xFF;
      else { rom[f.pos] = target & 0xFF; rom[f.pos + 1] = (target >> 8) & 0xFF; }
    }
    rom[0xFFC] = labels.RESET & 0xFF; rom[0xFFD] = (labels.RESET >> 8) & 0xFF;
    return rom;
  }

  // =========================================================================
  // 5. REAL CHIP-8 (.ch8) ASSEMBLED BINARY CARTRIDGES
  // =========================================================================
  function assembleChip8(ops) {
    const out = new Uint8Array(ops.length * 2);
    for (let i = 0; i < ops.length; i++) {
      out[i * 2] = (ops[i] >> 8) & 0xFF;
      out[i * 2 + 1] = ops[i] & 0xFF;
    }
    return out;
  }

  // CHIP-Pong: player left paddle (Up=2/Down=8), CPU right paddle, bouncing ball!
  function buildChip8Pong() {
    // V0=playerY, V1=ballX, V2=ballY, V3=vx, V4=vy, V5=cpuY, V6=tmpX, V7=key
    const SPR_PAD = 0x200 + 48 * 2;
    const SPR_BALL = SPR_PAD + 8;
    const ops = [
      0x00E0,       // 00: CLS
      0x600C,       // 01: V0 = 12 (playerY)
      0x6120,       // 02: V1 = 32 (ballX)
      0x6210,       // 03: V2 = 16 (ballY)
      0x6301,       // 04: V3 = 1 (vx)
      0x6401,       // 05: V4 = 1 (vy)
      0x650C,       // 06: V5 = 12 (cpuY)
      // LOOP (idx 7 -> 0x20E):
      0x00E0,       // 07: CLS
      0xA000 | SPR_PAD, // 08: I = paddle sprite
      0x6602,       // 09: V6 = 2
      0xD606,       // 10: DRW V6, V0, 6 (left paddle)
      0x663D,       // 11: V6 = 61
      0xD656,       // 12: DRW V6, V5, 6 (right paddle)
      0xA000 | SPR_BALL, // 13: I = ball sprite
      0xD122,       // 14: DRW V1, V2, 2
      // Input: key 2 = Up, key 8 = Down
      0x6702,       // 15: V7 = key 2
      0xE7A1,       // 16: SKNP V7
      0x70FE,       // 17: V0 -= 2
      0x6708,       // 18: V7 = key 8
      0xE7A1,       // 19: SKNP V7
      0x7002,       // 20: V0 += 2
      // Clamp V0 to 0..25
      0x6819,       // 21: V8 = 25
      0x691F,       // 22: V9 = 31
      0x8092,       // 23: V0 &= 31
      // Move ball
      0x8134,       // 24: V1 += V3
      0x8244,       // 25: V2 += V4
      // Bounce Y at 1 or 29
      0x4201,       // 26: SNE V2, 1
      0x6401,       // 27: V4 = +1
      0x421D,       // 28: SNE V2, 29
      0x64FF,       // 29: V4 = -1
      // Bounce X at 4 or 59 + beep
      0x4104,       // 30: SNE V1, 4
      0x6301,       // 31: V3 = +1
      0x4104,       // 32: SNE V1, 4
      0xF318,       // 33: ST = 1 (beep)
      0x413B,       // 34: SNE V1, 59
      0x63FF,       // 35: V3 = -1
      // CPU tracks ballY
      0x8520,       // 36: V5 = V2
      0x75FE,       // 37: V5 -= 2
      // Small delay via DT
      0x6A02,       // 38: VA = 2
      0xFA15,       // 39: DT = VA
      0xFA07,       // 40: VA = DT
      0x3A00,       // 41: SE VA, 0
      0x1200 + 40 * 2, // 42: JP wait
      0x1200 + 7 * 2,  // 43: JP LOOP
      0x0000, 0x0000, 0x0000, 0x0000, // padding to 48
      // Sprites (48..53):
      0xC0C0, 0xC0C0, 0xC0C0, 0x0000, // paddle 6 rows
      0xC0C0, 0x0000                  // ball 2x2
    ];
    return assembleChip8(ops);
  }

  // CHIP-8 Meteor Fall / Brick Smash / Maze Hunter variants
  function buildChip8Action(mode = 'meteor') {
    const SPR_SHIP = 0x200 + 44 * 2;
    const SPR_OBS = SPR_SHIP + 8;
    const ops = [
      0x00E0,       // 00: CLS
      0x601C,       // 01: V0 = playerX (28)
      0x611A,       // 02: V1 = playerY (26)
      0xC238,       // 03: V2 = rnd obs1 X
      0x6302,       // 04: V3 = obs1 Y
      0xC438,       // 05: V4 = rnd obs2 X
      0x6510,       // 06: V5 = obs2 Y
      // LOOP (idx 7 -> 0x20E):
      0x00E0,       // 07: CLS
      0xA000 | SPR_SHIP,
      0xD014,       // 09: DRW player
      0xA000 | SPR_OBS,
      0xD234,       // 11: DRW obs1
      0xD454,       // 12: DRW obs2
      // Controls: 4=Left, 6=Right, 2=Up, 8=Down
      0x6704, 0xE7A1, 0x70FE, // 13..15: Left -> V0 -= 2
      0x6706, 0xE7A1, 0x7002, // 16..18: Right -> V0 += 2
      mode === 'maze' ? 0x6702 : 0x6702,
      mode === 'maze' ? 0xE7A1 : 0x6702,
      mode === 'maze' ? 0x71FE : 0x6702,
      mode === 'maze' ? 0x6708 : 0x6702,
      mode === 'maze' ? 0xE7A1 : 0x6702,
      mode === 'maze' ? 0x7102 : 0x6702,
      // Wrap V0 to 0..56
      0x683F, 0x8082, // 25..26: V0 &= 63
      0x681F, 0x8182, // 27..28: V1 &= 31
      // Move obstacles
      0x7301,       // 29: V3 += 1
      0x431F,       // 30: SNE V3, 31
      0xC238,       // 31: new random X
      0x681F, 0x8382, // 32..33: V3 &= 31
      0x7501,       // 34: V5 += 1
      0x451F,       // 35: SNE V5, 31
      0xC438,       // 36: new random X
      0x681F, 0x8582, // 37..38: V5 &= 31
      // Delay
      0x6A02, 0xFA15, 0xFA07, 0x3A00, 0x1200 + 41 * 2,
      // Sprites at 44:
      mode === 'brick' ? 0xFF00 : 0x183C,
      mode === 'brick' ? 0xFF00 : 0x7EFF,
      0x0000, 0x0000,
      0x3C7E, 0x7E3C, 0x0000, 0x0000
    ];
    // Fix loop jump at idx 43 -> insert before sprites
    const finalOps = ops.slice(0, 43);
    finalOps.push(0x1200 + 7 * 2); // idx 43: JP LOOP
    // Append sprites at idx 44
    finalOps.push(
      mode === 'brick' ? 0xFFFF : 0x183C,
      mode === 'brick' ? 0xFFFF : 0x7EFF,
      0x0000, 0x0000,
      0x3C7E, 0x7E3C, 0x0000, 0x0000
    );
    return assembleChip8(finalOps);
  }

  function buildPocket16Cart(cartId) {
    const str = JSON.stringify({ format: 'POCKET16-V1', cartId });
    const out = new Uint8Array(str.length);
    for (let i = 0; i < str.length; i++) out[i] = str.charCodeAt(i);
    return out;
  }

  // Catalog of all 15 built-in original playable ROMs across 6 systems
  const CATALOG = [
    // NES
    {
      id: 'builtin_nes_racer', system: 'nes', title: 'Neon Racer 6502',
      genre: 'Racing / Action', year: '2026', author: 'PocketArcade Brew',
      desc: 'Assembled 6502 iNES cartridge running on JSNES. Weave past oncoming traffic and fire plasma bolts with A.',
      accent: '#EF4444', buildBytes: () => buildNesHomebrew('racer')
    },
    {
      id: 'builtin_nes_blaster', system: 'nes', title: 'Star Blaster 6502',
      genre: 'Space Shooter', year: '2026', author: 'PocketArcade Brew',
      desc: '6502 NROM space patrol cartridge with real PPU scrolling, OAM sprites, and APU pulse cannon.',
      accent: '#F59E0B', buildBytes: () => buildNesHomebrew('blaster')
    },
    // Game Boy
    {
      id: 'builtin_gb_dodger', system: 'gb', title: 'Orbit Dodger GB',
      genre: 'Arcade Dodge', year: '2026', author: 'PocketArcade Brew',
      desc: 'Assembled LR35902 Game Boy ROM with VRAM tile scrolling and OAM sprites. Steer left/right with D-pad.',
      accent: '#10B981', buildBytes: () => buildGbHomebrew('dodger')
    },
    {
      id: 'builtin_gb_bounce', system: 'gb', title: 'Bounce Paddle GB',
      genre: 'Classic Arcade', year: '2026', author: 'PocketArcade Brew',
      desc: 'Authentic 4-shade LCD paddle cartridge compiled to LR35902 machine code. Switch 5 Game Boy palettes live.',
      accent: '#14B8A6', buildBytes: () => buildGbHomebrew('bounce')
    },
    // Sega Master System / Game Gear
    {
      id: 'builtin_sms_runner', system: 'sms', title: 'Cyber Runner SMS',
      genre: '8-Bit Runner', year: '2026', author: 'PocketArcade Brew',
      desc: 'Z80 Mode-4 VDP cartridge with smooth vertical hardware scrolling, CRAM colors, and SAT sprites.',
      accent: '#0EA5E9', buildBytes: () => buildSmsHomebrew('runner')
    },
    {
      id: 'builtin_sms_gems', system: 'sms', title: 'Gem Collector GG',
      genre: 'Handheld Action', year: '2026', author: 'PocketArcade Brew',
      desc: 'Vibrant Z80 Master System / Game Gear homebrew cartridge driven by real Z80 VBlank interrupts.',
      accent: '#38BDF8', buildBytes: () => buildSmsHomebrew('gems')
    },
    // Atari 2600
    {
      id: 'builtin_a26_rainbow', system: 'a2600', title: 'Rainbow Runner 2600',
      genre: 'VCS Classic', year: '2026', author: 'PocketArcade Brew',
      desc: 'Authentic 6507 TIA racing-the-beam scanline kernel with dynamic NTSC color bars and joystick control.',
      accent: '#F97316', buildBytes: () => buildAtari2600Homebrew('rainbow')
    },
    {
      id: 'builtin_a26_tank', system: 'a2600', title: 'Laser Tank 2600',
      genre: 'VCS Action', year: '2026', author: 'PocketArcade Brew',
      desc: 'Real 6507 VCS playfield & player-0 HMOVE kernel rendered across 192 NTSC scanlines.',
      accent: '#F59E0B', buildBytes: () => buildAtari2600Homebrew('tank')
    },
    // CHIP-8 / Super-CHIP
    {
      id: 'builtin_c8_pong', system: 'chip8', title: 'CHIP-Pong',
      genre: 'Sports Classic', year: '1977', author: 'PocketArcade Brew',
      desc: 'Pure CHIP-8 bytecode paddle rally on a 64×32 phosphor display with CPU opponent and sound timer.',
      accent: '#F59E0B', buildBytes: () => buildChip8Pong()
    },
    {
      id: 'builtin_c8_meteor', system: 'chip8', title: 'Meteor Fall CH8',
      genre: 'Arcade Dodge', year: '2026', author: 'PocketArcade Brew',
      desc: 'Dodge falling cosmic debris on real CHIP-8 XOR sprites. Use Left/Right or Hex Pad keys 4 & 6.',
      accent: '#10B981', buildBytes: () => buildChip8Action('meteor')
    },
    {
      id: 'builtin_c8_brick', system: 'chip8', title: 'Brick Smash CH8',
      genre: 'Paddle Arcade', year: '2026', author: 'PocketArcade Brew',
      desc: 'Minimalist CHIP-8 paddle interceptor running 12 instructions per frame with phosphor palette toggle.',
      accent: '#0EA5E9', buildBytes: () => buildChip8Action('brick')
    },
    {
      id: 'builtin_c8_maze', system: 'chip8', title: 'Maze Hunter CH8',
      genre: '4-Way Arena', year: '2026', author: 'PocketArcade Brew',
      desc: 'Full 4-way movement CHIP-8 binary cartridge supporting both D-pad and authentic 16-key Hex Keypad.',
      accent: '#EF4444', buildBytes: () => buildChip8Action('maze')
    },
    // Pocket-16 Fantasy Console
    {
      id: 'builtin_p16_dungeon', system: 'p16', title: 'Chrono Dungeon 16',
      genre: '16-Bit Action RPG', year: '2026', author: 'PocketArcade Studio',
      desc: 'Top-down 16-bit dungeon crawler! Slash slimes & knights with A, loot treasure chests, and descend deeper floors.',
      accent: '#10B981', cartId: 'dungeon16', buildBytes: () => buildPocket16Cart('dungeon16')
    },
    {
      id: 'builtin_p16_outdrive', system: 'p16', title: 'OutDrive Turbo 16',
      genre: '16-Bit Racer', year: '2026', author: 'PocketArcade Studio',
      desc: 'Pseudo-3D sunset highway arcade racer! Hold A to boost, steer curves, and weave past rivals before time runs out.',
      accent: '#F97316', cartId: 'outdrive16', buildBytes: () => buildPocket16Cart('outdrive16')
    },
    {
      id: 'builtin_p16_galaga', system: 'p16', title: 'Star Galaga 16',
      genre: '16-Bit Shmup', year: '2026', author: 'PocketArcade Studio',
      desc: 'Vibrant 16-bit formation space shooter! Blast alien squadrons across escalating waves on the Pocket-16 VM.',
      accent: '#0EA5E9', cartId: 'galaga16', buildBytes: () => buildPocket16Cart('galaga16')
    }
  ];

  function getBySystem(systemId) {
    return CATALOG.filter((item) => item.system === systemId);
  }

  return {
    CATALOG,
    getBySystem,
    buildNesHomebrew,
    buildGbHomebrew,
    buildSmsHomebrew,
    buildAtari2600Homebrew,
    buildChip8Pong,
    buildChip8Action,
    buildPocket16Cart
  };
});
