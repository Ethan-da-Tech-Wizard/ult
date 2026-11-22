// ==============================================================================
// Test: test_sprite_studio.js
// Purpose: Deterministic headless unit & integration test suite for Sprite Studio,
//          DB32 color palette, procedural archetype randomizer, walk-cycle synthesis,
//          and live game integration with PixelForge.
// ==============================================================================

const assert = require('assert');
const path = require('path');

// Require Sprite Studio & PixelForge
const {
    DB32_PALETTE,
    ARCHETYPES,
    SpriteCanvas,
    generateWalkCycleFrames,
    SpriteStudio
} = require('../client/sprite_studio.js');

const PixelForge = require('../client/pixel_forge.js');

let testsPassed = 0;
let testsFailed = 0;

function it(desc, fn) {
    try {
        fn();
        console.log(`  ✓ ${desc}`);
        testsPassed++;
    } catch (err) {
        console.error(`  ✗ ${desc}:`, err.message);
        testsFailed++;
    }
}

console.log('=== Running Sprite Studio Test Suite ===\n');

// 1. DB32 Palette Tests
console.log('--- DB32 Harmonized Palette ---');
it('should define exactly 32 distinct colors in the DB32 palette', () => {
    assert.strictEqual(DB32_PALETTE.length, 32);
    const hexSet = new Set(DB32_PALETTE.map(c => c.hex.toLowerCase()));
    assert.strictEqual(hexSet.size, 32, 'All 32 palette colors must be distinct');
});

it('should contain valid 7-character hex codes (#RRGGBB)', () => {
    const hexRegex = /^#[0-9a-fA-F]{6}$/;
    DB32_PALETTE.forEach(c => {
        assert(hexRegex.test(c.hex), `Invalid hex format: ${c.hex} for ${c.name}`);
        assert(typeof c.name === 'string' && c.name.length > 0, `Color must have name: ${c.hex}`);
    });
});

it('should contain core character tones (beige, peach, gold, cyan, indigo)', () => {
    const hexes = DB32_PALETTE.map(c => c.hex.toLowerCase());
    assert(hexes.includes('#eec39a'), 'Must contain DB32 beige / skin');
    assert(hexes.includes('#d9a066'), 'Must contain DB32 peach / tan');
    assert(hexes.includes('#fbf236'), 'Must contain DB32 dark yellow / gold');
    assert(hexes.includes('#5fcde4'), 'Must contain DB32 pale cyan');
    assert(hexes.includes('#3f3f74'), 'Must contain DB32 navy');
});

// 2. SpriteCanvas Grid & Tool Tests
console.log('\n--- SpriteCanvas Model & Drawing Tools ---');
it('should initialize a 32x32 empty canvas grid by default', () => {
    const canvas = new SpriteCanvas(32);
    assert.strictEqual(canvas.size, 32);
    assert.strictEqual(canvas.grid.length, 32);
    assert.strictEqual(canvas.grid[0].length, 32);
    assert.strictEqual(canvas.getPixel(15, 15), null);
});

it('should draw pixels with pencil and clear with eraser', () => {
    const canvas = new SpriteCanvas(32);
    canvas.setPixel(10, 12, '#eec39a');
    assert.strictEqual(canvas.getPixel(10, 12), '#eec39a');
    assert.strictEqual(canvas.getPixel(11, 12), null);

    // Eraser (sets null)
    canvas.setPixel(10, 12, null);
    assert.strictEqual(canvas.getPixel(10, 12), null);
});

it('should support 16x16 / 32x32 dimension scaling', () => {
    const canvas = new SpriteCanvas(16);
    assert.strictEqual(canvas.size, 16);
    canvas.setPixel(8, 8, '#fbf236');

    // Scale up to 32x32
    canvas.setSize(32);
    assert.strictEqual(canvas.size, 32);
    assert.strictEqual(canvas.getPixel(16, 16), '#fbf236', 'Pixel at 8,8 scaled 2x to 16,16');
    assert.strictEqual(canvas.getPixel(17, 17), '#fbf236');
});

it('should perform breadth-first flood fill (bucket)', () => {
    const canvas = new SpriteCanvas(16);
    // Draw an enclosed box
    for (let i = 2; i <= 6; i++) {
        canvas.setPixel(2, i, '#000000');
        canvas.setPixel(6, i, '#000000');
        canvas.setPixel(i, 2, '#000000');
        canvas.setPixel(i, 6, '#000000');
    }
    // Flood fill inside box at (4, 4)
    canvas.floodFill(4, 4, '#5fcde4');
    assert.strictEqual(canvas.getPixel(4, 4), '#5fcde4');
    assert.strictEqual(canvas.getPixel(3, 3), '#5fcde4');
    assert.strictEqual(canvas.getPixel(5, 5), '#5fcde4');
    // Perimeter boundary remains black
    assert.strictEqual(canvas.getPixel(2, 4), '#000000');
    // Outside remains empty null
    assert.strictEqual(canvas.getPixel(0, 0), null);
});

it('should support undo operations', () => {
    const canvas = new SpriteCanvas(16);
    canvas.setPixel(5, 5, '#df7126');
    canvas.pushHistory();

    canvas.setPixel(5, 5, '#639bff');
    canvas.pushHistory();
    assert.strictEqual(canvas.getPixel(5, 5), '#639bff');

    const undone = canvas.undo();
    assert(undone);
    assert.strictEqual(canvas.getPixel(5, 5), '#df7126');
});

it('should serialize to compact JSON and restore losslessly', () => {
    const canvas = new SpriteCanvas(16);
    canvas.setPixel(4, 4, '#ac3232');
    canvas.setPixel(12, 12, '#6abe30');
    const json = canvas.serializeToCompactJson();
    assert(typeof json === 'string' && json.length > 50);

    const canvas2 = new SpriteCanvas(16);
    const loaded = canvas2.loadFromJson(json);
    assert(loaded);
    assert.strictEqual(canvas2.getPixel(4, 4), '#ac3232');
    assert.strictEqual(canvas2.getPixel(12, 12), '#6abe30');
    assert.strictEqual(canvas2.getPixel(0, 0), null);
});

// 3. Procedural Archetype Randomizer Tests
console.log('\n--- Procedural Archetypes & Mix-and-Match Generator ---');
it('should provide all 4 required base stances: human, elf, automaton, cyborg', () => {
    const stances = ARCHETYPES.stances;
    assert(stances.human, 'Must have human');
    assert(stances.elf, 'Must have elf');
    assert(stances.automaton, 'Must have automaton');
    assert(stances.cyborg, 'Must have cyborg');

    // Test each stance renders into a grid
    Object.keys(stances).forEach(key => {
        const canvas = new SpriteCanvas(32);
        stances[key].render(canvas.grid, 32);
        // Ensure non-empty
        const filled = canvas.grid.flat().filter(p => p !== null);
        assert(filled.length >= 20, `${key} stance must draw at least 20 pixels, found ${filled.length}`);
    });
});

it('should provide hairstyles/helms: knight visor, wizard hood, rogue bandana, wild curls', () => {
    const helms = ARCHETYPES.helms;
    ['knight_visor', 'wizard_hood', 'rogue_bandana', 'wild_curls'].forEach(k => {
        assert(helms[k], `Must have ${k}`);
        const canvas = new SpriteCanvas(32);
        helms[k].render(canvas.grid, 32);
        const filled = canvas.grid.flat().filter(p => p !== null);
        assert(filled.length >= 10, `${k} must draw pixels`);
    });
});

it('should provide armor/robes: plate cuirass, mystic robes, scout tunic, cyber vest', () => {
    const armors = ARCHETYPES.armors;
    ['plate_cuirass', 'mystic_robes', 'scout_tunic', 'cyber_vest'].forEach(k => {
        assert(armors[k], `Must have ${k}`);
        const canvas = new SpriteCanvas(32);
        armors[k].render(canvas.grid, 32);
        const filled = canvas.grid.flat().filter(p => p !== null);
        assert(filled.length >= 15, `${k} must draw pixels`);
    });
});

it('should provide weapons: broadsword, crystal staff, twin daggers, tower shield', () => {
    const weapons = ARCHETYPES.weapons;
    ['broadsword', 'crystal_staff', 'twin_daggers', 'tower_shield'].forEach(k => {
        assert(weapons[k], `Must have ${k}`);
        const canvas = new SpriteCanvas(32);
        weapons[k].render(canvas.grid, 32);
        const filled = canvas.grid.flat().filter(p => p !== null);
        assert(filled.length >= 8, `${k} must draw pixels`);
    });
});

it('should provide accessories: royal cape, quiver, satchel', () => {
    const acc = ARCHETYPES.accessories;
    ['royal_cape', 'quiver', 'satchel'].forEach(k => {
        assert(acc[k], `Must have ${k}`);
        const canvas = new SpriteCanvas(32);
        acc[k].render(canvas.grid, 32);
        const filled = canvas.grid.flat().filter(p => p !== null);
        assert(filled.length >= 5, `${k} must draw pixels`);
    });
});

it('should procedurally assemble random archetypes without crashing', () => {
    for (let i = 0; i < 10; i++) {
        const arch = SpriteStudio.randomizeArchetype();
        assert(arch.stance && ARCHETYPES.stances[arch.stance]);
        assert(arch.helm && ARCHETYPES.helms[arch.helm]);
        assert(arch.armor && ARCHETYPES.armors[arch.armor]);
        assert(arch.weapon && ARCHETYPES.weapons[arch.weapon]);
        assert(arch.accessory && ARCHETYPES.accessories[arch.accessory]);

        const totalPixels = SpriteStudio.model.grid.flat().filter(p => p !== null).length;
        assert(totalPixels >= 50, `Randomized archetype must be substantial, got ${totalPixels} pixels`);
    }
});

// 4. Walk Cycle Synthesis Tests
console.log('\n--- 4-Directional Walk Cycle Generator ---');
it('should generate 4 directions (down, up, left, right) each with 4 animation frames', () => {
    SpriteStudio.assembleArchetype();
    const frames = generateWalkCycleFrames(SpriteStudio.model.grid, 32);

    const dirs = ['down', 'up', 'left', 'right'];
    dirs.forEach(dir => {
        for (let f = 0; f < 4; f++) {
            const key = `player_${dir}_${f}`;
            const shortKey = `${dir}_${f}`;
            assert(frames[key], `Missing walk frame ${key}`);
            assert(frames[shortKey], `Missing shortKey ${shortKey}`);
            assert.strictEqual(frames[key].width, 32);
            assert.strictEqual(frames[key].height, 32);
        }
    });
});

it('should apply stride and bobbing transformations between frame 0 and frame 1', () => {
    const canvas = new SpriteCanvas(32);
    // Set a boot pixel at (11, 26) and head pixel at (16, 6)
    canvas.setPixel(11, 26, '#334155');
    canvas.setPixel(16, 6, '#df7126');

    const frames = generateWalkCycleFrames(canvas.grid, 32);
    const f0 = frames['down_0'];
    const f1 = frames['down_1'];

    // In frame 1: left leg (x < 16) shifts stride (x: 11 - 2 = 9)
    // Head shifts bob (+1 y: 6 + 1 = 7)
    assert.strictEqual(f1._pixels[7][16], '#df7126', 'Head bobbed +1 y in frame 1');
    assert.strictEqual(f1._pixels[26][9], '#334155', 'Left boot shifted -2 x stride in frame 1');
});

// 5. Game Integration Tests with PixelForge
console.log('\n--- Live Game Injection with PixelForge ---');
it('should inject custom walk cycle frames into PixelForge', () => {
    const originalSprite = PixelForge.getPlayerSprite('down', 0);
    assert(originalSprite, 'Original sprite should exist');

    // Generate custom frames from SpriteStudio
    const customFrames = generateWalkCycleFrames(SpriteStudio.model.grid, 32);
    PixelForge.setCustomPlayerSprite(customFrames);

    // Retrieve player sprite from PixelForge
    const activeCustom = PixelForge.getPlayerSprite('down', 0);
    assert.strictEqual(activeCustom, customFrames['player_down_0']);
    assert.strictEqual(PixelForge.getPlayerSprite('left', 2), customFrames['player_left_2']);

    // Clear custom sprite and ensure fallback works
    PixelForge.clearCustomPlayerSprite();
    const restored = PixelForge.getPlayerSprite('down', 0);
    assert.strictEqual(restored, originalSprite);
});

it('should applyToLeadPartyMember() and return valid walk canvases', () => {
    const canvases = SpriteStudio.applyToLeadPartyMember();
    assert(canvases);
    assert(canvases['down_0']);
    assert(canvases['up_1']);
    assert(canvases['left_2']);
    assert(canvases['right_3']);
});

console.log('\n========================================');
console.log(`Results: ${testsPassed} passed, ${testsFailed} failed`);
console.log('========================================\n');

if (testsFailed > 0) {
    process.exit(1);
} else {
    console.log('ALL TESTS PASSED! 🎉');
    process.exit(0);
}
