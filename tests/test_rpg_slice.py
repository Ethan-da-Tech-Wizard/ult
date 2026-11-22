#!/usr/bin/env python3
"""Vertical Slice Integration Test: Town, Overworld, Dungeon, and Boss."""

import json
import os
import unittest

from engine.rpg_engine import (
    TownManager, run_battle, stat_at, charges
)
from engine.challenge_spell_bridge import ChallengeSpellBridge

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(REPO_ROOT, "data")


class TestVerticalSlice(unittest.TestCase):
    def setUp(self):
        with open(os.path.join(DATA_DIR, "classes.json")) as f:
            self.classes = {c["id"]: c for c in json.load(f)}
        with open(os.path.join(DATA_DIR, "monsters.json")) as f:
            self.monsters = {m["id"]: m for m in json.load(f)}
        with open(os.path.join(DATA_DIR, "skills.json")) as f:
            self.skills = {s["id"]: s for s in json.load(f)}
        with open(os.path.join(DATA_DIR, "items.json")) as f:
            self.items = {i["id"]: i for i in json.load(f)}
        with open(os.path.join(DATA_DIR, "shops.json")) as f:
            self.shops = json.load(f)
        with open(os.path.join(DATA_DIR, "challenges.json")) as f:
            self.challenges = json.load(f)

    def test_complete_vertical_slice(self):
        # 1. Party Creation (FF1 Classic Archetypes with ult theme)
        party = [
            {"name": "Ada", "class": "kernel_knight", "level": 5, "row": "front",
             "equip": {"atk": 8, "acc": 5, "crit": 4, "def": 3, "eva": 0}, "charges": {}},
            {"name": "Quill", "class": "sql_seer", "level": 5, "row": "back",
             "equip": {"atk": 3, "acc": 2, "crit": 2, "def": 3, "eva": 0, "ranged": True},
             "charges": {"1": 3, "2": 2}},
        ]

        # Calculate max HP for all party members
        for p in party:
            st = stat_at(self.classes[p["class"]], p["level"])
            p["max_hp"] = st["hp"]
            p["hp"] = st["hp"]

        self.assertEqual(party[0]["hp"], 70)
        self.assertEqual(party[1]["hp"], 42)

        # 2. Town Stage: Visit Inn & Shop
        town = TownManager(self.shops, list(self.items.values()), list(self.classes.values()))
        gold = 200
        inventory = []

        # Damage a party member to test Inn healing
        party[0]["hp"] = 15
        success, msg, gold = town.rest_at_inn(party, gold, inn_cost=25)
        self.assertTrue(success)
        self.assertEqual(party[0]["hp"], party[0]["max_hp"])
        self.assertEqual(gold, 175)

        # Buy an Iron Wrench from Bootstrap Supplies
        success, msg, gold = town.buy_item("shop_boot_town_supplies", "iron_wrench", gold, inventory)
        self.assertTrue(success)
        self.assertIn("iron_wrench", inventory)
        self.assertEqual(gold, 95)

        # 3. Challenge as Spell Integration
        bridge = ChallengeSpellBridge(self.challenges)
        q, msg = bridge.evaluate_casting_quality("sql_select_where_01", {"total_tests": 4, "passed_tests": 4})
        self.assertEqual(q, 100)
        self.assertIn("Flawless spell invocation", msg)

        # 4. Dungeon Map Verification
        map_path = os.path.join(DATA_DIR, "maps", "cache_cellar.tmj")
        self.assertTrue(os.path.exists(map_path), "Dungeon Tiled map must exist")
        with open(map_path) as f:
            map_data = json.load(f)
        self.assertEqual(map_data.get("type"), "map")
        self.assertEqual(map_data.get("width"), 12)
        self.assertEqual(map_data.get("height"), 10)

        # 5. Boss Battle: Party vs Zombie Process & Cache Mites
        battle_spec = {
            "seed": 20261121,
            "party": party,
            "enemies": ["cache_mite", "cache_mite", "zombie_process"],
            "script": {
                "Ada": [{"do": "fight", "target": 0}],
                "Quill": [{"do": "skill", "skill": "select_spark", "target": 2, "q": q}, {"do": "fight", "target": 1}]
            }
        }

        log, result = run_battle(battle_spec, self.classes, self.monsters, self.skills, self.items)
        self.assertEqual(result["winner"], "party")
        self.assertEqual(result["xp_each"], 15)
        self.assertEqual(result["gold"], 24)
        self.assertEqual(result["hp"]["Ada"], 48)
        self.assertEqual(result["hp"]["Quill"], 25)


if __name__ == "__main__":
    unittest.main()
