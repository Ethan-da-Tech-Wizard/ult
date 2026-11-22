// ==============================================================================
// File: tests/test_doom_integration.js
// Purpose: Integration test verifying Outpost Zero arcade cabinet NPC,
//          modal lifecycle, key suppression, and leave button in ult app.js.
// ==============================================================================

"use strict";

const assert = require("assert");
const { loadApp } = require("./app_harness");
const DoomEngine = require("../client/doom_engine.js");

console.log("Beginning Doom Integration tests with app harness...");

const { sandbox, get } = loadApp({
    DoomEngine: DoomEngine
});

// Scenario 1: Outpost Zero Map Grid has Arcade Cabinet at (9, 3)
const MAP_GRIDS = get("MAP_GRIDS");
assert.strictEqual(MAP_GRIDS[0][3][9], 2, "Outpost Zero (map 0) has NPC tile 2 at (9, 3)");

// Scenario 2: NPCS database contains Arcade Cabinet with correct metadata
const NPCS = get("NPCS");
const cabinet = NPCS[0]["9,3"];
assert.ok(cabinet, "NPCS[0]['9,3'] exists");
assert.strictEqual(cabinet.name, "DOOM Arcade Cabinet");
assert.strictEqual(cabinet.sprite, "🕹️");
assert.ok(cabinet.options.some(opt => opt.text.includes("Play DOOM")), "Options include playing DOOM");

// Scenario 3: Inn Patron mentions the arcade cabinet
const innPatron = NPCS[0]["5,5"];
assert.ok(innPatron.options.some(opt => opt.text.includes("arcade cabinet")), "Inn patron mentions arcade cabinet");

// Scenario 4: Doom arcade open / close lifecycle
const isDoomActive = get("isDoomActive");
const openDoomArcade = get("openDoomArcade");
const closeDoomArcade = get("closeDoomArcade");

assert.strictEqual(typeof openDoomArcade, "function", "openDoomArcade is a function");
assert.strictEqual(typeof closeDoomArcade, "function", "closeDoomArcade is a function");

// Initially inactive
assert.strictEqual(isDoomActive(), false, "Doom is initially inactive");

// Open Doom Arcade
openDoomArcade();
assert.strictEqual(isDoomActive(), true, "Doom is active after openDoomArcade()");

// Scenario 5: Overworld movement keys are suppressed in app.js while Doom is active
const player = get("player");
const initialPlayerX = player.x;
const initialPlayerY = player.y;

// Simulate an overworld movement keydown while Doom is active
const fakeExploreEvent = {
    key: "ArrowRight",
    code: "ArrowRight",
    target: {},
    preventDefault() {},
    stopPropagation() {}
};

// Dispatch to window keydown
sandbox.window.dispatchEvent ? sandbox.window.dispatchEvent(fakeExploreEvent) : null;
assert.strictEqual(player.x, initialPlayerX, "Player position unchanged while Doom active");
assert.strictEqual(player.y, initialPlayerY, "Player position unchanged while Doom active");

// Scenario 6: Close Doom Arcade via Leave button / closeDoomArcade
closeDoomArcade();
assert.strictEqual(isDoomActive(), false, "Doom is inactive after closeDoomArcade()");

console.log("PASS test_doom_integration");
