#!/usr/bin/env bash
# ==============================================================================
# launch.sh - Master Launcher & Test Runner for The Sacred Tech (ult)
# ==============================================================================
set -euo pipefail

PORT="${PORT:-8000}"
HOST="${HOST:-127.0.0.1}"
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${DIR}"

echo "=================================================================="
echo " 🗡️  The Sacred Tech: Chronicles of the Source Code"
echo " 8-Bit Retro JRPG & Systems Engineering Adventure"
echo "=================================================================="

# Mode dispatch
MODE="${1:-serve}"

if [ "${MODE}" = "test" ] || [ "${MODE}" = "--test" ]; then
    echo "[*] Running Test Suites..."
    echo "--- 1. Python Unit Tests ---"
    python3 -m unittest discover tests -v
    echo "--- 2. TempleOS Image Honesty & Simulation Tests ---"
    python3 tests/test_build_templeos_img_honesty.py
    python3 tests/test_simulate_gameplay_isolation.py
    echo "--- 3. Client & Gameplay JS Harnesses ---"
    node tests/test_dungeon_portals.js
    node tests/test_play_jingle.js
    node tests/test_shell_client_token.js
    node tests/test_patrol_diagnostic.js
    node tests/test_holyc_interpreter.js
    node tests/test_game_readiness.js
    echo "=================================================================="
    echo "✅ All The Sacred Tech test suites passed cleanly!"
    echo "=================================================================="
    exit 0
fi

# Serve mode
if command -v python3 &>/dev/null && python3 -c "import fastapi, uvicorn" 2>/dev/null; then
    echo "[*] Starting FastAPI Backend & Game Client on http://${HOST}:${PORT} ..."
    exec python3 server/main.py
else
    echo "[!] FastAPI/uvicorn not detected in active Python environment."
    echo "[*] Starting zero-dependency client web server on http://${HOST}:${PORT} ..."
    echo "    (Explore 2D JRPG canvas viewport, audio, dialogue, and UI)"
    echo "    To run full Docker/PTY sandboxes, install: pip install -r requirements.txt"
    echo "=================================================================="
    exec python3 -m http.server "${PORT}" --bind "${HOST}" --directory client
fi
