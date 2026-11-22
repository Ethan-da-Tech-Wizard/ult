# The Sacred Tech (ult)

[![CI](https://github.com/Ethan-da-Tech-Wizard/ult/actions/workflows/ci.yml/badge.svg)](https://github.com/Ethan-da-Tech-Wizard/ult/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Engine: Canvas 2D + WebAudio](https://img.shields.io/badge/Engine-Canvas%202D%20%2B%20WebAudio-orange.svg)](#architecture)
[![Sandbox: Sovereign & Controlled](https://img.shields.io/badge/Sandbox-Sovereign%20%26%20Isolated-green.svg)](#sovereign-sandbox--service-control)

> **"The Source Code is the Realm; Your Commands are the Spells."**

**The Sacred Tech** is an authentic 8-bit retro JRPG celebrating computer science, operating systems internals, networking protocols, and systems administration. Players journey through the digital realm as a party of system processes, casting Shell, SQL, and HolyC spells to restore balance to the corrupted kernel.

---

## ⚡ Quickstart: 1-Click Launch & Auto-Shutdown

> Complete instructions and controls reference: **[HOW_TO_PLAY.md](HOW_TO_PLAY.md)**

### Option A: Double-Click (macOS)
Double-click **`Play_The_Sacred_Tech.command`** in Finder. It launches the local server, opens your browser to `http://127.0.0.1:8000`, and cleanly shuts down the server as soon as you close the terminal window or press `Ctrl + C`.

### Option B: From the Terminal
```bash
./play.sh
```
- Starts the game server.
- Opens your default browser automatically.
- Press **`Ctrl + C`** when done; the server shuts down cleanly and frees the port.

---

## 🗡️ Features & Game Mechanics

### 1. Authentic 8-Bit Turn-Based Combat (NES-Style)
- **Mathematical Integrity:** Pure cleanroom mathematical implementation inspired by the golden era of 8-bit turn-based JRPGs. 0 proprietary assets, names, or code from commercial publishers.
- **Party Dynamics:** 4-member party operating in dynamic speed-based initiative order.
- **Integer Combat Formulas:** Deterministic damage calculation with hit percentage checks, critical hit chances, physical armor absorption, front/back row damage mitigation, and element affinities (`weak` 150%, `resist` 50%, `immune` 0%).
- **Aptitude-Tiered Spell Charges:** Classic slot-based magic charges (Levels 1–8) with distinct class growth curves (`full`, `half`, `third`).
- **Deterministic Simulation:** Powered by a 32-bit `mulberry32` PRNG engine enabling repeatable replays, golden battle test vectors, and speedrun verification.

### 2. Challenge-as-Spell Casting Engine
- In-game terminal challenges (Linux bash commands, SQL relational queries, and systems programming) directly fuel combat abilities.
- **Casting Quality Multiplier ($q$):**
  - **$q = 100$ (Flawless Invocation):** Full spell damage and status affliction.
  - **$q < 100$ (Degraded Cast):** Partial potency on edge cases or slow execution.
  - **$q = 0$ (Spell Fizzle):** Syntax or runtime errors cause spells to misfire.

### 3. Audio & Visual Authenticity
- **WebAudio Chiptune Engine:** Zero external audio sample files. All background tracks, fanfares, and sound effects are generated in real-time via Web Audio API oscillators (square wave, triangle wave, and white noise bursts).
- **Pixel-Perfect Canvas 2D:** Internal integer coordinate buffer with `image-rendering: pixelated` scaling. Zero subpixel float jitter.

### 4. In-Game 3D DOOM Arcade Cabinet (1993 id Software)
- Located at coordinate `(9, 3)` in Outpost Zero.
- Full 320x200 software raycasting engine with textured E1M1 walls, sliding blast doors, shotgun/pistol weapon cycling, explosive toxic barrels, demon imps, and reactive status bar HUD.
- Features dedicated unhijacked escape controls (`ESC` or `[◀ Leave Arcade]`) returning the player cleanly to town.

### 5. Authentic TempleOS V5.03 & 3D Flight Simulator (Talons.HC)
- Dedicated 640x480 16-color VGA desktop (`client/templeos.html`) and in-engine workspace tab (Alt+7).
- Live HolyC single-pass JIT compiler, 3D vector mountain wireframe flight simulator, and GodWord oracle.
- **4-Step Fullscreen Safety Confirmation Gate & 4-Key Emergency Escape Chord:**
  - Before entering fullscreen hardware capture, players pass through a 4-step wizard and confirm they have logged the universal emergency escape chord:
    $$\mathbf{Ctrl + Alt + Shift + Esc} \quad \text{or} \quad \mathbf{Ctrl + Alt + Shift + Q}$$
  - Zero key collision with TempleOS hotkeys (`F1-F12`, `ESC`, `Ctrl+Alt+C`).

### 6. In-Browser Pixel Art Sprite Studio & Archetype Synthesis
- Accessible anytime via **Alt+0** or the top navigation bar.
- 32x32 canvas, DawnBringer 32 (DB32) harmonized palette, procedural archetype randomizer, 4-direction walk cycle synthesis, and live injection into active party heroes.

---

## 📚 Technical Documentation & Manuals

- [Visual Playbook & Walkthrough](docs/VISUAL_PLAYBOOK.md) — Comprehensive visual system verification and reproduction guide.
- [TempleOS Emulation & Licensing Architecture](docs/TEMPLEOS_EMULATION.md) — Ring-0 memory model, QEMU/Aiwnios tooling, and open-source licensing matrix.
- [Pixel Art Sprite Engine & Studio Guide](docs/SPRITE_ENGINE.md) — DB32 palette, archetype synthesis, and walk-cycle rasterization.
- [Asset Credits & Intellectual Property](docs/ASSET_CREDITS.md) — Licensing provenance and public domain declarations.

---

## 🛡️ Sovereign Sandbox & Service Control

For advanced in-game systems programming challenges involving HolyC and TempleOS:
- **Default OFF:** Sandboxed runners and VM bridges are disabled by default and require explicit local authorization.
- **Network Containment:** Strictly bound to loopback `127.0.0.1:7421`. Child processes run with `PrivateNetwork=yes` / `deny network*`.
- **System Service Units:**
  - **Linux:** `/etc/systemd/system/ult-holyc-runner.service` (`ConditionPathExists=!/var/lib/ult/STOP`, `CPUQuota=50%`, `MemoryMax=256M`, `TasksMax=64`, `ProtectSystem=strict`, `NoNewPrivileges=yes`).
  - **macOS:** `~/Library/LaunchAgents/org.twu.ult.holyc.plist` (monitors `~/.ult/STOP`, process and CPU limits).
- **Offline Break-Glass Rollback Protocol:**
  ```bash
  # Instantly engages STOP latch, terminates runners, unloads services:
  ./setup/service/ult_holyc_ctl.sh breakglass
  ```

---

## 🚀 Quickstart

### Instant Play / Local Server
To launch the game server and open the browser viewport:
```bash
./launch.sh
```
*Note: If `fastapi` and `uvicorn` are not present, `launch.sh` automatically starts a zero-dependency local web server so the full game client, audio, dialogue, and canvas maps can be explored immediately.*

### Running the Test Suites
Run all Python unit tests, the golden battle verifier, simulation playthroughs, and headless JavaScript test harnesses:
```bash
./launch.sh --test
```

---

## 📂 Repository Layout

```
.
├── client/                 # Browser JRPG viewport (HTML5 Canvas 2D, WebAudio synth, UI)
├── data/                   # Authored game data (classes, monsters, skills, items, shops, Tiled maps)
│   ├── maps/               # Tiled JSON maps (.tmj) and tilesets (.tsj)
│   ├── schemas/            # JSON Schema definitions for game content
│   └── golden_battle_001.* # Bit-for-bit deterministic battle reference spec and log
├── docs/                   # Specifications, architecture decisions, and audit reports
│   └── ASSET_CREDITS.md    # Intellectual property, provenance, and license documentation
├── engine/                 # Deterministic RPG combat, party, and challenge-spell bridge
│   ├── rpg_engine.py       # Turn-based combat, stat growth, XP curve, and town systems
│   └── challenge_spell_bridge.py # Challenge evaluation to spell potency bridge
├── launch.sh               # Master smart launcher and test orchestrator
├── server/                 # FastAPI local backend & sandbox communication bridges
├── setup/                  # Service configurations, installer scripts, and break-glass tools
│   └── service/            # systemd and launchd service units + ult_holyc_ctl.sh
└── tests/                  # Headless Python and Node.js test harnesses
```

---

## 📜 Credits & License

- **Engine & Application Code:** Licensed under the [MIT License](LICENSE).
- **Cleanroom Implementation:** All game mechanics and mathematical balance models are original creations.
- **Public Domain Tribute:** TempleOS and HolyC are public domain works created by Terry A. Davis (1969–2018).
- For complete licensing details and asset attributions, see [docs/ASSET_CREDITS.md](docs/ASSET_CREDITS.md).
