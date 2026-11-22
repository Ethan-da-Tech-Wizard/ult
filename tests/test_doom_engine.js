// ==============================================================================
// File: tests/test_doom_engine.js
// Purpose: Unit verification and test harness for client/doom_engine.js
//          Confirms clean startup, raycasting, DDA projection, doors, weapons,
//          audio triggers, key capture, and clean exit without leaking listeners.
// ==============================================================================

"use strict";

const assert = require("assert");
const DoomEngine = require("../client/doom_engine.js");

console.log("Beginning DoomEngine test suite...");

// Test 1: Instantiation & Asset Generation
{
    const engine = new DoomEngine();
    assert.ok(engine, "DoomEngine instance created");
    assert.strictEqual(engine.mapWidth, 20, "Map width should be 20");
    assert.strictEqual(engine.mapHeight, 16, "Map height should be 16");
    assert.ok(engine.textureAtlas.textures.length >= 6, "Wall textures generated");
    assert.ok(engine.textureAtlas.flats.length >= 3, "Floor/ceiling flats generated");
    assert.ok(engine.spriteAtlas.sprites.barrel, "Barrel sprite generated");
    assert.ok(engine.spriteAtlas.sprites.zombieman_walk, "Zombieman sprite generated");
    assert.ok(engine.spriteAtlas.sprites.imp_walk, "Imp sprite generated");
    assert.strictEqual(engine.player.health, 100, "Initial player health 100");
    console.log("✓ Test 1: Instantiation & procedural generation PASSED");
}

// Test 2: Mounting & Mock Canvas Buffer
{
    const mockContext = {
        fillStyle: '',
        font: '',
        fillText: () => {},
        putImageData: (img) => { mockContext.lastImg = img; }
    };
    const mockCanvas = {
        width: 0,
        height: 0,
        getContext: () => mockContext
    };

    let exited = false;
    const engine = new DoomEngine();
    engine.mount(mockCanvas, {
        onExit: () => { exited = true; }
    });

    assert.strictEqual(mockCanvas.width, 320, "Canvas width set to 320");
    assert.strictEqual(mockCanvas.height, 200, "Canvas height set to 200");
    assert.ok(engine.buffer instanceof Uint32Array, "Render buffer allocated");
    assert.strictEqual(engine.buffer.length, 320 * 200, "Buffer size matches 320x200");

    // Execute one render cycle
    engine.render();
    assert.ok(engine.zBuffer[160] > 0, "Raycaster computed positive depth at center screen");
    console.log("✓ Test 2: Canvas mount & 3D raycasting render cycle PASSED");
}

// Test 3: Player Movement & Collision Detection
{
    const engine = new DoomEngine();
    engine.mount(null);

    const startX = engine.player.x;
    const startY = engine.player.y;

    // Simulate pressing 'W'
    engine.keys['KeyW'] = true;
    engine.update(0.1); // 100ms delta time
    engine.keys['KeyW'] = false;

    assert.ok(engine.player.x > startX || engine.player.y > startY || engine.player.bobTimer > 0,
        "Player moved forward or initiated bobbing");

    // Test collision against solid wall
    assert.strictEqual(engine.isSolid(0.5, 0.5), true, "(0,0) perimeter tile is solid");
    assert.strictEqual(engine.isSolid(2.5, 2.5), false, "(2,2) starting open room is not solid");
    console.log("✓ Test 3: Player physics & collision resolution PASSED");
}

// Test 4: Sliding Blast Doors
{
    const engine = new DoomEngine();
    engine.mount(null);

    // Door at (2, 4) in default map
    const door = engine.doors["2,4"];
    assert.ok(door, "Door registered at (2,4)");
    assert.strictEqual(door.state, "closed");
    assert.strictEqual(door.offset, 0.0);

    // Position player right before door facing it (south)
    engine.player.x = 2.5;
    engine.player.y = 3.2;
    engine.player.angle = Math.PI / 2; // facing positive Y (down)

    engine.tryOpenDoor();
    assert.strictEqual(door.state, "opening", "Door entered opening state on interaction");

    // Advance door animation
    engine.update(0.5);
    assert.ok(door.offset > 0.0, "Door sliding offset increased");

    // Fully open door
    engine.update(1.0);
    assert.strictEqual(door.offset, 1.0, "Door fully open");
    assert.strictEqual(door.state, "open", "Door in open state");
    console.log("✓ Test 4: Sliding blast doors PASSED");
}

// Test 5: Weapons, Ammo, Recoil & Switching
{
    const engine = new DoomEngine();
    engine.mount(null);
    engine.start();

    assert.strictEqual(engine.player.activeWeapon, 2, "Default weapon is shotgun");
    const initialShells = engine.player.weapons[2].ammo;

    // Fire shotgun
    engine.keys['Space'] = true;
    engine.update(0.016);
    engine.keys['Space'] = false;

    assert.strictEqual(engine.player.weapons[2].ammo, initialShells - 1, "Shotgun ammo decremented");
    assert.ok(engine.player.muzzleFlash > 0, "Muzzle flash illuminated");
    assert.ok(engine.player.fireTimer > 0, "Shotgun cooldown triggered");

    // Switch to pistol
    const fakeEvent = { code: 'Digit1', key: '1', preventDefault() {}, stopPropagation() {} };
    engine.boundKeyDown(fakeEvent);
    assert.strictEqual(engine.player.activeWeapon, 1, "Switched to Pistol on '1'");
    engine.stop();
    console.log("✓ Test 5: Weapons, ammo & hotkey switching PASSED");
}

// Test 6: Sprites & Explosive Barrel Damage
{
    const engine = new DoomEngine();
    engine.mount(null);

    // Barrel at (7.5, 2.5)
    const barrel = engine.sprites.find(s => s.type === 'barrel');
    assert.ok(barrel, "Barrel sprite found");
    assert.strictEqual(barrel.state, 'idle');

    // Simulate barrel taking lethal damage
    engine.player.x = 5.0;
    engine.player.y = 2.5;
    engine.player.angle = 0; // facing barrel
    engine.explodeBarrel(barrel);

    assert.strictEqual(barrel.state, 'dead', "Barrel exploded into dead/explosion state");
    console.log("✓ Test 6: Explosive barrel physics & splash PASSED");
}

// Test 7: Clean Key Capture & Unhijacked Exit
{
    let exitTriggered = false;
    const engine = new DoomEngine();
    engine.mount(null, {
        onExit: () => { exitTriggered = true; }
    });

    engine.start();
    assert.strictEqual(engine.running, true, "Engine running");

    // Simulate Escape key press
    let defaultPrevented = false;
    let propagationStopped = false;
    const escEvent = {
        code: 'Escape',
        key: 'Escape',
        preventDefault: () => { defaultPrevented = true; },
        stopPropagation: () => { propagationStopped = true; }
    };

    engine.boundKeyDown(escEvent);

    assert.strictEqual(defaultPrevented, true, "Default prevented on Doom key");
    assert.strictEqual(propagationStopped, true, "Propagation stopped on Doom key");
    assert.strictEqual(exitTriggered, true, "Exit callback cleanly triggered");
    assert.strictEqual(engine.running, false, "Engine loop halted");

    // Verify destroy cleans up
    engine.destroy();
    assert.strictEqual(engine.canvas, null, "Canvas unmounted");
    assert.strictEqual(engine.buffer, null, "Buffer released");
    console.log("✓ Test 7: Clean key capture, unhijacked exit & teardown PASSED");
}

console.log("\nALL DOOM ENGINE UNIT TESTS PASSED SUCCESSFULLY!");
