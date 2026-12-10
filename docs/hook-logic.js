/** NWL hook finder for Hooker tab. */

export const STEM_MAX = 14;
export const WORD_MAX = 15;
export const CHECK_MAX = 15;

/** Stem: A–Z only, max 14. No blanks. */
export function normalizeStem(value) {
  let out = "";
  for (const raw of String(value).toUpperCase()) {
    if (out.length >= STEM_MAX) break;
    if (raw >= "A" && raw <= "Z") out += raw;
  }
  return out;
}

/** Check tab word: A–Z only, max 15. */
export function normalizeCheckWord(value) {
  let out = "";
  for (const raw of String(value).toUpperCase()) {
    if (out.length >= CHECK_MAX) break;
    if (raw >= "A" && raw <= "Z") out += raw;
  }
  return out;
}

/**
 * Strip NWL apparatus so only a clean gloss remains:
 * bracket/brace/angle tags, -[…] remnants, and post-colon derivative lists.
 */
export function sanitizeDefinition(raw) {
  if (!raw) return "";
  let s = String(raw);
  // Nested-safe-ish: repeatedly strip bracketed apparatus.
  for (let i = 0; i < 4; i++) {
    const next = s
      .replace(/\[[^\]]*\]/g, "")
      .replace(/\{[^}]*\}/g, "")
      .replace(/<[^>]*>/g, "");
    if (next === s) break;
    s = next;
  }
  s = s.replace(/-\s*\[[^\]]*\]/g, "");
  // Derivative / cross-ref lists after an em-style " : WORD…"
  s = s.replace(/\s*:\s*[A-Z][A-Z0-9' ,/-]*(?:\s*\[[^\]]*\])?/g, "");
  s = s.replace(/\s*:\s*[A-Z][A-Z0-9' ,/-]+/g, "");
  // Sense separators
  s = s
    .split("/")
    .map((part) => part.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join(" / ");
  s = s.replace(/^[,;:.\-\s]+|[,;:.\-\s]+$/g, "").trim();
  return s;
}

/** Roots referenced by NWL tags like `{pavlova=n}` or `<retain=v>`. */
export function extractDefinitionXrefs(raw) {
  if (!raw) return [];
  const refs = [];
  const seen = new Set();
  for (const match of String(raw).matchAll(/[{<]([A-Za-z]+)(?:=[^}>]*)?[>}]/g)) {
    const word = match[1].toUpperCase();
    if (!seen.has(word)) {
      seen.add(word);
      refs.push(word);
    }
  }
  return refs;
}

/**
 * Light NWL gloss cleanup for display: unwrap `{provides=v}` / `<provider=n>`
 * style tags to the headword, drop `=pos` markup, keep bracketed forms
 * like `[n PROVIDERS]` and other readable apparatus. Does not strip
 * derivative lists or empty cross-ref-only entries the way sanitizeDefinition does.
 */
export function formatDefinition(raw) {
  if (!raw) return "";
  let s = String(raw);
  // {word=pos} / <word=pos> / {word} / <word> → word
  for (let i = 0; i < 4; i++) {
    const next = s
      .replace(/\{([A-Za-z][A-Za-z0-9']*)(?:=[^}]*)?\}/g, "$1")
      .replace(/<([A-Za-z][A-Za-z0-9']*)(?:=[^>]*)?>/g, "$1");
    if (next === s) break;
    s = next;
  }
  // Stray =pos leftovers if any
  s = s.replace(/=[a-z]{1,8}\b/gi, "");
  s = s
    .split("/")
    .map((part) => part.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join(" / ");
  return s.replace(/^[,;:.\-\s]+|[,;:.\-\s]+$/g, "").trim();
}

/** Max hops when following NWL see / {word} / <word> pointer chains. */
export const DEF_FOLLOW_MAX = 8;

/** Uppercase headwords listed inside NWL apparatus like `[n FOOS, BARS]`. */
export function extractBracketTargets(raw) {
  if (!raw) return [];
  const refs = [];
  const seen = new Set();
  for (const block of String(raw).matchAll(/\[[^\]]*\]/g)) {
    for (const match of block[0].matchAll(/\b([A-Z]{2,})\b/g)) {
      const word = match[1];
      if (!seen.has(word)) {
        seen.add(word);
        refs.push(word);
      }
    }
  }
  return refs;
}

/** True when the entry is only a cross-ref / apparatus (no standalone gloss). */
export function isPointerDefinition(raw) {
  if (!raw) return false;
  const text = String(raw).trim();
  if (/^(see|also)\s+[A-Za-z]/i.test(text)) return true;
  if (sanitizeDefinition(text) !== "") return false;
  return (
    extractDefinitionXrefs(text).length > 0 || extractBracketTargets(text).length > 0
  );
}

/** Next headword from a see/also line, if any. */
export function extractSeeTarget(raw) {
  const match = String(raw || "")
    .trim()
    .match(/^(?:see|also)\s+([A-Za-z][A-Za-z']*)/i);
  return match ? match[1].toUpperCase() : null;
}

/**
 * Formatted NWL definition for Check + modal: follow see/{word}/<word>
 * pointer chains to the base gloss. Caps cycles / depth at DEF_FOLLOW_MAX.
 * @param {string} word
 * @param {Record<string, string>} defs
 */
export function resolveDefinition(word, defs) {
  if (!word || !defs) return "";
  const visited = new Set();
  let current = String(word).toUpperCase();
  let lastRaw = "";

  for (let depth = 0; depth < DEF_FOLLOW_MAX; depth++) {
    if (visited.has(current)) break;
    visited.add(current);
    const raw = defs[current];
    if (!raw) break;
    lastRaw = raw;

    if (!isPointerDefinition(raw)) {
      return formatDefinition(raw);
    }

    const next =
      extractSeeTarget(raw) ||
      extractDefinitionXrefs(raw)[0] ||
      extractBracketTargets(raw).find((w) => w !== current && defs[w]) ||
      "";
    if (!next || visited.has(next) || !defs[next]) break;
    current = next;
  }

  return lastRaw ? formatDefinition(lastRaw) : "";
}

/**
 * @typedef {{ label: string, word: string, hookLen: number, frontLen?: number, backLen?: number }} HookRow
 */

/** Cap Hook result length for short stems (1→≤4, 2→≤5); else ≤ WORD_MAX. */
export function maxHookWordLength(stemLen) {
  if (stemLen === 1) return 4;
  if (stemLen === 2) return 5;
  return WORD_MAX;
}

/**
 * Find front / back / front+back hooks for a stem against a word list.
 * Result words are longer than the stem and ≤15, except short stems:
 * length-1 stems only return words ≤4; length-2 stems only ≤5.
 * @param {string} stem
 * @param {string[]} words
 */
export function findHooks(stem, words) {
  const s = normalizeStem(stem);
  /** @type {HookRow[]} */
  const front = [];
  /** @type {HookRow[]} */
  const back = [];
  /** @type {HookRow[]} */
  const frontBack = [];

  if (!s.length || s.length > STEM_MAX) {
    return { front, back, frontBack };
  }

  const L = s.length;
  const maxWord = maxHookWordLength(L);

  for (const word of words) {
    const w = String(word).toUpperCase();
    const n = w.length;
    if (n <= L || n > maxWord) continue;

    if (w.endsWith(s)) {
      const pre = w.slice(0, n - L);
      if (pre) {
        front.push({ label: pre, word: w, hookLen: pre.length, frontLen: pre.length });
      }
    }

    if (w.startsWith(s)) {
      const suf = w.slice(L);
      if (suf) {
        back.push({ label: suf, word: w, hookLen: suf.length, backLen: suf.length });
      }
    }

    // Strictly internal occurrences of stem (both sides non-empty).
    let from = 0;
    const seen = new Set();
    while (from <= n - L) {
      const k = w.indexOf(s, from);
      if (k < 0) break;
      const pre = w.slice(0, k);
      const suf = w.slice(k + L);
      if (pre && suf) {
        const label = `${pre}+${suf}`;
        const key = `${label}|${w}`;
        if (!seen.has(key)) {
          seen.add(key);
          frontBack.push({
            label,
            word: w,
            hookLen: pre.length + suf.length,
            frontLen: pre.length,
            backLen: suf.length,
          });
        }
      }
      from = k + 1;
    }
  }

  front.sort(compareFrontBack);
  back.sort(compareFrontBack);
  frontBack.sort(compareFrontBackBoth);

  return { front, back, frontBack };
}

/** Front / Back: hook length asc, then label, then word. */
export function compareFrontBack(a, b) {
  return a.hookLen - b.hookLen || a.label.localeCompare(b.label) || a.word.localeCompare(b.word);
}

/**
 * Front+Back: total hooked letters asc, then front hooked letters desc
 * (matches example A+D, AB+D, A+ED), then label, then word.
 */
export function compareFrontBackBoth(a, b) {
  const ta = a.hookLen;
  const tb = b.hookLen;
  if (ta !== tb) return ta - tb;
  const fa = a.frontLen ?? 0;
  const fb = b.frontLen ?? 0;
  if (fa !== fb) return fb - fa;
  return a.label.localeCompare(b.label) || a.word.localeCompare(b.word);
}
