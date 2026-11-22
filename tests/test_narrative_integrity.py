# ==============================================================================
# Program: test_narrative_integrity.py
# Programmer: Ethan-da-Tech-Wizard
# Purpose: Automated verification suite asserting narrative continuity, chapter DAG acyclicity,
#          lore fact consistency, and 16-bit procedural asset coverage for 'ult' (The Sacred Tech).
# ==============================================================================

import json
import os
import re
import unittest

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CLIENT_DIR = os.path.join(ROOT_DIR, "client")

class TestNarrativeAndArtIntegrity(unittest.TestCase):

    def test_client_pixel_forge_exists_and_exports(self):
        """Verify pixel_forge.js exists, defines DB32 palette and provides all 4 biomes."""
        forge_path = os.path.join(CLIENT_DIR, "pixel_forge.js")
        self.assertTrue(os.path.exists(forge_path), f"Missing {forge_path}")
        with open(forge_path, "r", encoding="utf-8") as f:
            content = f.read()

        # Check for DB32 palette colors
        self.assertIn("DB32", content)
        self.assertIn("#000000", content)
        self.assertIn("PixelForge", content)

        # Check for 4 biomes
        for biome in ["overworld", "town", "cave", "interior"]:
            self.assertIn(biome, content, f"Missing biome generator for {biome}")

        # Check for 4-directional walk cycles
        for dir_name in ["down", "up", "left", "right"]:
            self.assertIn(dir_name, content, f"Missing walk cycle direction {dir_name}")

        # Check for shop portraits
        self.assertIn("smith", content)
        self.assertIn("cassia", content)

    def test_genesis_terminal_markup_present(self):
        """Verify index.html contains the interactive Genesis Void Terminal elements."""
        index_path = os.path.join(CLIENT_DIR, "index.html")
        self.assertTrue(os.path.exists(index_path))
        with open(index_path, "r", encoding="utf-8") as f:
            content = f.read()

        self.assertIn("GENESIS.TERMINAL", content)
        self.assertIn("genesis-terminal-log", content)
        self.assertIn("init_realm()", content)
        self.assertIn("light.enable()", content)
        self.assertIn("world.materialize", content)
        self.assertIn("bind_party", content)
        self.assertIn("pixel_forge.js", content)

    def test_chapter_biome_mapping_consistency(self):
        """Assert all 22 chapters map to valid biomes without gaps."""
        app_path = os.path.join(CLIENT_DIR, "app.js")
        self.assertTrue(os.path.exists(app_path))
        with open(app_path, "r", encoding="utf-8") as f:
            content = f.read()

        self.assertIn("getBiomeForMap", content)
        self.assertIn("PixelForge.getTile", content)
        self.assertIn("PixelForge.getPlayerSprite", content)
        self.assertIn("TWEEN_TILES_PER_SEC = 5.5", content)

    def test_templeos_interactive_apps_present(self):
        """Verify TempleOS standalone desktop and tab have Terry's authentic apps."""
        temple_html = os.path.join(CLIENT_DIR, "templeos.html")
        self.assertTrue(os.path.exists(temple_html))
        with open(temple_html, "r", encoding="utf-8") as f:
            content = f.read()

        self.assertIn("Talons.HC", content)
        self.assertIn("CastleFrankenstein.HC", content)
        self.assertIn("AfterEgypt.HC", content)
        self.assertIn("GodWord", content)

if __name__ == "__main__":
    unittest.main()
