#!/usr/bin/env python3
"""Tests for HolyC / TempleOS service control, unit files, and break-glass semantics."""

import os
import plistlib
import subprocess
import tempfile
import unittest

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SERVICE_DIR = os.path.join(REPO_ROOT, "setup", "service")


class TestServiceUnits(unittest.TestCase):
    def test_systemd_unit_validity(self):
        service_file = os.path.join(SERVICE_DIR, "ult-holyc-runner.service")
        self.assertTrue(os.path.exists(service_file), "systemd service file must exist")

        with open(service_file, "r") as f:
            content = f.read()

        # Verify critical hardening directives
        self.assertIn("ConditionPathExists=!/var/lib/ult/STOP", content)
        self.assertIn("ConditionPathExists=/etc/ult/holyc.enabled", content)
        self.assertIn("IPAddressAllow=localhost", content)
        self.assertIn("IPAddressDeny=any", content)
        self.assertIn("MemoryMax=256M", content)
        self.assertIn("CPUQuota=50%", content)
        self.assertIn("TasksMax=64", content)
        self.assertIn("ProtectSystem=strict", content)
        self.assertIn("ProtectHome=yes", content)
        self.assertIn("NoNewPrivileges=yes", content)
        self.assertIn("PrivateTmp=yes", content)
        self.assertIn("127.0.0.1:7421", content)

    def test_launchd_plist_validity(self):
        plist_file = os.path.join(SERVICE_DIR, "org.twu.ult.holyc.plist")
        self.assertTrue(os.path.exists(plist_file), "launchd plist file must exist")

        with open(plist_file, "rb") as f:
            data = plistlib.load(f)

        self.assertEqual(data.get("Label"), "org.twu.ult.holyc")
        self.assertFalse(data.get("RunAtLoad"), "Must be default OFF (RunAtLoad=false)")
        self.assertEqual(data.get("ProgramArguments"), [
            "/opt/ult/bin/holyc_runner",
            "--listen",
            "127.0.0.1:7421"
        ])

        # Verify STOP latch monitoring
        keep_alive = data.get("KeepAlive", {})
        path_state = keep_alive.get("PathState", {})
        self.assertIn("~/.ult/STOP", path_state)
        self.assertFalse(path_state["~/.ult/STOP"])

        # Resource limits
        limits = data.get("HardResourceLimits", {})
        self.assertEqual(limits.get("NumberOfProcesses"), 64)
        self.assertEqual(limits.get("CPU"), 300)


class TestServiceControlScript(unittest.TestCase):
    def setUp(self):
        self.script = os.path.join(SERVICE_DIR, "ult_holyc_ctl.sh")
        self.assertTrue(os.path.exists(self.script), "Control script must exist")
        self.td = tempfile.TemporaryDirectory()
        self.stop_file = os.path.join(self.td.name, "STOP")
        self.enable_file = os.path.join(self.td.name, "holyc.enabled")
        self.env = dict(os.environ, ULT_STOP_FILE=self.stop_file, ULT_ENABLE_FILE=self.enable_file)

    def tearDown(self):
        self.td.cleanup()

    def test_status_default_disabled(self):
        res = subprocess.run([self.script, "status"], env=self.env, capture_output=True, text=True)
        self.assertEqual(res.returncode, 0)
        self.assertIn("STOP latch:", res.stdout)
        self.assertIn("CLEAN", res.stdout)
        self.assertIn("DISABLED", res.stdout)

    def test_enable_and_disable_lifecycle(self):
        # Enable
        res = subprocess.run([self.script, "enable"], env=self.env, capture_output=True, text=True)
        self.assertEqual(res.returncode, 0)
        self.assertTrue(os.path.exists(self.enable_file))

        # Status shows enabled
        res = subprocess.run([self.script, "status"], env=self.env, capture_output=True, text=True)
        self.assertIn("ENABLED", res.stdout)

        # Disable
        res = subprocess.run([self.script, "disable"], env=self.env, capture_output=True, text=True)
        self.assertEqual(res.returncode, 0)
        self.assertFalse(os.path.exists(self.enable_file))

    def test_breakglass_halts_and_latches(self):
        # Enable first
        subprocess.run([self.script, "enable"], env=self.env, check=True)
        self.assertTrue(os.path.exists(self.enable_file))

        # Trigger break-glass
        res = subprocess.run([self.script, "breakglass"], env=self.env, capture_output=True, text=True)
        self.assertEqual(res.returncode, 0)
        self.assertIn("INITIATING BREAK-GLASS PROTOCOL", res.stdout)

        # STOP latch must now be active and enabled file removed
        self.assertTrue(os.path.exists(self.stop_file), "STOP file must be created")
        self.assertFalse(os.path.exists(self.enable_file), "Enable flag must be removed")

        # Refuse enable when STOP latch is engaged
        res = subprocess.run([self.script, "enable"], env=self.env, capture_output=True, text=True)
        self.assertNotEqual(res.returncode, 0)
        self.assertIn("ERROR: STOP latch is active", res.stderr)

        # Reset latch
        res = subprocess.run([self.script, "reset-latch"], env=self.env, capture_output=True, text=True)
        self.assertEqual(res.returncode, 0)
        self.assertFalse(os.path.exists(self.stop_file))


if __name__ == "__main__":
    unittest.main()
