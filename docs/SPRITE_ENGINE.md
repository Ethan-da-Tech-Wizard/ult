# Pixel Art Sprite Studio & Archetype Engine

> **The Sacred Tech (`ult`) — Cleanroom 16-bit Character Rasterizer & Sprite Studio**
> *Documentation, Specification, and Step-by-Step Hand-Crafting Guide*

---

## 1. Overview & Architecture

The **Pixel Art Sprite Studio** in *The Sacred Tech* provides an in-browser creative suite that enables players and developers to hand-craft pixel-perfect 16-bit sprites, procedurally assemble heroes using mix-and-match archetypes, and instantly inject custom player avatars directly into the active game world without reloading or rebuilding.

The architecture comprises three coordinated layers:

```mermaid
flowchart TD
    subgraph UI ["In-Browser Sprite Studio (Alt+0 / Tab / Header)"]
        Canvas["32x32 / 16x16 Pixel Canvas"]
        Tools["Tools: Pencil, Eraser, Fill Bucket, Dropper, Undo, Grid"]
        Palette["DawnBringer 32 (DB32) Harmonized Palette"]
        Randomizer["🎲 Procedural Archetype Randomizer"]
        Preview["Previews: 1x, 2x, 4x, Animated Walk Cycle"]
    end

    subgraph Core ["Engine & Synthesis Core (sprite_studio.js)"]
        Model["SpriteCanvas (Grid State, Undo Stack)"]
        Templates["Archetype Templates (5 Modular Layers)"]
        Synthesizer["Walk Cycle Synthesizer (4 Directions x 4 Gait Frames)"]
        Codec["Export/Import (PNG, Hex Code, JSON Array)"]
    end

    subgraph Runtime ["JRPG Runtime Integration (pixel_forge.js & app.js)"]
        PF["PixelForge.setCustomPlayerSprite()"]
        Party["player.party[0..3] (Lead Party Member Avatar)"]
        Renderer["drawMap() & Canvas Overworld Viewport"]
    end

    Canvas --> Model
    Tools --> Model
    Palette --> Model
    Randomizer --> Templates --> Model
    Model --> Preview
    Model --> Synthesizer
    Synthesizer --> PF
    Model --> Codec
    PF --> Renderer
    Party --> Renderer
```

---

## 2. Sprite Structure & Coordinate Geometry

Sprites in *The Sacred Tech* operate on a standard 32x32 grid (with optional 16x16 low-res mode):

- **Origin $(0, 0)$**: Top-left corner of the sprite bounding box.
- **Center Axis $(x = 16)$**: Bilateral symmetry line for front and back walking orientations.
- **Vertical Zones**:
  - `y = 0..3`: Helm crests, wizard cowl points, hair volume, horns.
  - `y = 4..13`: Head, face, visor slit, ocular sensors, pointed elf ears, jawline.
  - `y = 14..23`: Neck, chestplate/cuirass, mystic robes, belts, arms, held weapons, shields.
  - `y = 24..31`: Tassets, greaves, boots, walking stride displacement.
- **Transparency**: Unpainted pixels store `null`, which renders transparently against background game tiles (cobblestone, grasslands, dungeons, or parquet flooring).

---

## 3. The DawnBringer 32 (DB32) Palette

To preserve authentic retro aesthetic harmony, all archetype templates and tools are anchored to the public-domain **DawnBringer 32 (DB32)** color palette:

| Index | Name | Hex Code | Semantic Role in Sprite Engine |
|:-----:|:-----|:---------|:--------------------------------|
| 0 | Black | `#000000` | Deep outlines, cavern shadows |
| 1 | Dark Navy | `#222034` | Midnight leather, pupils, rogue cloth |
| 2 | Deep Purple | `#45283c` | Dark mahogany hair, shadowed leather |
| 3 | Dark Brown | `#663931` | Boots, belt leather, staff shaft |
| 4 | Brown | `#8f563b` | Brigandine tunic, warm skin shadow |
| 5 | Ochre / Rust | `#df7126` | Hair curls, bronze plating, gold shading |
| 6 | Peach / Tan | `#d9a066` | Automaton chassis, tanned skin, brass rivets |
| 7 | Beige / Skin | `#eec39a` | Human skin highlight, fair flesh |
| 8 | Dark Yellow | `#fbf236` | Gold buckles, crown circlet, sword pommels |
| 9 | Lime Green | `#99e550` | Cyberpunk conduits, venom runes |
| 10 | Leaf Green | `#6abe30` | Ranger foliage, forest tunic |
| 11 | Dark Green | `#37946e` | Emerald shading, moss |
| 12 | Deep Forest | `#4b692f` | Dark leather trim |
| 13 | Shadow Brown | `#524b24` | Belt shadow, soil |
| 14 | Dark Teal | `#323c39` | Reinforced cyber-plates, greaves |
| 15 | Navy Blue | `#3f3f74` | Arcane mystic robes, deep cowl cloth |
| 16 | Mid Steel Blue | `#306082` | Robe sleeve trim, kite shield base |
| 17 | Sky Azure | `#4682b4` | Steel plate reflection, hero tabard |
| 18 | Pale Cyan | `#5fcde4` | Glowing visor slit, mana potion, cyber-optics |
| 19 | Ice White | `#cbdbfc` | Elf skin, broadsword blade steel |
| 20 | Pure White | `#ffffff` | Eye glints, blade highlights, crystal core |
| 21 | Light Slate | `#9badb7` | Polished steel cuirass, titanium limbs |
| 22 | Mid Gray | `#847e87` | Iron helm visor, shield rim |
| 23 | Charcoal Gray | `#696a6a` | Armor outline, piston joints |
| 24 | Slate Earth | `#595652` | Dark leather boots, scabbard |
| 25 | Violet / Plum | `#76428a` | Mystic aura, velvet mantle |
| 26 | Royal Crimson | `#ac3232` | Feather crest, bandit bandana, royal mantle |
| 27 | Bright Red | `#d95763` | Health vial, cape highlights |
| 28 | Pink / Rose | `#d77bba` | Runic glyphs, potion sparkle |
| 29 | Olive Moss | `#8f974a` | Earth camo, weathered leather |
| 30 | Bronze / Mustard | `#8a6f30` | Brass studs, leather banding |
| 31 | Neon Cyber Blue | `#639bff` | Automaton optic sensor, power core |

---

## 4. Procedural Archetype Generator (5-Layer Modular Stack)

The procedural generator (`SpriteStudio.assembleArchetype()`) composes heroes by evaluating 5 independent, layered template slots. Layers are stamped from back to front:

```mermaid
graph TD
    L1["Layer 1: Back & Accessories<br><i>(Royal Cape, Quiver, Satchel)</i>"] --> L2
    L2["Layer 2: Anatomical Stance & Skin<br><i>(Human, Elf, Automaton, Cyborg)</i>"] --> L3
    L3["Layer 3: Armor, Robes & Tunic<br><i>(Plate Cuirass, Mystic Robes, Scout Tunic, Cyber Vest)</i>"] --> L4
    L4["Layer 4: Hairstyle & Headgear<br><i>(Knight Visor, Wizard Cowl, Rogue Bandana, Wild Curls, Diadem)</i>"] --> L5
    L5["Layer 5: Front Weapons & Shield<br><i>(Iron Broadsword, Crystal Staff, Twin Daggers, Tower Shield)</i>"]
```

### 4.1. Layer 1: Back & Accessories
- **Royal Cape (`royal_cape`)**: Sweeps behind shoulders (`y = 12..28`) in DB32 indigo (`#4338ca`) and royal navy (`#222034`), fastened at the neck with dual golden clasps (`#fbf236`).
- **Archer Quiver (`quiver`)**: Slung across the back at an angle (`x = 21..24`, `y = 9..20`) with fletched arrow nocks protruding behind the right shoulder.
- **Alchemist Satchel (`satchel`)**: Hip pouch with brass hardware and a glowing glass mana potion vial (`#5fcde4`).

### 4.2. Layer 2: Anatomical Stance & Skin
- **Human Pioneer (`human`)**: Warm peach tone (`#eec39a`) with jawline shading (`#d9a066`), expressive eyes at `(13, 8)` and `(18, 8)`, balanced neutral posture.
- **Compiler Elf (`elf`)**: Pale porcelain silhouette (`#cbdbfc`), tall slender stance, and prominent pointed elven ears projecting outward at `(8..9, 5..6)` and `(22..23, 5..6)`.
- **Silicon Automaton (`automaton`)**: Machined brass and bronze chassis (`#d9a066`, `#8f563b`), perimeter rivets, hydraulic neck pistons, and a glowing ocular sensor visor (`#639bff`).
- **Neuron Cyborg (`cyborg`)**: Asymmetrical half-organic, half-cybernetic build. Left side features organic skin (`#8f563b`), while right side features a titanium skull plate (`#9badb7`), neon HUD cyber-optic (`#5fcde4`), and arm circuitry.

### 4.3. Layer 3: Armor / Robes / Tunics
- **Plate Cuirass (`plate_cuirass`)**: Forged steel breastplate with gold filigree center ridge (`#fbf236`), pauldrons (shoulder guards), and armored faulds.
- **Mystic Robes (`mystic_robes`)**: Heavy draping cassock in deep indigo (`#3f3f74`) with glowing cyan runic embroidery along the hem and collar (`#5fcde4`).
- **Scout Tunic (`scout_tunic`)**: Studded leather brigandine (`#8f563b`) with cross-belts and a polished brass waist buckle.
- **Cyber-Weave Vest (`cyber_vest`)**: Stealth midnight vest (`#222034`) laced with pulsing neon lime conduits (`#99e550`).

### 4.4. Layer 4: Hairstyles & Helms
- **Knight Visor (`knight_visor`)**: Steel armet helm (`#9badb7`, `#696a6a`) with an azure illuminated visor slit (`#5fcde4`) and a sweeping crimson feather plume (`#ac3232`).
- **Wizard Cowl (`wizard_hood`)**: Mystic pointed cowl (`#4338ca`) draped over the brows, casting deep shadow over the face while allowing mysterious amber eyes to peer out.
- **Rogue Bandana (`rogue_bandana`)**: Crimson headband wrapped across the brow with twin fluttering tails trailing on the left.
- **Wild Curls (`wild_curls`)**: Voluminous golden/ochre locks (`#df7126`, `#fbf236`) framing the face.
- **Golden Diadem (`circlet`)**: Royal diadem set with an arcane sapphire gem (`#639bff`).

### 4.5. Layer 5: Weapons & Shields
- **Iron Broadsword (`broadsword`)**: Double-edged blade in pale steel (`#cbdbfc`), gold crossguard, leather grip, and weighted pommel.
- **Crystal Staff (`crystal_staff`)**: Carved darkwood stave topped with gold prongs clutching a hovering glowing blue arcane sapphire crystal (`#5fcde4`, `#639bff`).
- **Twin Daggers (`twin_daggers`)**: Paired tactical daggers held forward in both hands with silver blade highlights.
- **Tower Shield (`tower_shield`)**: Heavy kite pavise shield (`#306082`) with steel boss and golden heraldic cross.
- **Unarmed (`unarmed`)**: Bare clenched martial fists ready for hand-to-hand combat.

---

## 5. Walk Cycle Synthesis & Animation

The walk cycle generator (`generateWalkCycleFrames()`) automatically transforms any static 32x32 sprite into a complete **4-directional $\times$ 4-frame animated walk cycle**:

```
                  ┌──────────────────────┐
                  │ 32x32 Source Sprite  │
                  └──────────┬───────────┘
                             │
            ┌────────────────┴────────────────┐
            ▼                                 ▼
      Front & Back Gait                 Lateral Profiles
    (down_0..3 & up_0..3)             (left_0..3 & right_0..3)
 ┌─────────────────────────┐       ┌─────────────────────────┐
 │ Frame 0: Neutral        │       │ Frame 0: Profile base   │
 │ Frame 1: Left step +1y  │       │ Frame 1: Left stride    │
 │ Frame 2: Contact        │       │ Frame 2: Profile base   │
 │ Frame 3: Right step +1y │       │ Frame 3: Right stride   │
 └─────────────────────────┘       └─────────────────────────┘
```

### 5.1. Gait Cycle Mechanics
1. **Vertical Bobbing (`destY += bob`)**:
   - Frames 1 and 3 introduce a 1-pixel downward compression on torso, head, and accessories (`bob = 1`).
   - Frames 0 and 2 maintain neutral ground height (`bob = 0`).
2. **Leg Stride Displacement (`destX += stride`)**:
   - Lower pixels (`y >= 22`) belonging to the legs and boots are offset laterally:
     - **Frame 1**: Left foot shifts $-2\text{ px}$ (outward/forward stride), right foot shifts $+2\text{ px}$.
     - **Frame 3**: Left foot shifts $+2\text{ px}$, right foot shifts $-2\text{ px}$.
3. **Directional Perspectives**:
   - **`down`**: Forward-facing perspective; full eyes, visor, armor chestplate, and front tabards are visible.
   - **`up`**: Rear perspective; front facial features are mapped to helmet/head colors, and flowing back capes take visual precedence.
   - **`left` / `right`**: Profile views; sprite widths are scaled laterally toward the center axis (`destX = mid + (x - mid) * 0.7 ± 2`) with directional leg extensions.

---

## 6. Hand-Drawing Custom Sprites: Step-by-Step Tutorial

Players can freely draw their own characters from scratch using the in-browser canvas editor:

### Step 1: Open Sprite Studio
- Click the **🎨 Sprite Studio** button in the top HUD of the game viewport, or
- Select the **🎨 Sprites** tab in the IDE workspace (or press `Alt+0`).

### Step 2: Select Canvas Size & Clear
- Toggle between **16x16** (retro 8-bit classic style) or **32x32** (full 16-bit detail).
- Click **🗑️ Clear** to wipe the canvas to transparent, or click **🎲 Randomize Archetype** to generate an initial base to modify.

### Step 3: Pick Colors from the DB32 Palette
- Click any of the 32 color swatches in the DawnBringer palette section.
- The active color preview updates immediately with the hex code (e.g. `#EEC39A`).

### Step 4: Use Drawing Tools
- **✏️ Pencil**: Click and drag across the canvas to place individual pixels.
- **🧹 Eraser**: Click or drag to erase pixels back to transparent (`null`).
- **🪣 Bucket**: Flood fill contiguous areas with the current color.
- **💧 Dropper**: Click any existing pixel on the canvas to sample its color.
- **↩️ Undo**: Revert accidental strokes (supports up to 30 history steps).
- **📐 Grid**: Toggle grid guide lines for precision alignment.

### Step 5: Check Live Previews
- The **1x**, **2x**, and **4x** previews display real-time scaling.
- The **Walk Cycle** preview continuously animates your sprite in real time so you can inspect how the sprite looks in motion!

---

## 7. Live Game Injection & Lead Party Integration

When you are happy with your creation:
1. Select which party member to assign the avatar to in the **Target Party Member** dropdown (defaults to lead party member, e.g. *Optimizer*).
2. Click **⭐ Apply to Lead Party Member**.
3. The engine instantly:
   - Synthesizes all 16 walk cycle frames across 4 directions.
   - Injects the sprite into `PixelForge.setCustomPlayerSprite()`.
   - Associates the archetype data with `player.party[0]`.
   - Plays a retro chime (`playSfx("level_up")`).
   - Immediately calls `drawMap()` to re-render the player on the game canvas.
4. Walk around Outpost Zero or the overworld using `WASD` or Arrow Keys to experience your hand-drawn or procedurally generated hero in the living game world!

---

## 8. Exporting, Importing, and Sharing

### Exporting PNG
- Click **💾 Export PNG** to download a crisp 4x scaled 128x128 PNG file (`hero_sprite_32x32.png`) suitable for sharing on Discord or forums.

### Exporting & Importing Hex Code / JSON
- Click **📋 Export Hex / JSON** to serialize the entire pixel grid into a lightweight JSON string and automatically copy it to your clipboard.
- To reload a previously designed sprite:
  1. Paste the JSON string into the text area.
  2. Click **📥 Import Hex / JSON**.
  3. The canvas restores every pixel with full undo support!

---

## 9. Automated Testing & Verification

The sprite engine is verified via deterministic automated tests:

```bash
# Run headless Sprite Studio test suite
node tests/test_sprite_studio.js
```

The test suite validates:
- Exactly 32 distinct, valid hex colors in `DB32_PALETTE`.
- Canvas bounds, resizing, pencil, eraser, flood fill, and undo operations.
- Procedural rendering of all 4 stances, 6 hairstyles/helms, 4 armors, 5 weapons, and 4 accessories.
- Walk cycle frame transformations (stride offsets and vertical bobbing).
- Live runtime injection into `PixelForge` and lead party member fallback resilience.
