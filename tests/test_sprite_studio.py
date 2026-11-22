# ==============================================================================
# Test: test_sprite_studio.py
# Purpose: Python unittest harness verifying Sprite Studio files, documentation,
#          and execution of node tests/test_sprite_studio.js.
# ==============================================================================

import os
import subprocess
import unittest

REPO_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))

class TestSpriteStudioSuite(unittest.TestCase):
    def test_sprite_studio_js_exists(self):
        studio_path = os.path.join(REPO_DIR, "client", "sprite_studio.js")
        self.assertTrue(os.path.exists(studio_path), "client/sprite_studio.js must exist")
        with open(studio_path, "r", encoding="utf-8") as f:
            content = f.read()
        self.assertIn("DB32_PALETTE", content)
        self.assertIn("ARCHETYPES", content)
        self.assertIn("generateWalkCycleFrames", content)
        self.assertIn("SpriteStudio", content)

    def test_sprite_engine_docs_exist(self):
        doc_path = os.path.join(REPO_DIR, "docs", "SPRITE_ENGINE.md")
        self.assertTrue(os.path.exists(doc_path), "docs/SPRITE_ENGINE.md must exist")
        with open(doc_path, "r", encoding="utf-8") as f:
            content = f.read()
        self.assertIn("DawnBringer 32", content)
        self.assertIn("Walk Cycle Synthesis", content)
        self.assertIn("Procedural Archetype Generator", content)
        self.assertIn("Apply to Lead Party Member", content)

    def test_node_test_sprite_studio_passes(self):
        test_script = os.path.join(REPO_DIR, "tests", "test_sprite_studio.js")
        res = subprocess.run(["node", test_script], capture_output=True, text=True)
        self.assertEqual(res.returncode, 0, f"node test_sprite_studio.js failed:\n{res.stdout}\n{res.stderr}")
        self.assertIn("ALL TESTS PASSED!", res.stdout)

if __name__ == "__main__":
    unittest.main()
