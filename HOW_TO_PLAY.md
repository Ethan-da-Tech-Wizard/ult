# How to Play The Sacred Tech (ult)

Welcome to **The Sacred Tech: Chronicles of the Source Code**, an authentic 8-bit retro JRPG and systems engineering adventure.

---

## 🚀 1-Click Launch & Auto-Shutdown

You don't need any special commands or AI to run this game.

### On macOS (Double-Click):
1. Open this folder in Finder.
2. Double-click **`Play_The_Sacred_Tech.command`**.
3. It starts the local server and automatically opens the game in your browser!
4. **To stop the game:** Simply close the Terminal window or press `Ctrl + C`. The server terminates immediately and frees the port.

### From Any Terminal:
```bash
./play.sh
```
- Starts the server.
- Opens your browser to `http://127.0.0.1:8000`.
- When you press **`Ctrl + C`**, it cleanly shuts down the server.

---

## 🎮 How the Game Works

You play as the **Tech Pilgrim**, exploring the digital world of Outpost Zero and 22 outer biomes. Your mission is to restore open-source computing, compilers, and system sovereignty.

### Controls:
- **Move around:** Arrow Keys or `W` `A` `S` `D`
- **Talk / Inspect / Open Doors:** `Spacebar`, `Enter`, or `E`
- **Inventory & Character Stats:** Press `I`
- **Save & Heal:** Walk into the **Safe Haven Inn** in Outpost Zero and interact with the bonfire to save your game and fully restore party HP and MP.

---

## 🕹️ Authentic 1993 DOOM Retro Arcade
Located at coordinate `(9, 3)` in Outpost Zero (next to the fountain), or click the **`[🕹️ DOOM Arcade]`** button at the top of the screen:
- Runs the real id Software 1993 DOOM engine in WebAssembly with `doom1.wad`.
- **Move:** `WASD` or `Arrow Keys`
- **Shoot / Fire:** **Left Mouse Click**, `Ctrl`, or `F`
- **Open Doors / Flip Switches:** `Spacebar` or `E`
- **Pause / Unpause:** `P`
- **Exit back to Town:** Click `[◀ Leave Arcade]` or press `Shift + Esc`
- **Fullscreen Tab:** Click `[🖥️ Fullscreen Tab ↗]` for standalone full-window play.

---

## 💻 Engineering Workspaces (Alt Hotkeys)
Switch between engineering toolchains anytime:
- **`Alt + 1` Code Editor:** Write code solutions (Python, C, Bash) to solve chapter quests and unlock guarded gates.
- **`Alt + 2` Console:** Compile and view test execution output.
- **`Alt + 3` Chronicles:** View your quest tree and story progression across 22 biomes.
- **`Alt + 4` Codex:** Systems engineering reference manuals (POSIX, Linux kernel, networking).
- **`Alt + 5` Terminal:** Interactive shell prompt.
- **`Alt + 7` TempleOS:** Authentic HolyC desktop, 3D flight simulator, and GodWord oracle.
- **`Alt + 0` Sprite Studio:** 8-bit retro pixel sprite editor using the DawnBringer 32 (DB32) palette.

---

## 🛠️ Automated Testing
To verify all 32 unit and integration test suites:
```bash
./launch.sh --test
```
