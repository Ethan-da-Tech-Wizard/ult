#!/usr/bin/env python3
"""Challenge-as-Spell Bridge for The Sacred Tech (ult).
Bridges educational challenges (SQL, Shell, Python) directly into in-game
combat spellcasting and relic attunement.
"""

from typing import Dict, Any, Tuple


class ChallengeSpellBridge:
    def __init__(self, challenges_data):
        self.challenges = {c["id"]: c for c in challenges_data}

    def evaluate_casting_quality(self, challenge_id: str, test_results: Dict[str, Any]) -> Tuple[int, str]:
        """
        Evaluates learner's challenge output to compute spell quality q (0 to 100).
        """
        challenge = self.challenges.get(challenge_id)
        if not challenge:
            return 100, "Unmapped challenge: default 100% cast."

        total_tests = test_results.get("total_tests", 1)
        passed_tests = test_results.get("passed_tests", 0)
        timed_out = test_results.get("timed_out", False)
        syntax_error = test_results.get("syntax_error", False)

        if syntax_error:
            return 0, f"Syntax error in spell formula ({challenge['title']}): Spell fizzled!"
        if timed_out:
            return 25, f"Execution timed out ({challenge['title']}): Incomplete spell cast (q=25)."

        q = int((passed_tests / max(1, total_tests)) * 100)
        q = max(0, min(100, q))

        if q == 100:
            msg = f"Flawless spell invocation ({challenge['title']})! Full potency (q=100)."
        elif q >= 75:
            msg = f"Potent cast with minor edge cases ({challenge['title']}) (q={q})."
        elif q >= 50:
            msg = f"Partial cast ({challenge['title']}) (q={q})."
        else:
            msg = f"Unstable spell incantation ({challenge['title']}) (q={q})."

        return q, msg

    def calculate_rewards(self, challenge_id: str, q: int) -> Dict[str, int]:
        """Calculates EXP, Gold, and Compute Tokens rewarded based on casting quality."""
        challenge = self.challenges.get(challenge_id, {})
        rewards = challenge.get("rewards", {"xp": 25, "gold": 15, "tokens": 10})
        multiplier = q / 100.0
        return {
            "xp": int(rewards.get("xp", 25) * multiplier),
            "gold": int(rewards.get("gold", 15) * multiplier),
            "tokens": int(rewards.get("tokens", 10) * multiplier),
        }
