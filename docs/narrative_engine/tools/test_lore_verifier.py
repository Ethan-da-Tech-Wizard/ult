#!/usr/bin/env python3
"""
Unit test suite for the Narrative Index & Consistency Verification Engine.
Asserts that canonical lore passes all audits, and verifies that synthetic regressions
(lore overwrites, causal violations, broken DAG, economic cliffs) are reliably caught.
"""

import json
import os
import shutil
import tempfile
import unittest
from lore_verifier import LoreVerifier

class TestLoreVerifier(unittest.TestCase):
    def setUp(self):
        self.base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        self.canonical_data_dir = os.path.join(self.base_dir, "data")
        self.temp_dir = tempfile.mkdtemp()

        # Copy canonical data to temp dir for mutation testing
        for fname in ["lore_facts.json", "chapters_canon.json", "npc_dialogues.json", "codex_canon.json", "genesis_script.json"]:
            src = os.path.join(self.canonical_data_dir, fname)
            dst = os.path.join(self.temp_dir, fname)
            shutil.copyfile(src, dst)

        self.verifier = LoreVerifier(self.temp_dir)
        self.verifier.load_data()

    def tearDown(self):
        shutil.rmtree(self.temp_dir)

    def test_canonical_passes_all_audits(self):
        """Asserts canonical data passes with zero errors."""
        is_valid, errors, _ = self.verifier.verify_all()
        self.assertTrue(is_valid, f"Canonical lore failed audits: {errors}")
        self.assertEqual(len(errors), 0)

    def test_catches_lore_overwrite_lockdown_year(self):
        """Asserts that modifying an NPC to claim the lockdown occurred in 2045 fails."""
        npcs_file = os.path.join(self.temp_dir, "npc_dialogues.json")
        with open(npcs_file, "r") as f:
            data = json.load(f)

        # Tamper with Abbott Posix dialogue to introduce a contradiction
        data["npcs"][0]["dialogue_nodes"][0]["text"] = "The lockdown happened in 2045 when Veridicus struck."
        with open(npcs_file, "w") as f:
            json.dump(data, f)

        v = LoreVerifier(self.temp_dir)
        v.load_data()
        is_valid, errors, _ = v.verify_all()
        self.assertFalse(is_valid)
        self.assertTrue(any("associates 'lockdown' with year 2045" in e for e in errors))

    def test_catches_causality_violation(self):
        """Asserts that Chapter 1 referencing a non-prophetic Chapter 21 fact fails."""
        ch_file = os.path.join(self.temp_dir, "chapters_canon.json")
        with open(ch_file, "r") as f:
            data = json.load(f)

        # Inject non-prophetic future fact reference into Chapter 1
        data["chapters"][1]["referenced_facts"].append("FACT_SERIAL_HOLYC_CHECKSUM")
        with open(ch_file, "w") as f:
            json.dump(data, f)

        v = LoreVerifier(self.temp_dir)
        v.load_data()
        is_valid, errors, _ = v.verify_all()
        self.assertFalse(is_valid)
        self.assertTrue(any("Chronological Causality Violation" in e for e in errors))

    def test_catches_broken_chapter_dag(self):
        """Asserts that skipping a prerequisite chapter breaks the DAG check."""
        ch_file = os.path.join(self.temp_dir, "chapters_canon.json")
        with open(ch_file, "r") as f:
            data = json.load(f)

        # Break DAG: Chapter 5 points to 2 instead of 4
        data["chapters"][5]["prerequisite_chapter"] = 2
        with open(ch_file, "w") as f:
            json.dump(data, f)

        v = LoreVerifier(self.temp_dir)
        v.load_data()
        is_valid, errors, _ = v.verify_all()
        self.assertFalse(is_valid)
        self.assertTrue(any("broken chain" in e for e in errors))

    def test_catches_economic_regression(self):
        """Asserts that lowering rewards in a later chapter fails progression monotonicity."""
        ch_file = os.path.join(self.temp_dir, "chapters_canon.json")
        with open(ch_file, "r") as f:
            data = json.load(f)

        # Lower reward in Chapter 10 to 10 gold (less than previous 115)
        data["chapters"][10]["challenge_contract"]["reward"]["gold"] = 10
        with open(ch_file, "w") as f:
            json.dump(data, f)

        v = LoreVerifier(self.temp_dir)
        v.load_data()
        is_valid, errors, _ = v.verify_all()
        self.assertFalse(is_valid)
        self.assertTrue(any("Economic Regression" in e for e in errors))

if __name__ == "__main__":
    unittest.main()
