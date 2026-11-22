#!/usr/bin/env python3
"""RPG Engine for The Sacred Tech (ult).
Pure stdlib, deterministic FF1-style turn-based combat, party management,
and map navigation. Implements spec sections 1, 2, and 6.
"""

import json
import math
import os

M = 0xFFFFFFFF


def imul(a, b):
    return (a * b) & M


class Rng:
    """mulberry32. State is one uint32 -> trivially saved and 100% deterministic."""
    def __init__(self, seed):
        self.a = seed & M
        self.calls = 0

    def next(self):
        self.a = (self.a + 0x6D2B79F5) & M
        t = imul(self.a ^ (self.a >> 15), 1 | self.a)
        t = ((t + imul(t ^ (t >> 7), 61 | t)) & M) ^ t
        self.calls += 1
        return ((t ^ (t >> 14)) & M) / 4294967296

    def int(self, lo, hi):
        return lo + math.floor(self.next() * (hi - lo + 1))


def xp_total(level):
    """Cumulative XP needed to reach this level."""
    n = level - 1
    return math.isqrt(100 * n ** 5)


STATS = ["hp", "str", "def", "spd", "int", "wis", "lck"]


def stat_at(cls, level):
    return {s: math.floor(cls["base"][s] + cls["growth"][s] * (level - 1) + 1e-9) for s in STATS}


APT = {
    "full": ([1, 3, 6, 10, 15, 21, 28, 36], 9),
    "half": ([2, 6, 12, 19, 27, 36, 999, 999], 6),
    "third": ([4, 10, 18, 28, 999, 999, 999, 999], 4),
}


def charges(apt, level):
    if apt not in APT:
        return [0] * 8
    unl, cap = APT[apt]
    return [0 if level < u else min(cap, 2 + (level - u) // 4) for u in unl]


def clamp(v, lo, hi):
    return max(lo, min(hi, v))


def run_battle(spec, classes, monsters, skills, items=None):
    """Executes a turn-based battle deterministically."""
    if items is None:
        items = {}
    rng = Rng(spec["seed"])
    log = []
    heroes = []
    for i, h in enumerate(spec["party"]):
        c = classes[h["class"]]
        st = stat_at(c, h["level"])
        eq = h["equip"]
        heroes.append(dict(
            side="H", slot=i, name=h["name"], row=h.get("row", "front"),
            max_hp=st["hp"], hp=st["hp"],
            str=st["str"], spd=st["spd"], int=st["int"], wis=st["wis"], lck=st["lck"],
            def_=st["def"] + eq.get("def", 0),
            atk=eq.get("atk", 0) + st["str"] // 2,
            acc=eq.get("acc", 0) + st["lck"] // 2,
            eva=st["spd"] // 3 + eq.get("eva", 0),
            crit=clamp(eq.get("crit", 0) + st["lck"] // 4, 0, 50),
            st={}, defend=False, charges=dict(h.get("charges", {})),
            elem_res={}, ranged=eq.get("ranged", False)
        ))

    enemies = []
    for i, m in enumerate(spec["enemies"]):
        d = monsters[m]
        enemies.append(dict(
            side="E", slot=i, name=f"{d['name']}#{i}", id=m, row="front",
            max_hp=d["hp"], hp=d["hp"],
            str=0, spd=d["spd"], int=d["int"], wis=d["wis"], lck=0,
            def_=d["def"], atk=d["atk"], acc=d["acc"],
            eva=d["eva"], crit=d.get("crit", 3), st={}, defend=False,
            elem_res=d.get("elements", {}), d=d
        ))

    alive = lambda side: [c for c in (heroes if side == "H" else enemies) if c["hp"] > 0]

    def eff_spd(c):
        if "slow" in c["st"]:
            return c["spd"] // 2
        elif "haste" in c["st"]:
            return c["spd"] * 3 // 2
        return c["spd"]

    def elem_pct(t, e):
        return {"weak": 150, "resist": 50, "immune": 0}.get(t["elem_res"].get(e, "normal"), 100)

    def hit_pct(a, t):
        p = 75 + a["acc"] - t["eva"] - (40 if "blind" in a["st"] else 0)
        return clamp(p, 10, 98)

    def apply_dmg(t, dmg, tag):
        t["hp"] = max(0, t["hp"] - dmg)
        if "sleep" in t["st"] and dmg > 0:
            del t["st"]["sleep"]
        log.append(f"{tag} -> {t['name']} {dmg} (hp {t['hp']}/{t['max_hp']})" + (" KO" if t["hp"] == 0 else ""))

    def phys(a, t, tag):
        hp_ = hit_pct(a, t)
        if rng.int(1, 100) > hp_:
            log.append(f"{tag} -> {t['name']} MISS (hit%={hp_})")
            return
        crit = rng.int(1, 100) <= a["crit"]
        roll = rng.int(0, a["atk"] // 4)
        raw = a["atk"] + roll
        if crit:
            raw *= 2
        raw = max(1, raw - t["def_"] // 2)
        if a["side"] == "H" and a["row"] == "back" and not a.get("ranged"):
            raw = raw * 50 // 100
        if t["side"] == "H" and t["row"] == "back":
            raw = raw * 50 // 100
        if t["defend"]:
            raw = raw * 50 // 100
        raw = raw * elem_pct(t, "phys") // 100
        d = max(1, raw) if elem_pct(t, "phys") else 0
        apply_dmg(t, d, tag + (" CRIT" if crit else ""))

    def spell(a, t, sk, q, tag):
        base = sk["power"] + a["int"]
        roll = rng.int(0, base // 4)
        raw = max(1, base + roll - t["wis"] // 2)
        pct = elem_pct(t, sk["element"])
        d = raw * pct // 100 * q // 100
        d = max(1, d) if pct else 0
        apply_dmg(t, d, tag)

    rounds = 0
    while alive("H") and alive("E") and rounds < 50:
        rounds += 1
        log.append(f"== round {rounds}")
        for c in heroes + enemies:
            c["defend"] = False
        order = []
        for c in heroes + enemies:
            if c["hp"] > 0:
                s = eff_spd(c)
                order.append((s + rng.int(0, s // 4), 0 if c["side"] == "H" else 1, c["slot"], c))
        order.sort(key=lambda x: (-x[0], x[1], x[2]))
        log.append("order: " + ", ".join(f"{o[3]['name']}({o[0]})" for o in order))
        for _, _, _, a in order:
            if a["hp"] <= 0 or not alive("H" if a["side"] == "E" else "E"):
                continue
            if not alive("E") or not alive("H"):
                break
            if "sleep" in a["st"]:
                log.append(f"{a['name']} sleeps")
                continue
            foes = alive("E" if a["side"] == "H" else "H")
            if a["side"] == "H":
                cmd = spec["script"].get(a["name"], ["fight"])
                cmd = cmd[(rounds - 1) % len(cmd)]
                kind = cmd["do"] if isinstance(cmd, dict) else cmd
                tgt = cmd.get("target", 0) if isinstance(cmd, dict) else 0
                if kind == "defend":
                    a["defend"] = True
                    log.append(f"{a['name']} defends")
                    continue
                t = next((e for e in enemies if e["slot"] == tgt and e["hp"] > 0), None) or foes[0]
                if kind == "fight":
                    phys(a, t, f"{a['name']} FIGHT")
                elif kind == "skill":
                    sk = skills[cmd["skill"]]
                    lv = sk["spell_level"]
                    if a["charges"].get(str(lv), 0) <= 0:
                        log.append(f"{a['name']} no charge")
                        continue
                    a["charges"][str(lv)] -= 1
                    spell(a, t, sk, cmd.get("q", 100), f"{a['name']} {sk['name']}(q={cmd.get('q', 100)})")
            else:
                acts = a["d"]["actions"]
                tw = sum(x["weight"] for x in acts)
                r = rng.int(1, tw)
                acc_ = 0
                act = acts[0]
                for x in acts:
                    acc_ += x["weight"]
                    if r <= acc_:
                        act = x
                        break
                t = foes[rng.int(0, len(foes) - 1)]
                if act["kind"] == "attack":
                    phys(a, t, f"{a['name']} ATTACK")
                else:
                    spell(a, t, skills[act["skill"]], 100, f"{a['name']} {act['skill']}")

    win = bool(alive("H"))
    res = dict(winner="party" if win else "enemy", rounds=rounds, rng_calls=rng.calls, rng_state=rng.a)
    if win:
        res["xp_each"] = sum(e["d"]["xp"] for e in enemies) // max(1, len(alive("H")))
        res["gold"] = sum(e["d"]["gold"] for e in enemies)
    res["hp"] = {h["name"]: h["hp"] for h in heroes}
    return log, res


class TownManager:
    """Manages town services: Inn, Shops, NPC dialogues."""
    def __init__(self, shops_data, items_data, classes_data=None):
        self.shops = {s["id"]: s for s in shops_data}
        self.items = {i["id"]: i for i in items_data}
        self.classes = {c["id"]: c for c in classes_data} if classes_data else {}

    def rest_at_inn(self, party, gold, inn_cost=25):
        if gold < inn_cost:
            return False, "Not enough gold", gold
        gold -= inn_cost
        for member in party:
            member["hp"] = member["max_hp"]
            # Restore all spell charges
            cls = self.classes.get(member.get("class", ""))
            apt = member.get("aptitude") or (cls.get("aptitude") if cls else "none")
            member["charges"] = {str(i + 1): c for i, c in enumerate(charges(apt, member["level"]))}
        return True, "Party fully restored and rested.", gold

    def buy_item(self, shop_id, item_id, gold, inventory):
        shop = self.shops.get(shop_id)
        if not shop:
            return False, "Shop not found", gold
        stock_items = [s["item"] if isinstance(s, dict) else s for s in shop.get("stock", shop.get("inventory", []))]
        if item_id not in stock_items:
            return False, "Item not sold here", gold
        item = self.items.get(item_id)
        if not item:
            return False, "Item not found", gold
        cost = item["price"]
        if gold < cost:
            return False, "Not enough gold", gold
        gold -= cost
        inventory.append(item_id)
        return True, f"Purchased {item['name']}", gold
