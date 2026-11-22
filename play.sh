#!/usr/bin/env bash
# ==============================================================================
# play.sh - One-Click Launcher for The Sacred Tech (ult)
#
# Starts the game server, opens your default browser automatically,
# and cleanly stops the server when you quit (Ctrl+C or close window).
# ==============================================================================
set -euo pipefail

PORT="${PORT:-8000}"
HOST="${HOST:-127.0.0.1}"
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${DIR}"

echo "=================================================================="
echo " 🗡️  The Sacred Tech: Chronicles of the Source Code"
echo "=================================================================="

SERVER_PID=""
cleanup() {
    echo ""
    echo "[*] Shutting down The Sacred Tech..."
    if [ -n "${SERVER_PID}" ] && kill -0 "${SERVER_PID}" 2>/dev/null; then
        kill "${SERVER_PID}" 2>/dev/null || true
        wait "${SERVER_PID}" 2>/dev/null || true
        echo "[*] Game server stopped."
    fi
    echo "[*] Goodbye, Tech Pilgrim."
    exit 0
}
trap cleanup EXIT INT TERM

# Check if something is already listening on PORT
if lsof -i ":${PORT}" -sTCP:LISTEN -t &>/dev/null; then
    EXISTING_PID="$(lsof -i ":${PORT}" -sTCP:LISTEN -t | head -n1)"
    echo "[*] Port ${PORT} already has a server running (PID: ${EXISTING_PID})."
    echo "[*] Opening http://${HOST}:${PORT} in your browser..."
    if [[ "$OSTYPE" == "darwin"* ]]; then
        open "http://${HOST}:${PORT}" 2>/dev/null || true
    elif command -v xdg-open &>/dev/null; then
        xdg-open "http://${HOST}:${PORT}" 2>/dev/null || true
    fi
    echo ""
    echo "=================================================================="
    echo " 🎮 The game is running at http://${HOST}:${PORT}"
    echo "    To stop the existing server, run: kill ${EXISTING_PID}"
    echo "=================================================================="
    exit 0
fi

# Start server
if command -v python3 &>/dev/null && python3 -c "import fastapi, uvicorn" 2>/dev/null; then
    echo "[*] Starting FastAPI Backend on http://${HOST}:${PORT} ..."
    python3 server/main.py &
    SERVER_PID=$!
else
    echo "[*] Starting game server on http://${HOST}:${PORT} ..."
    python3 -m http.server "${PORT}" --bind "${HOST}" --directory client &
    SERVER_PID=$!
fi

sleep 1

# Open browser
URL="http://${HOST}:${PORT}"
echo "[*] Opening ${URL} in your browser..."
if [[ "$OSTYPE" == "darwin"* ]]; then
    open "${URL}" 2>/dev/null || true
elif command -v xdg-open &>/dev/null; then
    xdg-open "${URL}" 2>/dev/null || true
fi

echo ""
echo "=================================================================="
echo " 🎮 The Sacred Tech is running at ${URL}"
echo ""
echo "    - Move: Arrow Keys or WASD"
echo "    - Interact: Spacebar, Enter, or E"
echo "    - DOOM Arcade: Click [🕹️ DOOM Arcade] or visit (9, 3)"
echo "    - TempleOS: Press Alt+7"
echo ""
echo " >> Press Ctrl+C in this terminal when you want to stop the game <<"
echo "=================================================================="

wait "${SERVER_PID}"
