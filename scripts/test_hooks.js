#!/usr/bin/env node
import assert from "node:assert/strict";
import {
  normalizeStem,
  normalizeCheckWord,
  sanitizeDefinition,
  extractDefinitionXrefs,
  resolveDefinition,
  findHooks,
  compareFrontBack,
  compareFrontBackBoth,
} from "../docs/hook-logic.js";

assert.equal(normalizeStem("pi!"), "PI");
assert.equal(normalizeStem("abcdefghijklmnopq"), "ABCDEFGHIJKLMN"); // max 14
assert.equal(normalizeCheckWord("qi!"), "QI");
assert.equal(normalizeCheckWord("abcdefghijklmnoX"), "ABCDEFGHIJKLMNO"); // max 15

assert.equal(
  sanitizeDefinition("a Greek letter [n PIS] / to jumble or disorder [v PIED, PIEING, PIES, PIING]"),
  "a Greek letter / to jumble or disorder"
);
assert.equal(sanitizeDefinition("an {advertisement=n} [n ADS]"), "an");
assert.equal(sanitizeDefinition("<retain=v> [v]"), "");
assert.equal(
  sanitizeDefinition("to hoist an anchor to the cathead [v CATS, CATTED, CATTING]"),
  "to hoist an anchor to the cathead"
);
assert.equal(
  sanitizeDefinition("to move by rapid steps [v RAN, RUNNING, RUNS] : RUNNABLE [adj], RUNNER [n]"),
  "to move by rapid steps"
);

assert.deepEqual(extractDefinitionXrefs("<pavlova=n> [n]"), ["PAVLOVA"]);
assert.deepEqual(extractDefinitionXrefs("one that {runs=v} [n RUNNERS]"), ["RUNS"]);
assert.equal(
  resolveDefinition("PAVLOVAS", {
    PAVLOVAS: "<pavlova=n> [n]",
    PAVLOVA: "a meringue dessert [n PAVLOVAS]",
  }),
  "a meringue dessert"
);
assert.equal(
  resolveDefinition("RETAINS", {
    RETAINS: "<retain=v> [v]",
    RETAIN: "to keep possession of [v RETAINED, RETAINING, RETAINS] : RETAINER [n]",
  }),
  "to keep possession of"
);

const words = [
  "PI",
  "PIC",
  "PIE",
  "PIG",
  "SPIN",
  "EPIC",
  "COPI",
  "TIPI",
  "APIAN",
  "SPIV",
  "ASPIRE",
  "SPIRE",
  "UPPILE",
];

const { front, back, frontBack } = findHooks("PI", words);

assert.ok(front.some((r) => r.label === "CO" && r.word === "COPI"));
assert.ok(front.some((r) => r.label === "TI" && r.word === "TIPI"));
assert.ok(back.some((r) => r.label === "C" && r.word === "PIC"));
assert.ok(back.some((r) => r.label === "E" && r.word === "PIE"));
assert.ok(frontBack.some((r) => r.label === "S+N" && r.word === "SPIN"));
assert.ok(frontBack.some((r) => r.label === "E+C" && r.word === "EPIC"));
assert.ok(frontBack.some((r) => r.label === "A+AN" && r.word === "APIAN"));

// Front sort: shorter hooks first
const frontLens = front.map((r) => r.hookLen);
assert.deepEqual(frontLens, [...frontLens].sort((a, b) => a - b));

// FB sort: total asc, then frontLen desc
const fb = [
  { label: "A+ED", word: "X", hookLen: 3, frontLen: 1 },
  { label: "AB+D", word: "X", hookLen: 3, frontLen: 2 },
  { label: "A+D", word: "X", hookLen: 2, frontLen: 1 },
  { label: "AD+ED", word: "X", hookLen: 4, frontLen: 2 },
].sort(compareFrontBackBoth);
assert.deepEqual(
  fb.map((r) => r.label),
  ["A+D", "AB+D", "A+ED", "AD+ED"]
);

const fb2 = [
  { label: "D", word: "Z", hookLen: 1 },
  { label: "AB", word: "Y", hookLen: 2 },
  { label: "B", word: "X", hookLen: 1 },
].sort(compareFrontBack);
assert.deepEqual(
  fb2.map((r) => r.label),
  ["B", "D", "AB"]
);

// Stem itself not listed as a hook of itself
assert.ok(!front.some((r) => r.word === "PI"));
assert.ok(!back.some((r) => r.word === "PI"));

console.log("ok — hook find/sort tests passed");
