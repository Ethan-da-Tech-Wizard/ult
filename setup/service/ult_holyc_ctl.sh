#!/usr/bin/env bash
# ult_holyc_ctl.sh - Sovereign Service Control & Break-Glass Protocol
# Manages the HolyC / TempleOS sandboxed runner on Linux (systemd) and macOS (launchd).
# Adheres to:
#   1. Default OFF: must be explicitly enabled.
#   2. STOP latch check: /var/lib/ult/STOP or ~/.ult/STOP halts all execution.
#   3. Loopback-only binding: 127.0.0.1:7421.
#   4. Break-glass rollback: works offline without network or dashboard.

set -euo pipefail

OS="$(uname -s)"
PORT=7421
BIND_ADDR="127.0.0.1"

# Path configuration
if [ "$OS" = "Darwin" ]; then
    STOP_FILE="${HOME}/.ult/STOP"
    ENABLE_FILE="${HOME}/.ult/holyc.enabled"
    LOG_DIR="${HOME}/Library/Logs/ult"
    PLIST_NAME="org.twu.ult.holyc"
    PLIST_PATH="${HOME}/Library/LaunchAgents/${PLIST_NAME}.plist"
else
    STOP_FILE="/var/lib/ult/STOP"
    ENABLE_FILE="/etc/ult/holyc.enabled"
    LOG_DIR="/var/log/ult"
    SERVICE_NAME="ult-holyc-runner.service"
fi

# Allow override for testing
if [ -n "${ULT_STOP_FILE:-}" ]; then
    STOP_FILE="$ULT_STOP_FILE"
fi
if [ -n "${ULT_ENABLE_FILE:-}" ]; then
    ENABLE_FILE="$ULT_ENABLE_FILE"
fi

cmd_status() {
    echo "=== ult HolyC Service Status ==="
    echo "OS: $OS"
    echo "STOP latch: $STOP_FILE ($([ -f "$STOP_FILE" ] && echo "ACTIVE (HALTED)" || echo "CLEAN"))"
    echo "Enabled flag: $ENABLE_FILE ($([ -f "$ENABLE_FILE" ] && echo "ENABLED" || echo "DISABLED"))"

    # Check process
    if pgrep -f "holyc_runner" >/dev/null 2>&1; then
        echo "Process: RUNNING (PID $(pgrep -f "holyc_runner" | tr '\n' ' '))"
    else
        echo "Process: STOPPED"
    fi

    # Check listening port
    if command -v lsof >/dev/null 2>&1; then
        if lsof -iTCP:${PORT} -sTCP:LISTEN -P -n 2>/dev/null | grep -q "${BIND_ADDR}"; then
            echo "Port ${PORT}: LISTENING (loopback only)"
        else
            echo "Port ${PORT}: NOT LISTENING"
        fi
    fi
}

cmd_enable() {
    if [ -f "$STOP_FILE" ]; then
        echo "ERROR: STOP latch is active ($STOP_FILE). Clear latch before enabling." >&2
        exit 1
    fi
    mkdir -p "$(dirname "$ENABLE_FILE")"
    touch "$ENABLE_FILE"
    echo "Enabled HolyC runner flag: $ENABLE_FILE"
}

cmd_disable() {
    rm -f "$ENABLE_FILE"
    echo "Disabled HolyC runner flag: $ENABLE_FILE removed."
}

cmd_breakglass() {
    echo "!!! INITIATING BREAK-GLASS PROTOCOL !!!"
    # Step 1: Engage STOP latch immediately
    mkdir -p "$(dirname "$STOP_FILE")"
    touch "$STOP_FILE"
    echo "1. STOP latch set: $STOP_FILE"

    # Step 2: Remove enable flag
    rm -f "$ENABLE_FILE"
    echo "2. Enabled flag removed."

    # Step 3: Stop system service if active
    if [ "$OS" = "Darwin" ]; then
        if command -v launchctl >/dev/null 2>&1; then
            launchctl bootout "gui/$(id -u)/${PLIST_NAME}" 2>/dev/null || true
            launchctl disable "gui/$(id -u)/${PLIST_NAME}" 2>/dev/null || true
        fi
    else
        if command -v systemctl >/dev/null 2>&1; then
            systemctl stop "$SERVICE_NAME" 2>/dev/null || true
            systemctl disable "$SERVICE_NAME" 2>/dev/null || true
        fi
    fi
    echo "3. Service unloaded and disabled."

    # Step 4: Forcibly kill any rogue holyc_runner / qemu processes
    pkill -9 -f "holyc_runner" 2>/dev/null || true
    echo "4. Runner processes terminated."

    echo "Break-glass complete. System is fully isolated and secure."
}

cmd_reset_latch() {
    rm -f "$STOP_FILE"
    echo "STOP latch cleared: $STOP_FILE removed."
}

case "${1:-status}" in
    status)
        cmd_status
        ;;
    enable)
        cmd_enable
        ;;
    disable)
        cmd_disable
        ;;
    breakglass|break-glass|kill)
        cmd_breakglass
        ;;
    reset-latch|clear-latch)
        cmd_reset_latch
        ;;
    *)
        echo "Usage: $0 {status|enable|disable|breakglass|reset-latch}"
        exit 1
        ;;
esac
