// tests/test_templeos_immersion.js
// Regression test for TempleOS Fullscreen Safety Wizard, Emergency Exit Chord, and Shrine Hot-Porting
"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { loadApp } = require("./app_harness");

const { sandbox, get } = loadApp();

// Test 1: Window methods exist
assert.strictEqual(typeof sandbox.openTempleOsSafetyWizard, "function", "openTempleOsSafetyWizard missing");
assert.strictEqual(typeof sandbox.closeTempleOsSafetyWizard, "function", "closeTempleOsSafetyWizard missing");
assert.strictEqual(typeof sandbox.launchTempleOsFullscreen, "function", "launchTempleOsFullscreen missing");
assert.strictEqual(typeof sandbox.closeTempleOsFullscreen, "function", "closeTempleOsFullscreen missing");

// Test 2: Deity Terry Shrine at Map 0 (2,7)
const NPCS = get("NPCS");
assert(NPCS && NPCS[0], "NPCS[0] must exist");
const terryShrine = NPCS[0]["2,7"];
assert(terryShrine, "Deity Terry Shrine at 2,7 missing");
assert.strictEqual(terryShrine.name, "Deity Terry Shrine");
assert(Array.isArray(terryShrine.options), "Terry shrine options must be an array");

const hotPortOpt = terryShrine.options.find(o => o.text && o.text.includes("Hot-Port to Fullscreen TempleOS"));
assert(hotPortOpt, "Missing Hot-Port option on Terry Shrine");
assert.strictEqual(typeof hotPortOpt.action, "function", "Hot-Port option must have action callback");

const wisdomOpt = terryShrine.options.find(o => o.text && o.text.includes("GodWord Oracle"));
assert(wisdomOpt, "Missing GodWord Oracle / Wisdom option on Terry Shrine");
assert.strictEqual(typeof wisdomOpt.action, "function", "GodWord option must have action callback");

// Test 3: Execute wisdom action without throwing
let lastDialogueSpeaker = null;
let lastDialogueText = null;
sandbox.showDialogue = (speaker, text) => {
    lastDialogueSpeaker = speaker;
    lastDialogueText = text;
};
wisdomOpt.action();
assert.strictEqual(lastDialogueSpeaker, "Deity Terry Shrine");
assert(lastDialogueText && lastDialogueText.includes("GodWord Oracle:"), "Dialogue text should include GodWord");
assert(lastDialogueText.includes("Terry's Voice:"), "Dialogue text should include Terry quote");

// Test 4: Verify templeos.html has emergency exit chord and postMessage
const templeosHtml = fs.readFileSync(path.join(__dirname, "..", "client", "templeos.html"), "utf8");
assert(templeosHtml.includes("TEMPLEOS_EXIT"), "templeos.html missing TEMPLEOS_EXIT postMessage");
assert(templeosHtml.includes("Ctrl+Alt+Shift+Esc"), "templeos.html missing exit chord badge/text");
assert(templeosHtml.includes("ctrlKey && e.altKey && e.shiftKey"), "templeos.html missing 4-key chord keydown check");

// Test 5: Verify index.html has modal and overlay
const indexHtml = fs.readFileSync(path.join(__dirname, "..", "client", "index.html"), "utf8");
assert(indexHtml.includes('id="templeos-safety-modal"'), "index.html missing templeos-safety-modal");
assert(indexHtml.includes('id="templeos-fullscreen-overlay"'), "index.html missing templeos-fullscreen-overlay");
assert(indexHtml.includes('id="btn-templeos-safety-launch"'), "index.html missing safety launch button in toolbar");
assert(indexHtml.includes("Ctrl + Alt + Shift + Esc"), "index.html missing chord display");

// Test 6: Verify TEMPLEOS_EMULATION.md exists and contains open-source licenses
const docPath = path.join(__dirname, "..", "docs", "TEMPLEOS_EMULATION.md");
assert(fs.existsSync(docPath), "docs/TEMPLEOS_EMULATION.md must exist");
const docContent = fs.readFileSync(docPath, "utf8");
assert(docContent.includes("Public Domain"), "Doc must state Public Domain for TempleOS");
assert(docContent.includes("Aiwnios"), "Doc must mention Aiwnios");
assert(docContent.includes("QEMU"), "Doc must mention QEMU");
assert(docContent.includes("Ctrl + Alt + Shift + Esc"), "Doc must explain emergency exit chord");

console.log("PASS test_templeos_immersion");
