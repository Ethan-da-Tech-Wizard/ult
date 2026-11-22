#!/usr/bin/env python3
"""Golden Battle & RPG Mechanics Validation Tests."""

import json
import os
import unittest

from engine.rpg_engine import (
    Rng, xp_total, stat_at, charges, run_battle
)

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(REPO_ROOT, "data")


class TestRpgMechanics(unittest.TestCase):
    def setUp(self):
        with open(os.path.join(DATA_DIR, "classes.json")) as f:
            self.classes = {c["id"]: c for c in json.load(f)}
        with open(os.path.join(DATA_DIR, "monsters.json")) as f:
            self.monsters = {m["id"]: m for m in json.load(f)}
        with open(os.path.join(DATA_DIR, "skills.json")) as f:
            self.skills = {s["id"]: s for s in json.load(f)}
        with open(os.path.join(DATA_DIR, "golden_battle_001.spec.json")) as f:
            self.spec = json.load(f)

    def test_xp_tables(self):
        expected_xp = {
            2: 10,
            5: 320,
            10: 2430,
            20: 15735,
            30: 45289,
            40: 94986,
            50: 168070,
        }
        for lv, exp in expected_xp.items():
            self.assertEqual(xp_total(lv), exp, f"XP mismatch at level {lv}")

    def test_stat_growth(self):
        # kernel_knight base: hp=38, str=9, def=8, spd=4, int=2, wis=4, lck=3
        # growth: hp=8.2, str=0.9, def=0.8, spd=0.35, int=0.2, wis=0.45, lck=0.3
        knight = self.classes["kernel_knight"]
        st1 = stat_at(knight, 1)
        self.assertEqual(st1["hp"], 38)
        self.assertEqual(st1["str"], 9)

        st5 = stat_at(knight, 5)
        # 38 + 8.2 * 4 = 38 + 32.8 = 70.8 -> floor 70
        self.assertEqual(st5["hp"], 70)
        # 9 + 0.9 * 4 = 9 + 3.6 = 12.6 -> floor 12
        self.assertEqual(st5["str"], 12)

    def test_spell_charges(self):
        # sql_seer (Full caster): unlock at levels 1, 3, 6, 10, 15, 21, 28, 36; cap 9
        c1 = charges("full", 1)
        self.assertEqual(c1, [2, 0, 0, 0, 0, 0, 0, 0])

        c10 = charges("full", 10)
        self.assertEqual(c10, [4, 3, 3, 2, 0, 0, 0, 0])

    def test_golden_battle_001(self):
        log, res = run_battle(self.spec, self.classes, self.monsters, self.skills, {})

        # Assertions from golden battle specification
        self.assertEqual(res["winner"], "party")
        self.assertEqual(res["rounds"], 5)
        self.assertEqual(res["rng_calls"], 101)
        self.assertEqual(res["rng_state"], 324814506)
        self.assertEqual(res["xp_each"], 15)
        self.assertEqual(res["gold"], 24)
        self.assertEqual(res["hp"]["Ada"], 48)
        self.assertEqual(res["hp"]["Quill"], 25)

        # Check expected battle transcript
        with open(os.path.join(DATA_DIR, "golden_battle_001.expected.txt")) as f:
            expected_transcript = f.read().strip()
        actual_transcript = "\n".join(log) + "\n" + json.dumps(res)
        self.assertEqual(actual_transcript, expected_transcript)


if __name__ == "__main__":
    unittest.main()
