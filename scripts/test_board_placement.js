#!/usr/bin/env node
/** Unit checks for blanks, board parens, and 9-letter spacing. */

import assert from "node:assert/strict";
import {
  normalizeTyped,
  parseRack,
  letterCounts,
  formatWord,
  formatBoardPair,
  sevenPlacement,
  eightBoardPlacement,
  nineBoardPlacement,
  search,
} from "../docs/bingo-logic.js";

assert.equal(normalizeTyped("aeinrt?"), "AEINRT?");
assert.equal(normalizeTyped("??ABC??"), "??ABC");
assert.equal(normalizeTyped("A?B?C?D"), "A?B?CD");
assert.equal(normalizeTyped("abcdefg?"), "ABCDEFG");
assert.equal(parseRack("AEINRT?").blanks, 1);
assert.equal(parseRack("AEINR??").blanks, 2);

{
  const p = sevenPlacement("RETAINS", letterCounts("AEINRT"), 1);
  assert.ok(p);
  assert.equal(p.display, "RETAINs");
}

assert.equal(formatBoardPair("A", "N", 0), "A N");
assert.equal(formatBoardPair("A", "N", 1), "A _ N");
assert.equal(formatBoardPair("A", "N", 2), "A _ _ N");
assert.equal(formatWord("CENTRALS", [0], []), "(C)ENTRALS");
assert.equal(formatWord("ANCESTRAL", [1, 3], []), "A(N)C(E)STRAL");
assert.equal(formatWord("ANCESTRAL", [1, 2], []), "A(NC)ESTRAL");
assert.equal(formatWord("RETAINS", [], [6]), "RETAINs");
assert.equal(formatWord("CENTRALS", [0], [7]), "(C)ENTRALs");

{
  const p = eightBoardPlacement("CANISTER", letterCounts("AEINRT"), 1);
  assert.ok(p);
  assert.equal(p.letter, "C");
  assert.equal(p.display, "(C)ANIsTER");
}

{
  const p = nineBoardPlacement("ABCDEFGHI", letterCounts("ABDFGHI"), 0);
  assert.equal(p.label, "C _ E");
  assert.equal(p.display, "AB(C)D(E)FGHI");
}
{
  const p = nineBoardPlacement("ABCDEFGHI", letterCounts("ADEFGHI"), 0);
  assert.equal(p.label, "B C");
  assert.equal(p.display, "A(BC)DEFGHI");
}
{
  const p = nineBoardPlacement("RETAINERS", letterCounts("AEINRTS"), 0);
  assert.equal(p.gaps, 0);
  assert.equal(p.label, "R E");
  assert.equal(p.display, "(RE)TAINERS");
}

{
  const index = {
    7: { AEINRST: ["RETAINS", "STAINER"] },
    8: { ACEINRST: ["CANISTER", "SCANTIER"], AEINRRST: ["RESTRAIN"] },
    9: { AEEINRRST: ["RETAINERS"] },
  };
  const result = search(index, parseRack("AEINRT?"));
  const seven = result.sevens.find((x) => x.word === "RETAINS");
  assert.ok(seven);
  assert.equal(seven.display, "RETAINs");

  const cGroup = result.eightsByLetter.find((g) => g.letter === "C");
  assert.ok(cGroup);
  const can = cGroup.items.find((x) => x.word === "CANISTER");
  assert.equal(can.display, "(C)ANIsTER");

  const nine = result.ninesByBoard.flatMap((g) => g.items).find((x) => x.word === "RETAINERS");
  assert.ok(nine);
  assert.ok(nine.display.includes("("));
}

console.log("ok — blank / board display tests passed");
