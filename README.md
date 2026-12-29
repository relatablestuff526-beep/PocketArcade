# PocketArcade v2.0 — Offline Arcade & No-JIT Emulation Lair

**PocketArcade 2.0** is a 100% offline iOS app (arm64 `.ipa` + Web) combining **7 complete arcade games** with a full **RetroBat-style Emulation Lair** featuring **6 pure-JavaScript, No-JIT emulator cores**, **15 built-in playable homebrew cartridges**, an offline **IndexedDB ROM Vault**, **3-slot Save States**, **CRT/LCD shaders**, **Game Genie cheats**, and **Multi-Touch + Bluetooth MFi Gamepad** support.

## Emulation Lair (RetroBat Dashboard • 100% No-JIT)

Works on stock sideloaded iOS with **zero JIT entitlements required**:

| System | Core (Pure-JS No-JIT) | Supported ROMs | Built-in Playable Homebrew |
| :--- | :--- | :--- | :--- |
| **NES / Famicom** | JSNES 3.1.0 (6502 + PPU + APU + Game Genie) | `.nes` | Neon Racer 6502, Star Blaster 6502 |
| **Game Boy / Color** | PocketGB (Sharp LR35902 + 5 LCD Palettes) | `.gb`, `.gbc` | Orbit Dodger GB, Bounce Paddle GB |
| **Pocket-16 Console** | Pocket-16 256×224 16-Bit Fantasy VM | `.p16` | Chrono Dungeon 16, OutDrive Turbo 16, Star Galaga 16 |
| **Master System / GG** | PocketSMS (Zilog Z80 + Mode-4 VDP) | `.sms`, `.gg` | Cyber Runner SMS, Gem Collector GG |
| **Atari 2600 VCS** | Pocket2600 (MOS 6507 + 128-color NTSC TIA) | `.a26`, `.bin` | Rainbow Runner 2600, Laser Tank 2600 |
| **CHIP-8 / Super-CHIP** | PocketCHIP8 (COSMAC VM + 16-Key Hex Pad) | `.ch8`, `.c8`, `.sc8` | CHIP-Pong, Meteor Fall, Brick Smash, Maze Hunter |

### Lair Features
- **RetroBat-Style Interface**: Swipeable System Carousel with custom console vector art, Grid/List library switcher, Search, Favorites, Recent Games, and Selected Game Inspector.
- **Offline ROM Vault**: Import your own legally owned ROM files directly from the iPhone Files app into persistent local IndexedDB storage.
- **Play Session Tools**: 3 Save State slots per game, 2× Fast-Forward, CRT Scanlines / LCD Dot Grid / Crisp Pixel display filters, Game Boy & CHIP-8 live palette cycling, NES Game Genie cheat drawer, Turbo A, and Bluetooth Xbox/PlayStation/Backbone/MFi controller support.

## 7 Built-in Offline Arcade Games

1. **AstroTap** (*Clicker*) — 5× Fever Overdrive, 8 upgrades, Nova Prestige & offline yield.
2. **HexaMerge 2048** (*Puzzle*) — 4×4 sliding fusion with Undo & Endless mode.
3. **Prism Match** (*Puzzle*) — 10×10 block-blast polyominoes with multi-line combos.
4. **StarViper** (*Shooter*) — 60fps space shooter with bosses, power-ups & Nova Bombs.
5. **Orbit Miner** (*Idle*) — Live canvas mining fleet across 5 sectors with 24h offline yield.
6. **Bistro Tycoon** (*Tycoon*) — 6 street-food stations, managers, VIP Rush & Franchises.
7. **Neon Reflex** (*Arcade*) — High-speed 3-lane highway dodge.

## Download & Install the iOS `.ipa`

Download **`PocketArcade-v2.0.0.ipa`** from the **[GitHub Releases](https://github.com/relatablestuff526-beep/PocketArcade/releases)** page and sideload via **AltStore**, **SideStore**, **Sideloadly**, **TrollStore**, or **Xcode**.

## Local Development & Testing

```bash
npm test      # Run all 23 unit & emulator core tests
npm run serve # Preview locally at http://localhost:8080
```
