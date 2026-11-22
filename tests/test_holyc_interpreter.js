// tests/test_holyc_interpreter.js
"use strict";

const assert = require("assert");
const { loadApp } = require("./app_harness");

const { sandbox, get } = loadApp();

const HolyC = get("HolyC");
assert(HolyC, "HolyC interpreter must exist in app.js");

// Test 1: Bare String
let output = "";
HolyC.run('"Divine OS\\n";', (s) => { output += s; });
assert.strictEqual(output.trim(), "Divine OS", "Bare string output mismatch");

// Test 2: Print formatting
output = "";
HolyC.run('Print("Val: %d, Str: %s\\n", 42, "Sacred");', (s) => { output += s; });
assert.strictEqual(output.trim(), "Val: 42, Str: Sacred", "Formatted Print mismatch");

// Test 3: Math and variables
output = "";
const res = HolyC.run("I64 a = 15; I64 b = 25; a + b;", (s) => { output += s; });
assert.strictEqual(res, 40, "Arithmetic execution failed");

// Test 4: Loop summation
output = "";
const loopRes = HolyC.run("let sum = 0; for (I64 i = 1; i <= 10; i++) { sum += i; } sum;", (s) => { output += s; });
assert.strictEqual(loopRes, 55, "Loop calculation failed");

// Test 5: Built-in GodWord
output = "";
const word = HolyC.run("GodWord;", (s) => { output += s; });
assert(word && typeof word === "string", "GodWord should return a string");
assert(output.includes("GodWord ->"), "GodWord log mismatch");

// Test 6: Built-in Dir
output = "";
HolyC.run("Dir;", (s) => { output += s; });
assert(output.includes("Directory of ::/"), "Dir should list directory");
assert(output.includes("::/Apps/Oracle.HC"), "Dir missing Oracle.HC");

console.log("PASS test_holyc_interpreter");
