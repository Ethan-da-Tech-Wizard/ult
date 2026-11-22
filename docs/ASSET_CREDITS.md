# Asset & Intellectual Property Credits

## The Sacred Tech (ult)

This project strictly adheres to original implementation principles and software provenance standards:

### 1. Retro 8-Bit Mechanics
- **Design Philosophy:** Pure cleanroom mathematical implementation inspired by classic NES 8-bit turn-based JRPGs.
- **Copyright Integrity:** Zero proprietary code, character names, map data, scripts, or musical compositions from Square Enix or other commercial publishers are used. All formulas, classes, monsters, spell lists, and lore are original creations designed for computer science education.

### 2. TempleOS & HolyC
- **Provenance:** TempleOS and the HolyC programming language were created by Terry A. Davis (1969–2018) and explicitly dedicated to the public domain.
- **Museum & Sandbox Integration:** TempleOS downloads and reference distributions are verified cryptographically against dual-source mirrors (`templeos.org` and `archive.org`). All execution occurs inside an isolated, unprivileged local sandbox with strict resource limits and offline break-glass safeguards.

### 3. Audio & Synthesis
- **WebAudio Chiptune Engine:** All sound effects, battle fanfares, and dungeon music are generated in real-time via Web Audio API oscillators (square wave, triangle wave, noise bursts). No external sampled audio or copyrighted audio assets are shipped.

### 4. Visual & Map Design
- **Procedural 8x8 Sprites:** Hand-crafted bitmap matrices rendered dynamically on the integer Canvas 2D grid.
- **Tiled Map Format:** Open standard JSON (`.tmj`) and tileset (`.tsj`) structures compatible with open-source map editors.

### 5. Open Source Libraries & Licenses
- **Python Backend:** FastAPI (MIT), Uvicorn (BSD-3-Clause).
- **Web Client:** Vanilla HTML5 / Canvas 2D / WebAudio (zero external frontend runtime dependencies).
