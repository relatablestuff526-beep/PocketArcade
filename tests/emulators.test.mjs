import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const RomVault = require('../www/js/emulators/rom-vault.js');
const BuiltinRoms = require('../www/js/emulators/builtin-roms.js');
const EmuNES = require('../www/js/emulators/cores/nes-core.js');
const EmuGB = require('../www/js/emulators/cores/gb-core.js');
const EmuSMS = require('../www/js/emulators/cores/sms-core.js');
const EmuA2600 = require('../www/js/emulators/cores/a2600-core.js');
const EmuCHIP8 = require('../www/js/emulators/cores/chip8-core.js');
const EmuPocket16 = require('../www/js/emulators/cores/pocket16-core.js');

function loadBrowserJsnes() {
  const code = fs.readFileSync(path.resolve('www/js/emulators/vendor/jsnes.min.js'), 'utf8');
  const ctx = vm.createContext({ console });
  ctx.window = ctx; ctx.globalThis = ctx; ctx.self = ctx;
  vm.runInContext(code, ctx);
  return ctx.jsnes;
}

function uniqueColors(arr) {
  const set = new Set();
  for (let i = 0; i < arr.length; i++) set.add(arr[i]);
  return set.size;
}

test('RomVault detects console extensions, cleans titles, and stores ROMs + save states', async () => {
  assert.equal(RomVault.detectSystemFromFilename('SuperMario.nes'), 'nes');
  assert.equal(RomVault.detectSystemFromFilename('Tetris.gb'), 'gb');
  assert.equal(RomVault.detectSystemFromFilename('ZeldaDX.gbc'), 'gb');
  assert.equal(RomVault.detectSystemFromFilename('Sonic.sms'), 'sms');
  assert.equal(RomVault.detectSystemFromFilename('Columns.gg'), 'sms');
  assert.equal(RomVault.detectSystemFromFilename('RiverRaid.a26'), 'a2600');
  assert.equal(RomVault.detectSystemFromFilename('Pong.ch8'), 'chip8');
  assert.equal(RomVault.cleanTitleFromFilename('my_cool-rom.nes'), 'my cool rom');

  const imported = await RomVault.importRom(new Uint8Array([1, 2, 3, 4]), 'Custom_Test.ch8');
  assert.equal(imported.system, 'chip8');
  assert.equal(imported.title, 'Custom Test');
  const list = await RomVault.listUserRoms('chip8');
  assert.ok(list.some((r) => r.id === imported.id));

  await RomVault.saveState(imported.id, 1, { pc: 0x220 });
  const loaded = await RomVault.loadState(imported.id, 1);
  assert.equal(loaded.data.pc, 0x220);

  await RomVault.deleteUserRom(imported.id);
});

test('NES No-JIT Core (JSNES 3.1) runs assembled 6502 homebrew ROMs with visible output and save states', () => {
  const jsnes = loadBrowserJsnes();
  for (const romEntry of BuiltinRoms.getBySystem('nes')) {
    const core = EmuNES.createCore({ jsnes });
    core.loadROM(romEntry.buildBytes());
    for (let i = 0; i < 20; i++) core.stepFrame();
    const colors = uniqueColors(core.getFramebuffer());
    assert.ok(colors >= 3, `${romEntry.title} should render >= 3 NES colors, got ${colors}`);

    const snap = core.saveState();
    core.setButton('right', true);
    core.setButton('a', true);
    for (let i = 0; i < 10; i++) core.stepFrame();
    assert.equal(core.loadState(snap), true);

    const cheat = core.addCheat('SXIOPO');
    assert.equal(cheat.ok, true);
    core.clearCheats();
    core.destroy();
  }
});

test('Game Boy No-JIT Core (PocketGB LR35902) runs assembled .gb ROMs with visible output and save states', () => {
  for (const romEntry of BuiltinRoms.getBySystem('gb')) {
    const core = EmuGB.createCore();
    core.loadROM(romEntry.buildBytes());
    for (let i = 0; i < 15; i++) core.stepFrame();
    const shades = uniqueColors(core.getFramebuffer());
    assert.ok(shades >= 3, `${romEntry.title} should render >= 3 GB shades, got ${shades}`);

    const before = core.getFramebuffer().slice();
    const snap = core.saveState();
    core.setButton('left', true);
    for (let i = 0; i < 10; i++) core.stepFrame();
    const changed = core.getFramebuffer().some((v, idx) => v !== before[idx]);
    assert.equal(changed, true, `${romEntry.title} should animate/respond to input`);
    assert.equal(core.loadState(snap), true);
  }
});

test('Sega Master System No-JIT Core (PocketSMS Z80) runs assembled .sms ROMs with visible output and save states', () => {
  for (const romEntry of BuiltinRoms.getBySystem('sms')) {
    const core = EmuSMS.createCore();
    core.loadROM(romEntry.buildBytes());
    for (let i = 0; i < 15; i++) core.stepFrame();
    const colors = uniqueColors(core.getFramebuffer());
    assert.ok(colors >= 3, `${romEntry.title} should render >= 3 SMS colors, got ${colors}`);

    const snap = core.saveState();
    core.setButton('right', true);
    for (let i = 0; i < 8; i++) core.stepFrame();
    assert.equal(core.loadState(snap), true);
  }
});

test('Atari 2600 No-JIT Core (Pocket2600 6507) runs assembled .a26 ROMs with NTSC scanline graphics and save states', () => {
  for (const romEntry of BuiltinRoms.getBySystem('a2600')) {
    const core = EmuA2600.createCore();
    core.loadROM(romEntry.buildBytes());
    for (let i = 0; i < 12; i++) core.stepFrame();
    const colors = uniqueColors(core.getFramebuffer());
    assert.ok(colors >= 4, `${romEntry.title} should render >= 4 NTSC colors, got ${colors}`);

    const snap = core.saveState();
    core.setButton('up', true);
    for (let i = 0; i < 6; i++) core.stepFrame();
    assert.equal(core.loadState(snap), true);
  }
});

test('CHIP-8 No-JIT Core runs all 4 built-in .ch8 ROMs with active pixels and save states', () => {
  for (const romEntry of BuiltinRoms.getBySystem('chip8')) {
    const core = EmuCHIP8.createCore();
    core.loadROM(romEntry.buildBytes());
    for (let i = 0; i < 15; i++) core.stepFrame();
    const litPixels = core.getGfx().reduce((acc, v) => acc + (v ? 1 : 0), 0);
    assert.ok(litPixels >= 10, `${romEntry.title} should draw >= 10 pixels, got ${litPixels}`);

    const snap = core.saveState();
    core.setButton('right', true);
    for (let i = 0; i < 10; i++) core.stepFrame();
    assert.equal(core.loadState(snap), true);
  }
});

test('Pocket-16 Fantasy Console VM runs all 3 built-in 16-bit cartridges and save states', () => {
  for (const romEntry of BuiltinRoms.getBySystem('p16')) {
    const core = EmuPocket16.createCore();
    core.loadROM(romEntry.buildBytes(), { cartId: romEntry.cartId });
    core.setButton('right', true);
    core.setButton('a', true);
    for (let i = 0; i < 30; i++) core.stepFrame();
    const s = core.getState();
    assert.ok(s.tick >= 30);

    const savedTick = s.tick;
    const snap = core.saveState();
    for (let i = 0; i < 10; i++) core.stepFrame();
    assert.equal(core.loadState(snap), true);
    assert.equal(core.getState().tick, savedTick);
  }
});
