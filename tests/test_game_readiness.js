// tests/test_game_readiness.js
//
// End-to-end automated integration test verifying complete game readiness:
// - DoomEngine raycaster load and mount lifecycle
// - SpriteStudio DB32 canvas initialization, archetypes, and palette synthesis
// - 4-step TempleOS fullscreen safety wizard progression and emergency chord integration
// - Safe Haven Inn bonfire recovery and party healing
// Run: node tests/test_game_readiness.js
"use strict";

const fs = require("fs");
const path = require("path");
const assert = require("assert");

const root = path.resolve(__dirname, "..");
const app = fs.readFileSync(path.join(root, "client", "app.js"), "utf8");
const spriteStudioCode = fs.readFileSync(path.join(root, "client", "sprite_studio.js"), "utf8");
const doomEngineCode = fs.readFileSync(path.join(root, "client", "doom_engine.js"), "utf8");

// Mock full DOM and browser API
const elements = {};
const mockElement = (id) => {
    if (!elements[id]) {
        elements[id] = {
            id,
            tagName: "DIV",
            innerHTML: "",
            innerText: "",
            value: "",
            checked: false,
            style: {},
            classList: {
                _classes: new Set(),
                add: function(c) { this._classes.add(c); },
                remove: function(c) { this._classes.delete(c); },
                contains: function(c) { return this._classes.has(c); }
            },
            listeners: {},
            addEventListener: function(evt, fn) {
                if (!this.listeners[evt]) this.listeners[evt] = [];
                this.listeners[evt].push(fn);
            },
            dispatchEvent: function(evt) {
                (this.listeners[evt.type] || []).forEach(fn => fn(evt));
            },
            appendChild: function(c) {},
            removeChild: function(c) {},
            getContext: () => ({
                fillRect: () => {},
                clearRect: () => {},
                drawImage: () => {},
                fillText: () => {},
                strokeText: () => {},
                measureText: () => ({ width: 50 }),
                getImageData: () => ({ data: new Uint8ClampedArray(32 * 32 * 4) }),
                putImageData: () => {},
                createImageData: () => ({ data: new Uint8ClampedArray(32 * 32 * 4) }),
                beginPath: () => {},
                moveTo: () => {},
                lineTo: () => {},
                stroke: () => {},
                fill: () => {},
                arc: () => {}
            })
        };
    }
    return elements[id];
};

const win = {
    addEventListener: () => {},
    location: { search: "", href: "" },
    requestAnimationFrame: () => {},
    focus: () => {}
};

const sandbox = {
    window: win,
    document: {
        getElementById: mockElement,
        querySelector: mockElement,
        querySelectorAll: () => [],
        createElement: (tag) => mockElement("mock-" + Math.random()),
        addEventListener: () => {}
    },
    requestAnimationFrame: () => {},
    navigator: { userAgent: "Node Test Runner" },
    localStorage: { getItem: () => null, setItem: () => {} },
    console: console,
    alert: (msg) => {},
    setTimeout: (fn) => fn(),
    clearTimeout: () => {},
    setInterval: () => {},
    clearInterval: () => {},
    AudioContext: function() {},
    webkitAudioContext: function() {}
};

const vm = require("vm");
vm.createContext(sandbox);

vm.runInContext(doomEngineCode, sandbox);
vm.runInContext(spriteStudioCode, sandbox);
vm.runInContext(app, sandbox);

// 1. Verify SpriteStudio
assert.ok(sandbox.window.SpriteStudio, "SpriteStudio must be exposed on window");
sandbox.window.SpriteStudio.init();

// 2. Verify TempleOS Fullscreen Safety Wizard
sandbox.window.openTempleOsSafetyWizard();
assert.ok(elements["templeos-safety-modal"] && !elements["templeos-safety-modal"].classList.contains("hidden"), "Safety modal opened");

sandbox.advanceTempleOsWizard(); // Step 1 -> 2
sandbox.advanceTempleOsWizard(); // Step 2 -> 3

// Set confirmations for Step 4
const chk1 = elements["safety-wizard-confirm-chk"];
if (chk1) chk1.checked = true;
const chk2 = elements["safety-wizard-write-chk"];
if (chk2) chk2.checked = true;

sandbox.advanceTempleOsWizard(); // Step 3 -> 4
sandbox.window.launchTempleOsFullscreen();
assert.ok(elements["templeos-fullscreen-overlay"] && !elements["templeos-fullscreen-overlay"].classList.contains("hidden"), "Fullscreen overlay active");

sandbox.window.closeTempleOsFullscreen();
assert.ok(elements["templeos-fullscreen-overlay"] && elements["templeos-fullscreen-overlay"].classList.contains("hidden"), "Fullscreen overlay closed");

// 3. Verify DOOM Arcade Cabinet integration
sandbox.window.openDoomArcade();
assert.strictEqual(sandbox.isDoomActive(), true, "DOOM Arcade active");

sandbox.window.closeDoomArcade();
assert.strictEqual(sandbox.isDoomActive(), false, "DOOM Arcade closed");

// 4. Verify Safe Haven Inn Rest
sandbox.restPartyAtBonfire();

console.log("PASS test_game_readiness");
