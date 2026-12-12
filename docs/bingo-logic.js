/** Shared Anagram / bingo display logic (no DOM). */

export const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
/** Max letters (A–Z / `?`) accepted in the Anagram field. */
export const RACK_MAX = 15;
/** Classic Scrabble bingo rack size (keeps 7/8/9 board-letter search). */
export const BINGO_RACK_LEN = 7;

export function signature(letters) {
  return Array.from(String(letters).toUpperCase()).sort().join("");
}

export function letterCounts(letters) {
  const counts = Object.create(null);
  for (const ch of String(letters).toUpperCase()) {
    if (ch === "?") continue;
    counts[ch] = (counts[ch] || 0) + 1;
  }
  return counts;
}

/** Normalize rack: A–Z and up to two `?`, max RACK_MAX chars. Extra `?` ignored. */
export function normalizeTyped(value) {
  let out = "";
  let blanks = 0;
  for (const raw of String(value).toUpperCase()) {
    if (out.length >= RACK_MAX) break;
    if (raw >= "A" && raw <= "Z") {
      out += raw;
    } else if (raw === "?") {
      if (blanks < 2) {
        out += "?";
        blanks++;
      }
    }
  }
  return out;
}

export function parseRack(raw) {
  const text = normalizeTyped(raw);
  let blanks = 0;
  let fixed = "";
  for (const ch of text) {
    if (ch === "?") blanks++;
    else fixed += ch;
  }
  return { text, fixed, blanks, length: text.length };
}

/** True when rack length is exactly 7 (classic bingo mode). */
export function validateRack(raw) {
  const rack = parseRack(raw);
  if (!rack.length) return { ok: false, kind: "empty", rack };
  if (rack.length < BINGO_RACK_LEN) return { ok: false, kind: "short", rack };
  if (rack.length > BINGO_RACK_LEN) return { ok: false, kind: "long", rack };
  return { ok: true, kind: "ready", rack };
}

/**
 * Match a (sub)anagram without requiring full rack consumption.
 * Fixed tiles preferred; unmatched letters are blank fills.
 * @returns {{ blankPositions: number[] } | null}
 */
export function matchFormableBlanks(letters, fixedCounts, blanks) {
  const counts = { ...fixedCounts };
  let blanksLeft = blanks;
  const blankPositions = [];
  const upper = String(letters).toUpperCase();
  for (let i = 0; i < upper.length; i++) {
    const ch = upper[i];
    if ((counts[ch] || 0) > 0) {
      counts[ch]--;
    } else if (blanksLeft > 0) {
      blanksLeft--;
      blankPositions.push(i);
    } else {
      return null;
    }
  }
  return { blankPositions };
}

/** Word formable from rack letters/blanks without requiring full consumption. */
export function isFormable(word, fixedCounts, blanks) {
  return matchFormableBlanks(word, fixedCounts, blanks) !== null;
}

/**
 * Anagram ladder for rack length N ≠ 7: exact anagrams of size N, then
 * subanagrams N-1 … 2, each list alphabetically sorted.
 * Entries are `{ word, display }` with blank-filled letters lowercase.
 * @param {string[]} words
 * @param {{ fixed: string, blanks: number, length: number }} rack
 * @returns {{ length: number, words: { word: string, display: string }[] }[]}
 */
export function searchAnagramLadder(words, rack) {
  const rackLen = rack.length;
  /** @type {{ length: number, words: { word: string, display: string }[] }[]} */
  const sections = [];
  if (rackLen < 2) return sections;

  const fixedCounts = letterCounts(rack.fixed);
  const { blanks } = rack;
  /** @type {Record<number, { word: string, display: string }[]>} */
  const byLen = Object.create(null);
  for (let L = rackLen; L >= 2; L--) byLen[L] = [];

  for (const raw of words) {
    const word = String(raw).toUpperCase();
    const L = word.length;
    if (L < 2 || L > rackLen) continue;
    const match =
      L === rackLen
        ? matchFixedAndBlanks(word, fixedCounts, blanks)
        : matchFormableBlanks(word, fixedCounts, blanks);
    if (!match) continue;
    byLen[L].push({
      word,
      display: formatWord(word, [], match.blankPositions),
    });
  }

  for (let L = rackLen; L >= 2; L--) {
    sections.push({
      length: L,
      words: byLen[L].sort((a, b) => a.word.localeCompare(b.word)),
    });
  }
  return sections;
}

/**
 * Expand rack blanks into concrete sorted signatures.
 * 0 blanks → one sig; 1 → up to 26; 2 → up to 26².
 */
export function expandRackSignatures(fixed, blanks) {
  if (blanks === 0) return [signature(fixed)];
  if (blanks === 1) {
    return ALPHABET.split("").map((L) => signature(fixed + L));
  }
  const out = [];
  for (const a of ALPHABET) {
    for (const b of ALPHABET) {
      out.push(signature(fixed + a + b));
    }
  }
  return out;
}

/**
 * Match concrete letters to fixed rack tiles + blank count.
 * Fixed tiles consumed left-to-right; unmatched letters are blank fills.
 */
export function matchFixedAndBlanks(letters, fixedCounts, blanks) {
  const counts = { ...fixedCounts };
  let blanksLeft = blanks;
  const blankPositions = [];
  const upper = String(letters).toUpperCase();
  for (let i = 0; i < upper.length; i++) {
    const ch = upper[i];
    if ((counts[ch] || 0) > 0) {
      counts[ch]--;
    } else if (blanksLeft > 0) {
      blanksLeft--;
      blankPositions.push(i);
    } else {
      return null;
    }
  }
  for (const k of Object.keys(counts)) {
    if (counts[k] > 0) return null;
  }
  if (blanksLeft !== 0) return null;
  return { blankPositions };
}

/**
 * Format word: board positions in parentheses (adjacent merged);
 * blank-filled letters lowercase; rack letters UPPERCASE.
 */
export function formatWord(word, boardPositions, blankPositions) {
  const board = new Set(boardPositions);
  const blanks = new Set(blankPositions);
  const w = String(word).toUpperCase();
  let out = "";
  let i = 0;
  while (i < w.length) {
    if (board.has(i)) {
      let j = i;
      while (j < w.length && board.has(j)) j++;
      let group = "";
      for (let k = i; k < j; k++) {
        const ch = w[k];
        group += blanks.has(k) ? ch.toLowerCase() : ch;
      }
      out += `(${group})`;
      i = j;
    } else {
      const ch = w[i];
      out += blanks.has(i) ? ch.toLowerCase() : ch;
      i++;
    }
  }
  return out;
}

export function formatBoardPair(a, b, gaps) {
  if (gaps <= 0) return `${a} ${b}`;
  return `${a} ${Array(gaps).fill("_").join(" ")} ${b}`;
}

export function sevenPlacement(word, fixedCounts, blanks) {
  const w = String(word).toUpperCase();
  const match = matchFixedAndBlanks(w, fixedCounts, blanks);
  if (!match) return null;
  return {
    blankPositions: match.blankPositions,
    display: formatWord(w, [], match.blankPositions),
  };
}

/** All valid single-board-letter placements for an 8-letter bingo. */
export function eightBoardPlacements(word, fixedCounts, blanks) {
  const w = String(word).toUpperCase();
  const candidates = [];

  for (let i = 0; i < w.length; i++) {
    const remaining = [];
    const indexMap = [];
    for (let k = 0; k < w.length; k++) {
      if (k !== i) {
        indexMap.push(k);
        remaining.push(w[k]);
      }
    }
    const match = matchFixedAndBlanks(remaining.join(""), fixedCounts, blanks);
    if (!match) continue;
    const blankPositions = match.blankPositions.map((ri) => indexMap[ri]);
    candidates.push({
      i,
      letter: w[i],
      blankPositions,
      boardPositions: [i],
      display: formatWord(w, [i], blankPositions),
    });
  }

  candidates.sort((x, y) => x.i - y.i || x.display.localeCompare(y.display));
  return candidates;
}

/** Preferred (leftmost) 8-letter placement, or null. */
export function eightBoardPlacement(word, fixedCounts, blanks) {
  return eightBoardPlacements(word, fixedCounts, blanks)[0] ?? null;
}

/**
 * All valid two-board-letter placements for a 9-letter bingo.
 * Consecutive multi-letter board hooks (gaps === 0) must themselves be
 * a valid lexicon word when `wordSet` is provided (e.g. reject F(OO)THOLDS).
 * @param {Set<string> | null} [wordSet]
 */
export function nineBoardPlacements(word, fixedCounts, blanks, wordSet = null) {
  const w = String(word).toUpperCase();
  const candidates = [];

  for (let i = 0; i < w.length; i++) {
    for (let j = i + 1; j < w.length; j++) {
      const remaining = [];
      const indexMap = [];
      for (let k = 0; k < w.length; k++) {
        if (k !== i && k !== j) {
          indexMap.push(k);
          remaining.push(w[k]);
        }
      }
      const match = matchFixedAndBlanks(remaining.join(""), fixedCounts, blanks);
      if (!match) continue;
      const blankPositions = match.blankPositions.map((ri) => indexMap[ri]);
      const gaps = j - i - 1;
      if (gaps === 0 && wordSet) {
        const hook = w[i] + w[j];
        if (!wordSet.has(hook)) continue;
      }
      candidates.push({
        i,
        j,
        a: w[i],
        b: w[j],
        gaps,
        blankPositions,
        boardPositions: [i, j],
        label: formatBoardPair(w[i], w[j], gaps),
        display: formatWord(w, [i, j], blankPositions),
      });
    }
  }

  candidates.sort(
    (x, y) => x.gaps - y.gaps || x.i - y.i || x.j - y.j || x.display.localeCompare(y.display)
  );
  return candidates;
}

/** Preferred (tightest / leftmost) 9-letter placement, or null. */
export function nineBoardPlacement(word, fixedCounts, blanks, wordSet = null) {
  return nineBoardPlacements(word, fixedCounts, blanks, wordSet)[0] ?? null;
}

function lookup(index, length, sig) {
  return index?.[String(length)]?.[sig] ?? [];
}

export function candidateWordsWithExtras(index, length, fixed, blanks, extraCount) {
  const seen = new Set();
  const words = [];
  const rackSigs = new Set(expandRackSignatures(fixed, blanks));

  if (extraCount === 0) {
    for (const sig of rackSigs) {
      for (const word of lookup(index, length, sig)) {
        if (!seen.has(word)) {
          seen.add(word);
          words.push(word);
        }
      }
    }
    return words;
  }

  if (extraCount === 1) {
    for (const rackSig of rackSigs) {
      for (const L of ALPHABET) {
        const sig = signature(rackSig + L);
        for (const word of lookup(index, length, sig)) {
          if (!seen.has(word)) {
            seen.add(word);
            words.push(word);
          }
        }
      }
    }
    return words;
  }

  for (const rackSig of rackSigs) {
    for (let i = 0; i < ALPHABET.length; i++) {
      for (let j = i; j < ALPHABET.length; j++) {
        const sig = signature(rackSig + ALPHABET[i] + ALPHABET[j]);
        for (const word of lookup(index, length, sig)) {
          if (!seen.has(word)) {
            seen.add(word);
            words.push(word);
          }
        }
      }
    }
  }
  return words;
}

/**
 * Full search for a parsed rack against a signature index.
 * @param {{ fixed: string, blanks: number }} rack
 * @param {Set<string> | null} [wordSet] lexicon for consecutive 9s hook validation
 */
export function search(index, rack, wordSet = null) {
  const fixedCounts = letterCounts(rack.fixed);
  const { fixed, blanks } = rack;

  const sevens = [];
  for (const word of candidateWordsWithExtras(index, 7, fixed, blanks, 0)) {
    const place = sevenPlacement(word, fixedCounts, blanks);
    if (place) sevens.push({ word, display: place.display });
  }
  sevens.sort((a, b) => a.word.localeCompare(b.word));

  const eightMap = new Map();
  for (const word of candidateWordsWithExtras(index, 8, fixed, blanks, 1)) {
    for (const place of eightBoardPlacements(word, fixedCounts, blanks)) {
      let group = eightMap.get(place.letter);
      if (!group) {
        group = { letter: place.letter, items: [], seen: new Set() };
        eightMap.set(place.letter, group);
      }
      const key = `${word}|${place.display}`;
      if (group.seen.has(key)) continue;
      group.seen.add(key);
      group.items.push({ word, display: place.display });
    }
  }
  const eightsByLetter = [...eightMap.values()]
    .map((g) => ({
      letter: g.letter,
      items: g.items.sort(
        (a, b) => a.word.localeCompare(b.word) || a.display.localeCompare(b.display)
      ),
    }))
    .sort((a, b) => a.letter.localeCompare(b.letter));

  const nineMap = new Map();
  for (const word of candidateWordsWithExtras(index, 9, fixed, blanks, 2)) {
    for (const place of nineBoardPlacements(word, fixedCounts, blanks, wordSet)) {
      let group = nineMap.get(place.label);
      if (!group) {
        group = { label: place.label, gaps: place.gaps, items: [], seen: new Set() };
        nineMap.set(place.label, group);
      }
      const key = `${word}|${place.display}`;
      if (group.seen.has(key)) continue;
      group.seen.add(key);
      group.items.push({ word, display: place.display });
    }
  }
  const ninesByBoard = [...nineMap.values()]
    .map((g) => ({
      label: g.label,
      gaps: g.gaps,
      items: g.items.sort(
        (a, b) => a.word.localeCompare(b.word) || a.display.localeCompare(b.display)
      ),
    }))
    .sort((a, b) => a.gaps - b.gaps || a.label.localeCompare(b.label));

  return { sevens, eightsByLetter, ninesByBoard };
}
