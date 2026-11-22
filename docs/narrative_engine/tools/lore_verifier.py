#!/usr/bin/env python3
"""
Narrative Index & Consistency Verification Engine for 'ult' (The Sacred Tech).
Verifies narrative flow, chapter contracts, NPC dialogue consistency,
chronological causality, and guarantees zero lore overwrites across the 22 chapters.
"""

import json
import os
import re
import sys
from typing import Dict, List, Set, Any, Tuple

class LoreVerificationError(Exception):
    """Custom exception raised when a narrative or consistency invariant is violated."""
    pass

class LoreVerifier:
    def __init__(self, data_dir: str):
        self.data_dir = data_dir
        self.facts: Dict[str, Dict[str, Any]] = {}
        self.chapters: Dict[int, Dict[str, Any]] = {}
        self.npcs: Dict[str, Dict[str, Any]] = {}
        self.codex: Dict[str, Dict[str, Any]] = {}
        self.genesis: Dict[str, Any] = {}
        self.errors: List[str] = []
        self.warnings: List[str] = []

    def load_data(self) -> None:
        """Loads canonical narrative databases."""
        facts_file = os.path.join(self.data_dir, "lore_facts.json")
        chapters_file = os.path.join(self.data_dir, "chapters_canon.json")
        npcs_file = os.path.join(self.data_dir, "npc_dialogues.json")
        codex_file = os.path.join(self.data_dir, "codex_canon.json")
        genesis_file = os.path.join(self.data_dir, "genesis_script.json")

        for fpath in [facts_file, chapters_file, npcs_file, codex_file, genesis_file]:
            if not os.path.exists(fpath):
                raise FileNotFoundError(f"Required lore data file missing: {fpath}")

        with open(facts_file, "r", encoding="utf-8") as f:
            data = json.load(f)
            for fact in data.get("facts", []):
                self.facts[fact["fact_id"]] = fact

        with open(chapters_file, "r", encoding="utf-8") as f:
            data = json.load(f)
            for ch in data.get("chapters", []):
                self.chapters[ch["id"]] = ch

        with open(npcs_file, "r", encoding="utf-8") as f:
            data = json.load(f)
            for npc in data.get("npcs", []):
                self.npcs[npc["npc_id"]] = npc

        with open(codex_file, "r", encoding="utf-8") as f:
            data = json.load(f)
            for art in data.get("articles", []):
                self.codex[art["article_id"]] = art

        with open(genesis_file, "r", encoding="utf-8") as f:
            self.genesis = json.load(f)

    def verify_all(self) -> Tuple[bool, List[str], List[str]]:
        """Executes all 8 narrative consistency and anti-overwrite audits."""
        self.errors.clear()
        self.warnings.clear()

        self.audit_facts_integrity()
        self.audit_chapters_dag()
        self.audit_chronological_causality()
        self.audit_anti_lore_overwrites()
        self.audit_npc_referential_integrity()
        self.audit_codex_consistency()
        self.audit_progression_economics()
        self.audit_continuity_bridges()
        self.audit_genesis_sequence()

        is_valid = len(self.errors) == 0
        return is_valid, self.errors, self.warnings

    def audit_facts_integrity(self) -> None:
        """Audit 1: Asserts all immutable facts have valid keys, non-empty statements, and established chapters."""
        for fact_id, fact in self.facts.items():
            if not fact_id.startswith("FACT_"):
                self.errors.append(f"Fact '{fact_id}' must follow naming convention 'FACT_*'")
            if not fact.get("statement") or len(fact["statement"].strip()) < 10:
                self.errors.append(f"Fact '{fact_id}' statement is missing or too brief.")
            est_ch = fact.get("established_in_chapter")
            if est_ch is not None and (est_ch < 0 or est_ch > 21):
                self.errors.append(f"Fact '{fact_id}' references invalid chapter {est_ch}")

    def audit_chapters_dag(self) -> None:
        """Audit 2: Asserts chapters 0..21 form a strict acyclic linear DAG without gaps or loops."""
        expected_ids = set(range(22))
        actual_ids = set(self.chapters.keys())

        if actual_ids != expected_ids:
            missing = expected_ids - actual_ids
            extra = actual_ids - expected_ids
            if missing:
                self.errors.append(f"Missing chapters in canon: {sorted(list(missing))}")
            if extra:
                self.errors.append(f"Unexpected extra chapter IDs: {sorted(list(extra))}")

        for ch_id, ch in self.chapters.items():
            prereq = ch.get("prerequisite_chapter")
            if ch_id == 0:
                if prereq is not None:
                    self.errors.append(f"Chapter 0 must not have a prerequisite (got {prereq})")
            else:
                if prereq != ch_id - 1:
                    self.errors.append(f"Chapter {ch_id} broken chain: expected prereq {ch_id - 1}, got {prereq}")

    def audit_chronological_causality(self) -> None:
        """Audit 3: Verifies no chapter or dialogue references facts established in later chapters without prophecy tags."""
        for ch_id, ch in self.chapters.items():
            for fact_id in ch.get("referenced_facts", []):
                if fact_id not in self.facts:
                    self.errors.append(f"Chapter {ch_id} references unknown fact '{fact_id}'")
                    continue
                fact = self.facts[fact_id]
                est_ch = fact.get("established_in_chapter")
                if est_ch is not None and est_ch > ch_id:
                    if "prophecy" not in fact.get("tags", []):
                        self.errors.append(
                            f"Chronological Causality Violation: Chapter {ch_id} references '{fact_id}' "
                            f"which is not established until Chapter {est_ch} (and is not tagged as prophecy)."
                        )

        for npc_id, npc in self.npcs.items():
            npc_ch = npc.get("location_chapter", 0)
            for node in npc.get("dialogue_nodes", []):
                for fact_id in node.get("referenced_facts", []):
                    if fact_id not in self.facts:
                        self.errors.append(f"NPC '{npc_id}' node '{node.get('node_id')}' references unknown fact '{fact_id}'")
                        continue
                    fact = self.facts[fact_id]
                    est_ch = fact.get("established_in_chapter")
                    if est_ch is not None and est_ch > npc_ch:
                        if "prophecy" not in fact.get("tags", []):
                            self.errors.append(
                                f"Causality Violation: NPC '{npc_id}' at Chapter {npc_ch} references '{fact_id}' "
                                f"established in future Chapter {est_ch} without prophecy tag."
                            )

    def audit_anti_lore_overwrites(self) -> None:
        """Audit 4: Detects contradictory statements, timeline shifts, and lore overwrites across dialogues and canon."""
        lockdown_fact = self.facts.get("FACT_LOCKDOWN_YEAR", {})
        canonical_lockdown_year = lockdown_fact.get("canonical_year", 2041)

        golden_fact = self.facts.get("FACT_GOLDEN_YEAR", {})
        canonical_golden_year = golden_fact.get("canonical_year", 2039)

        # Pattern scanning across all NPC texts and codex content for year contradictions
        year_pattern = re.compile(r"\b(20[2-5][0-9])\b")

        for npc_id, npc in self.npcs.items():
            for node in npc.get("dialogue_nodes", []):
                text = node.get("text", "")
                for choice in node.get("choices", []):
                    text += " " + choice.get("text", "") + " " + choice.get("reply", "")

                years_mentioned = [int(y) for y in year_pattern.findall(text)]
                for y in years_mentioned:
                    # Check if text associates lockdown with wrong year
                    if "lockdown" in text.lower() and y != canonical_lockdown_year:
                        self.errors.append(
                            f"Lore Overwrite in NPC '{npc_id}': associates 'lockdown' with year {y}, "
                            f"contradicting canonical year {canonical_lockdown_year}."
                        )
                    # Check if text associates golden year with wrong year
                    if "golden" in text.lower() and y != canonical_golden_year:
                        self.errors.append(
                            f"Lore Overwrite in NPC '{npc_id}': associates 'golden' era with year {y}, "
                            f"contradicting canonical year {canonical_golden_year}."
                        )

        # Check for Altar architecture contradictions
        for npc_id, npc in self.npcs.items():
            if npc.get("location_chapter") == 21:
                npc_text = json.dumps(npc)
                if "linux" in npc_text.lower() and "templeos" not in npc_text.lower():
                    self.errors.append(
                        f"Lore Overwrite in Chapter 21 NPC '{npc_id}': Altar claimed to run Linux instead of bare-metal TempleOS."
                    )

    def audit_npc_referential_integrity(self) -> None:
        """Audit 5: Asserts all NPCs are placed in valid chapters, have non-empty dialogues, and valid choice conditions."""
        for npc_id, npc in self.npcs.items():
            ch = npc.get("location_chapter")
            if ch is None or ch not in self.chapters:
                self.errors.append(f"NPC '{npc_id}' placed in non-existent chapter {ch}")

            nodes = npc.get("dialogue_nodes", [])
            if not nodes:
                self.errors.append(f"NPC '{npc_id}' has no dialogue nodes")

            for node in nodes:
                node_id = node.get("node_id")
                if not node_id:
                    self.errors.append(f"NPC '{npc_id}' contains dialogue node missing 'node_id'")
                for choice in node.get("choices", []):
                    req_fact = choice.get("requires_fact")
                    if req_fact and req_fact not in self.facts:
                        self.errors.append(f"Choice in node '{node_id}' requires unknown fact '{req_fact}'")

    def audit_codex_consistency(self) -> None:
        """Audit 6: Asserts all codex articles have valid mathematical or system foundations and link to valid chapters."""
        for art_id, art in self.codex.items():
            ch = art.get("chapter_id")
            if ch is None or ch not in self.chapters:
                self.errors.append(f"Codex article '{art_id}' references invalid chapter {ch}")
            if not art.get("mathematical_or_system_foundation"):
                self.warnings.append(f"Codex article '{art_id}' lacks explicit mathematical/system foundation formula.")

    def audit_progression_economics(self) -> None:
        """Audit 7: Verifies rewards follow monotonic scaling curves without economic cliffs or inflation."""
        last_gold = 0
        last_exp = 0

        for ch_id in range(22):
            ch = self.chapters[ch_id]
            contract = ch.get("challenge_contract", {})
            reward = contract.get("reward", {})

            gold = reward.get("gold", 0)
            exp = reward.get("exp", 0)

            if gold < last_gold:
                self.errors.append(
                    f"Economic Regression in Chapter {ch_id}: Gold reward ({gold}) is less than Chapter {ch_id-1} ({last_gold})"
                )
            if exp < last_exp:
                self.errors.append(
                    f"XP Progression Regression in Chapter {ch_id}: EXP reward ({exp}) is less than Chapter {ch_id-1} ({last_exp})"
                )

            last_gold = gold
            last_exp = exp

    def audit_continuity_bridges(self) -> None:
        """Audit 8: Asserts every chapter (0..20) possesses a concrete narrative bridge connecting to the next chapter."""
        for ch_id in range(21):
            ch = self.chapters[ch_id]
            bridge = ch.get("bridge_to_next")
            if not bridge or len(bridge.strip()) < 20:
                self.errors.append(f"Chapter {ch_id} lacks an adequate narrative continuity bridge to Chapter {ch_id+1}")

    def audit_genesis_sequence(self) -> None:
        """Audit 9: Verifies the Genesis sequence state transitions (void -> wireframe -> color -> sound -> living NPC)."""
        stages = self.genesis.get("stages", [])
        if len(stages) != 5:
            self.errors.append(f"Genesis sequence must contain exactly 5 progressive stages (got {len(stages)})")
            return

        expected_visual_flow = [
            "wireframe_grid",
            "wireframe_world",
            "color_world",
            "color_with_music",
            "living_world"
        ]

        for idx, stage in enumerate(stages):
            if stage.get("stage_id") != idx:
                self.errors.append(f"Genesis stage index mismatch: expected {idx}, got {stage.get('stage_id')}")
            if stage.get("visual_state") != expected_visual_flow[idx]:
                self.errors.append(
                    f"Genesis stage {idx} visual state '{stage.get('visual_state')}' does not match required flow '{expected_visual_flow[idx]}'"
                )
            if not stage.get("command"):
                self.errors.append(f"Genesis stage {idx} missing primary command")

def main():
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    data_dir = os.path.join(base_dir, "data")

    verifier = LoreVerifier(data_dir)
    try:
        verifier.load_data()
    except Exception as e:
        print(f"[FATAL] Failed to load narrative databases: {e}")
        sys.exit(1)

    is_valid, errors, warnings = verifier.verify_all()

    print(f"=== Narrative Consistency & Anti-Overwrite Verification ===")
    print(f"Audited Chapters: {len(verifier.chapters)} (0 to 21)")
    print(f"Audited Facts:    {len(verifier.facts)}")
    print(f"Audited NPCs:     {len(verifier.npcs)}")
    print(f"Audited Codex:    {len(verifier.codex)}")
    print(f"Genesis Stages:   {len(verifier.genesis.get('stages', []))}")
    print("-----------------------------------------------------------")

    if warnings:
        print(f"[WARNINGS] {len(warnings)} non-fatal advisory notices:")
        for w in warnings:
            print(f"  * {w}")

    if errors:
        print(f"[FAILED] {len(errors)} narrative integrity violation(s) detected:")
        for err in errors:
            print(f"  [ERROR] {err}")
        sys.exit(1)

    print("[SUCCESS] All narrative invariants, chronological causality, and anti-overwrite audits PASSED (OK).")
    sys.exit(0)

if __name__ == "__main__":
    main()
