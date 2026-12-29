# PocketArcade — 7-in-1 Offline iOS Arcade Suite

**PocketArcade** is a 100% offline iOS app (arm64 `.ipa` + Web build) packing **7 complete, distinct games** inside one tactile handheld-arcade hub — complete with unified Arcade Tickets, 21 unlockable Trophies, native iOS haptics, offline synthesized Web Audio SFX, and persistent local + native `UserDefaults` saving.

## Included Offline Games

1. **AstroTap** (*Clicker*) — Tap the cosmic reactor, charge up to 5× Fever Overdrive, unlock 8 upgrades with `1x/10x/MAX` bulk buying, earn offline energy, and trigger **Nova Prestige** for permanent Star Shards.
2. **HexaMerge 2048** (*Puzzle*) — Sleek 4×4 tile fusion with swipe gestures, on-screen D-pad, keyboard controls, 1-step Undo, and Endless mode past 2048.
3. **Prism Match** (*Puzzle*) — Addictive 10×10 polyomino block-blast grid with live placement previews, simultaneous row + column clears, and streak multipliers.
4. **StarViper** (*Shooter*) — 60fps HTML5 Canvas vertical space shooter with touch drag-to-fly, auto-fire, Spread/Shield/Heal/Bomb power-ups, Boss Dreadnought waves every 5 waves, and screen-clearing Nova Bombs.
5. **Orbit Miner** (*Idle*) — Watch autonomous mining fleets harvest orbiting asteroids on a live Canvas across 5 unlockable sectors (`Iron Belt` → `Singularity Core`) with up to 24 hours of offline mining yield.
6. **Bistro Tycoon** (*Tycoon*) — Build a 6-station food empire (`Espresso Cart` → `Skyline Bistro`), unlock milestone boosts, hire automated managers, trigger 2× VIP Rush, and expand into Global Franchises.
7. **Neon Reflex** (*Arcade Runner*) — Fast 3-lane highway dodge with shields, coin streams, and escalating speed.

## Download & Install the iOS `.ipa`

Download the latest unsigned arm64 **`PocketArcade.ipa`** from the **[GitHub Releases](https://github.com/relatablestuff526-beep/PocketArcade/releases)** page, then install it on your iPhone or iPad using:
- **AltStore / SideStore**
- **Sideloadly**
- **TrollStore** (on supported iOS versions)
- **Xcode** (sign with your Apple ID)

## Architecture

- **`www/`** — Zero-dependency, 100% offline game suite (HTML5 Canvas, Vanilla CSS, modular JS, procedural Web Audio API sound synthesis).
- **`ios/`** — Native Swift UIKit + `WKWebView` iOS wrapper using a custom offline `WKURLSchemeHandler` (`pocketarcade://app/`), native `UIImpactFeedbackGenerator` haptics bridge, `UserDefaults` save backup bridge, custom AppIcon set, and XCTest suite.
- **`tests/`** — Automated Node.js unit test suite covering the core engine and all 7 games.

## Local Development & Testing

```bash
# Run all unit tests
npm test

# Preview locally in a browser
npm run serve
```
